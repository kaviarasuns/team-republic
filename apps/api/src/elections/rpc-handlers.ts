import {
  type Affidavit,
  type CandidateId,
  type CriminalCases,
  type CandidatePhoto,
  CandidateNotFound,
  type ConstituencyId,
  ConstituencyNotFound,
  type ConstituencyOutcome,
  type ConstituencySummary,
  DataUnavailable,
  type Election,
  type ElectionId,
  ElectionNotFound,
  ElectionRpcs,
  type Party,
  type PartyId,
  PHOTO_PATH_PREFIX,
  type PhotoId,
  PhotoNotFound,
  type SourceDocumentId,
  type SourceRef,
} from "@team-republic/contracts";
import { Effect } from "effect";
import { PhotoConfig } from "../config.ts";
import { PhotoRepository } from "../photos/repository.ts";
import {
  allOrNone,
  isDisplayable,
  type PhotoPolicy,
  pickPhoto,
  type PhotoRecord,
} from "../photos/selection.ts";
import {
  type AffidavitRow,
  type CandidacyRow,
  type ConstituencyRow,
  type ElectionRow,
  ElectionRepository,
  type PartyRow,
  type SourceRow,
} from "./repository.ts";
import { constituencyTotal, margin, voteShare } from "./result-math.ts";

const toSourceRef = (source: SourceRow, page: number | null = source.page): SourceRef => ({
  sourceDocumentId: source.sourceDocumentId as SourceDocumentId,
  publisher: source.publisher,
  title: source.title,
  url: source.landingUrl,
  sheet: source.sheet,
  row: source.row,
  page,
});

const toElection = (row: ElectionRow): Election => ({
  id: row.id as ElectionId,
  kind: row.kind,
  year: row.year,
  name: { en: row.nameEn, ta: row.nameTa },
});

const toConstituency = (row: ConstituencyRow): ConstituencySummary => ({
  id: row.id as ConstituencyId,
  number: row.number,
  name: { en: row.nameEn, ta: row.nameTa },
  reservation: row.reservation,
  district:
    row.districtEn === null && row.districtTa === null
      ? null
      : { en: row.districtEn, ta: row.districtTa },
});

const toParty = (row: PartyRow | null): Party | null =>
  row === null
    ? null
    : {
        id: row.id as PartyId,
        abbreviation: row.abbreviation,
        name: { en: row.nameEn, ta: row.nameTa },
      };

/** A PDF link that opens at `page` in browsers that honour the fragment. */
export const pdfPageUrl = (pdfUrl: string, page: number | null): string =>
  page === null ? pdfUrl : `${pdfUrl}#page=${page}`;

const toCriminalCases = (
  row: AffidavitRow,
  at: (page: number | null) => SourceRef,
): CriminalCases => {
  switch (row.criminalCasesStatus) {
    case "none_declared":
      return row.criminalCasesPage === null
        ? { status: "not_read" }
        : { status: "none_declared", source: at(row.criminalCasesPage) };
    case "declared":
      return row.criminalCases.length === 0
        ? { status: "not_read" }
        : {
            status: "declared",
            cases: row.criminalCases.map((c) => ({
              description: c.description,
              status: c.status,
              source: at(c.page),
            })),
          };
    case "unread":
      return { status: "not_read" };
  }
};

const toAffidavit = (row: AffidavitRow | null): Affidavit => {
  if (row === null) return { status: "not_available" };
  const at = (page: number | null): SourceRef => ({
    ...toSourceRef(row.document, page),
    url: pdfPageUrl(row.pdfUrl, page),
  });
  return {
    status: "available",
    assets:
      row.assetsRupees === null ? null : { rupees: row.assetsRupees, source: at(row.assetsPage) },
    liabilities:
      row.liabilitiesRupees === null
        ? null
        : { rupees: row.liabilitiesRupees, source: at(row.liabilitiesPage) },
    education:
      row.education === null ? null : { declared: row.education, source: at(row.educationPage) },
    criminalCases: toCriminalCases(row, at),
    reviewed: row.reviewStatus === "verified",
    document: at(null),
  };
};

const byRank = (a: CandidacyRow, b: CandidacyRow) => a.rank - b.rank;

const toPhoto = (photo: PhotoRecord): CandidatePhoto => ({
  id: photo.id as PhotoId,
  path: `${PHOTO_PATH_PREFIX}${photo.id}`,
  width: photo.width,
  height: photo.height,
  source: photo.source,
  credit: photo.creditText,
  sourcePageUrl: photo.sourcePageUrl,
  licence: { code: photo.licenceCode, url: photo.licenceUrl },
});

const toPhotoOrNull = (photo: PhotoRecord | null | undefined): CandidatePhoto | null =>
  photo === null || photo === undefined ? null : toPhoto(photo);

const groupPhotos = (photos: ReadonlyArray<PhotoRecord>) => {
  const byCandidacy = new Map<string, PhotoRecord[]>();
  for (const photo of photos) {
    const list = byCandidacy.get(photo.candidacyId) ?? [];
    list.push(photo);
    byCandidacy.set(photo.candidacyId, list);
  }
  return byCandidacy;
};

/** One chosen photo per candidacy, in the order given. */
const choosePhotos = (
  candidacyIds: ReadonlyArray<string>,
  photos: ReadonlyArray<PhotoRecord>,
  policy: PhotoPolicy,
): ReadonlyArray<PhotoRecord | null> => {
  const byCandidacy = groupPhotos(photos);
  return candidacyIds.map((id) => pickPhoto(byCandidacy.get(id) ?? [], policy));
};

const toOutcome = (
  constituency: ConstituencyRow,
  rows: ReadonlyArray<CandidacyRow>,
): ConstituencyOutcome => {
  const total = constituencyTotal(rows, constituency.notaVotes);
  const gap = margin(rows);
  const winner = rows.find((row) => row.isWinner) ?? null;
  return {
    constituency: toConstituency(constituency),
    winner:
      winner === null
        ? null
        : {
            candidateId: winner.candidateId as CandidateId,
            name: { en: winner.candidateNameEn, ta: winner.candidateNameTa },
            party: toParty(winner.party),
            symbol: winner.symbol,
            totalVotes: winner.totalVotes,
            voteShare: voteShare(winner.totalVotes, total),
          },
    totalVotes: total,
    margin: gap,
    marginShare: gap === null ? null : voteShare(gap, total),
  };
};

export const ElectionRpcsLive = ElectionRpcs.toLayer(
  Effect.gen(function* () {
    const repo = yield* ElectionRepository;
    const photos = yield* PhotoRepository;
    const policy: PhotoPolicy = yield* PhotoConfig;

    /** The named election, or the latest general election when no id is given. */
    const resolveElection = (electionId: ElectionId | undefined) =>
      Effect.gen(function* () {
        const election =
          electionId === undefined
            ? yield* repo.latestGeneralElection
            : yield* repo.findElection(electionId);
        if (election === null) {
          return yield* electionId === undefined
            ? new DataUnavailable({ message: "No election has been ingested yet." })
            : new ElectionNotFound({ electionId });
        }
        return election;
      });

    /**
     * Bye-elections for the same AC number later in the same Assembly term:
     * for a general election, every bye-election in its term; for a
     * bye-election, the ones after it.
     */
    const laterByeElections = (election: ElectionRow, constituency: ConstituencyRow) =>
      Effect.gen(function* () {
        const termElectionId = election.kind === "general" ? election.id : election.termElectionId;
        if (termElectionId === null) return [];
        const seats = (yield* repo.listByeElectionSeats(
          termElectionId,
          constituency.number,
        )).filter((seat) => election.kind === "general" || seat.election.id > election.id);
        return yield* Effect.forEach(seats, (seat) =>
          Effect.gen(function* () {
            const rows = yield* repo.listCandidacies(seat.constituency.id);
            const winner = rows.find((row) => row.isWinner) ?? null;
            return {
              election: toElection(seat.election),
              constituencyId: seat.constituency.id as ConstituencyId,
              winner:
                winner === null
                  ? null
                  : {
                      candidateId: winner.candidateId as CandidateId,
                      name: { en: winner.candidateNameEn, ta: winner.candidateNameTa },
                      party: toParty(winner.party),
                    },
            };
          }),
        );
      });

    return {
      ListElections: () =>
        repo.listElections.pipe(
          Effect.map((rows) => ({
            elections: [...rows]
              .sort((a, b) => b.year - a.year || a.id.localeCompare(b.id))
              .map(toElection),
          })),
        ),

      ListConstituencies: ({ electionId }) =>
        Effect.gen(function* () {
          const election = yield* resolveElection(electionId);
          const constituencies = yield* repo.listConstituencies(election.id);
          return {
            election: toElection(election),
            constituencies: [...constituencies]
              .sort((a, b) => a.number - b.number)
              .map(toConstituency),
          };
        }),

      GetElectionMap: ({ electionId }) =>
        Effect.gen(function* () {
          const election = yield* resolveElection(electionId);
          const [constituencies, candidacies, seatTotals] = yield* Effect.all([
            repo.listConstituencies(election.id),
            repo.listElectionCandidacies(election.id),
            repo.partySeatTotals,
          ]);
          const byConstituency = new Map<string, CandidacyRow[]>();
          for (const row of candidacies) {
            const rows = byConstituency.get(row.constituencyId) ?? [];
            rows.push(row);
            byConstituency.set(row.constituencyId, rows);
          }
          return {
            election: toElection(election),
            constituencies: [...constituencies]
              .sort((a, b) => a.number - b.number)
              .map((constituency) =>
                toOutcome(constituency, byConstituency.get(constituency.id) ?? []),
              ),
            partySeatTotals: [...seatTotals]
              .sort(
                (a, b) =>
                  b.seats - a.seats ||
                  (a.party.abbreviation ?? a.party.nameEn ?? "").localeCompare(
                    b.party.abbreviation ?? b.party.nameEn ?? "",
                  ),
              )
              .flatMap(({ party, seats }) => {
                const mapped = toParty(party);
                return mapped === null ? [] : [{ party: mapped, seats }];
              }),
          };
        }),

      GetConstituencyResult: ({ constituencyId }) =>
        Effect.gen(function* () {
          const constituency = yield* repo.findConstituency(constituencyId);
          if (constituency === null) return yield* new ConstituencyNotFound({ constituencyId });
          const election = yield* repo.findElection(constituency.electionId);
          if (election === null) return yield* new ConstituencyNotFound({ constituencyId });
          const rows = [...(yield* repo.listCandidacies(constituencyId))].sort(byRank);
          const total = constituencyTotal(rows, constituency.notaVotes);
          const candidacyIds = rows.map((row) => row.candidacyId);
          const shown = allOrNone(
            choosePhotos(candidacyIds, yield* photos.listForCandidacies(candidacyIds), policy),
          );
          return {
            election: toElection(election),
            constituency: toConstituency(constituency),
            candidates: rows.map((row, index) => ({
              candidateId: row.candidateId as CandidateId,
              name: { en: row.candidateNameEn, ta: row.candidateNameTa },
              party: toParty(row.party),
              generalVotes: row.generalVotes,
              postalVotes: row.postalVotes,
              totalVotes: row.totalVotes,
              voteShare: voteShare(row.totalVotes, total),
              rank: row.rank,
              isWinner: row.isWinner,
              source: toSourceRef(row.source),
              photo: toPhotoOrNull(shown[index]),
            })),
            notaVotes: constituency.notaVotes,
            totalVotes: total,
            margin: margin(rows),
            source: toSourceRef(constituency.source),
            laterByeElections: yield* laterByeElections(election, constituency),
          };
        }),

      GetCandidateProfile: ({ candidateId }) =>
        Effect.gen(function* () {
          const candidate = yield* repo.findCandidate(candidateId);
          if (candidate === null) return yield* new CandidateNotFound({ candidateId });
          const candidacies = yield* repo.listCandidaciesForCandidate(candidateId);
          const candidacyIds = candidacies.map((row) => row.candidacyId);
          const [storedPhotos, eciEntries] = yield* Effect.all([
            photos.listForCandidacies(candidacyIds),
            photos.findEciEntries(candidacyIds),
          ]);
          const chosen = choosePhotos(candidacyIds, storedPhotos, policy);
          const eciProfiles = new Map(
            eciEntries.map((entry) => [entry.candidacyId, entry.profileUrl]),
          );
          const enriched = yield* Effect.forEach(candidacies, (row, index) =>
            Effect.gen(function* () {
              const [election, constituency, siblings, affidavit] = yield* Effect.all([
                repo.findElection(row.electionId),
                repo.findConstituency(row.constituencyId),
                repo.listCandidacies(row.constituencyId),
                repo.findAffidavit(row.candidacyId),
              ]);
              if (election === null || constituency === null) return [];
              const total = constituencyTotal(siblings, constituency.notaVotes);
              return [
                {
                  election: toElection(election),
                  constituency: toConstituency(constituency),
                  party: toParty(row.party),
                  totalVotes: row.totalVotes,
                  voteShare: voteShare(row.totalVotes, total),
                  rank: row.rank,
                  isWinner: row.isWinner,
                  sex: row.sex,
                  age: row.age,
                  category: row.category,
                  source: toSourceRef(row.source),
                  affidavit: toAffidavit(affidavit),
                  photo: toPhotoOrNull(chosen[index]),
                  eciProfileUrl: eciProfiles.get(row.candidacyId) ?? null,
                },
              ];
            }),
          );
          return {
            id: candidate.id as CandidateId,
            name: { en: candidate.nameEn, ta: candidate.nameTa },
            candidacies: enriched.flat().sort((a, b) => b.election.year - a.election.year),
          };
        }),

      ReportPhoto: ({ photoId, reporterRole, reason, details, contact }) =>
        Effect.gen(function* () {
          const found = yield* photos.reportPhoto({
            photoId,
            reporterRole,
            reason,
            details: details.trim(),
            contact: contact === undefined || contact.trim() === "" ? null : contact.trim(),
          });
          if (!found) return yield* new PhotoNotFound({ photoId });
          yield* Effect.logInfo("Photo reported and hidden", { photoId, reporterRole, reason });
          return { status: "hidden" as const };
        }),

      ListPhotoCredits: () =>
        Effect.gen(function* () {
          const rows = (yield* photos.listCreditRows).filter((row) => isDisplayable(row, policy));
          const eciPhotoCount = rows.filter((row) => row.source === "eci").length;
          return {
            credits: rows
              .filter((row) => row.source !== "eci")
              .sort(
                (a, b) =>
                  b.electionYear - a.electionYear ||
                  (a.candidateNameEn ?? "").localeCompare(b.candidateNameEn ?? ""),
              )
              .map((row) => ({
                photoId: row.id as PhotoId,
                candidateId: row.candidateId as CandidateId,
                candidateName: { en: row.candidateNameEn, ta: row.candidateNameTa },
                electionYear: row.electionYear,
                source: row.source,
                credit: row.creditText,
                sourcePageUrl: row.sourcePageUrl,
                licence: { code: row.licenceCode, url: row.licenceUrl },
              })),
            eciPhotoCount,
          };
        }),
    };
  }),
);
