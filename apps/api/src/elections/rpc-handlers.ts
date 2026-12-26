import {
  type Affidavit,
  type AssemblySegment,
  type CandidateId,
  type CriminalCases,
  type CandidatePhoto,
  CandidateNotFound,
  type ConstituencyId,
  ConstituencyNotFound,
  type ConstituencyOutcome,
  type ConstituencySummary,
  DataUnavailable,
  type DeclaredTotals,
  type District,
  DistrictNotFound,
  type DistrictResult,
  type Election,
  type ElectionId,
  ElectionNotFound,
  type ElectionOverview,
  ElectionRpcs,
  type MemberListCheck,
  type Party,
  type PartyListing,
  PartyNotFound,
  type PartySeat,
  type PartySeats,
  type SeatWinner,
  type UnpublishedByeElection,
  type PartyId,
  PHOTO_PATH_PREFIX,
  type PhotoId,
  PhotoNotFound,
  type SeatHolder,
  type SeatVacancy,
  type SourceDocumentId,
  type SourceRef,
} from "@team-republic/contracts";
import { Effect } from "effect";
import { PhotoConfig } from "../config.ts";
import {
  CONSTITUENCY_COUNT,
  FIRST_ELECTION_ON_2008_BOUNDARIES,
  FIRST_STORED_BYE_ELECTION_YEAR,
} from "../ingest/elections.ts";
import { PARLIAMENT_MEMBER_LIST, UNPUBLISHED_BYE_ELECTIONS } from "../lok-sabha/bye-elections.ts";
import { LOK_SABHA_SEATS, yearsOnTheSameMap } from "../lok-sabha/election.ts";
import { SITTING } from "../lok-sabha/parliament.ts";
import { PhotoRepository } from "../photos/repository.ts";
import {
  allOrNone,
  isDisplayable,
  type PhotoPolicy,
  pickPhoto,
  type PhotoRecord,
} from "../photos/selection.ts";
import { otherAbbreviations } from "../ingest/party-identity.ts";
import { isInitial, searchWords } from "./candidate-search.ts";
import {
  electionResults as partyElectionResults,
  type ElectionTally,
  groupBy,
  houseTallies,
  latestSymbol,
  repeatWins,
  seatShare,
  tallyElections,
} from "./party-record.ts";
import {
  closestResult,
  type DistrictResultRow,
  districtsOf,
  lastResult,
  sharesAgainstState,
  withMargins,
} from "./district-record.ts";
import {
  type ElectionTallies,
  nearestElections,
  seatsWon,
  summarise,
  talliesOf,
  turnout,
} from "./election-summary.ts";
import { electionRecords } from "./records.ts";
import {
  type AffidavitRow,
  type CandidacyRow,
  type ConstituencyRow,
  type DeclaredTotalsRow,
  type ElectionRow,
  ElectionRepository,
  type IdentifiedPartyRow,
  type ParliamentMemberRow,
  type LokSabhaWinnerRow,
  type PartyCandidacyRow,
  type PartyRow,
  type SegmentRow,
  type SourceRow,
  type VacancyRow,
} from "./repository.ts";
import { constituencyTotal, margin, voteShare } from "./result-math.ts";
import { partyChange, previousGeneralElection } from "./vote-share-change.ts";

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
  house: row.house,
  kind: row.kind,
  year: row.year,
  name: { en: row.nameEn, ta: row.nameTa },
});

const rankedSeats = (
  totals: ReadonlyArray<{ readonly party: PartyRow; readonly seats: number }>,
): ReadonlyArray<PartySeats> =>
  [...totals]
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

const toNamedParty = (row: PartyRow): Party => ({
  id: row.id as PartyId,
  abbreviation: row.abbreviation,
  name: { en: row.nameEn, ta: row.nameTa },
});

const toParty = (row: PartyRow | null): Party | null => (row === null ? null : toNamedParty(row));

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

const affidavitPage =
  (row: DeclaredTotalsRow) =>
  (page: number | null): SourceRef => ({
    ...toSourceRef(row.document, page),
    url: pdfPageUrl(row.pdfUrl, page),
  });

const toDeclaredTotals = (row: DeclaredTotalsRow): DeclaredTotals => {
  const at = affidavitPage(row);
  return {
    assets:
      row.assetsRupees === null ? null : { rupees: row.assetsRupees, source: at(row.assetsPage) },
    liabilities:
      row.liabilitiesRupees === null
        ? null
        : { rupees: row.liabilitiesRupees, source: at(row.liabilitiesPage) },
    reviewed: row.reviewStatus === "verified",
    document: at(null),
  };
};

const toAffidavit = (row: AffidavitRow | null): Affidavit => {
  if (row === null) return { status: "not_available" };
  const at = affidavitPage(row);
  return {
    status: "available",
    ...toDeclaredTotals(row),
    education:
      row.education === null ? null : { declared: row.education, source: at(row.educationPage) },
    criminalCases: toCriminalCases(row, at),
    details: row.details,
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
  isVacant: boolean,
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
    isVacant,
  };
};

const seatHolder = (
  election: ElectionRow,
  constituency: ConstituencyRow,
  winner: CandidacyRow | null,
  members: ReadonlyArray<ParliamentMemberRow>,
  photoOf: ReadonlyMap<string, CandidatePhoto>,
): SeatHolder => {
  if (members.length === 0) return { status: "not_checked" };
  const sitting = members.find(
    (member) => member.constituencyNumber === constituency.number && member.status === SITTING,
  );
  if (sitting === undefined) return { status: "vacant" };
  return sitting.isElectionWinner && winner !== null
    ? {
        status: "sitting",
        name: { en: winner.candidateNameEn, ta: winner.candidateNameTa },
        party: winner.party?.abbreviation ?? winner.party?.nameEn ?? null,
        electedIn: election.year,
        candidateId: winner.candidateId as CandidateId,
        photo: photoOf.get(winner.candidacyId) ?? null,
      }
    : {
        status: "sitting",
        name: { en: sitting.nameEn, ta: null },
        party: sitting.partyAbbreviation,
        electedIn: null,
        candidateId: null,
        photo: null,
      };
};

const vacancyOf = (
  election: ElectionRow,
  constituency: ConstituencyRow,
  vacancies: ReadonlyArray<VacancyRow>,
): SeatVacancy | null => {
  const term = election.termElectionId ?? election.id;
  const vacancy = vacancies.find(
    (row) => row.termElectionId === term && row.constituencyNumber === constituency.number,
  );
  return vacancy === undefined
    ? null
    : {
        member: vacancy.memberEn,
        reason: vacancy.reason,
        check: {
          checkedAt: vacancy.checkedAt.toISOString(),
          source: toSourceRef(vacancy.source),
        },
      };
};

const memberListCheck = (members: ReadonlyArray<ParliamentMemberRow>): MemberListCheck | null => {
  const [first] = members;
  return first === undefined
    ? null
    : { checkedAt: first.checkedAt.toISOString(), source: toSourceRef(first.source) };
};

const toSegment = (
  segment: SegmentRow,
  candidacies: ReadonlyArray<CandidacyRow>,
  assemblySeats: ReadonlyArray<ConstituencyRow>,
): ReadonlyArray<AssemblySegment> => {
  const byId = new Map(candidacies.map((row) => [row.candidacyId, row]));
  const [leader, runnerUp] = [...segment.votes]
    .sort((a, b) => b.evmVotes - a.evmVotes)
    .map((vote) => {
      const row = vote.candidacyId === null ? undefined : byId.get(vote.candidacyId);
      return {
        candidateId: row === undefined ? null : (row.candidateId as CandidateId),
        name: { en: vote.candidateNameEn, ta: row?.candidateNameTa ?? null },
        party: toParty(row?.party ?? null),
        votes: vote.evmVotes,
      };
    });
  if (leader === undefined || runnerUp === undefined) return [];
  const seat = assemblySeats.find((row) => row.number === segment.acNumber);
  return [
    {
      number: segment.acNumber,
      name:
        seat === undefined
          ? { en: segment.acNameEn, ta: null }
          : { en: seat.nameEn, ta: seat.nameTa },
      constituencyId: seat === undefined ? null : (seat.id as ConstituencyId),
      leader,
      runnerUp,
      source: toSourceRef(segment.source),
    },
  ];
};

const CANDIDATES_SHOWN = 50;

const toWinner = (row: LokSabhaWinnerRow["winner"]): SeatWinner["winner"] => ({
  candidateId: row.candidateId as CandidateId,
  name: { en: row.candidateNameEn, ta: row.candidateNameTa },
  party: toParty(row.party),
});

const toSeatWinner = (seat: LokSabhaWinnerRow): SeatWinner => ({
  election: toElection(seat.election),
  constituencyId: seat.constituencyId as ConstituencyId,
  winner: toWinner(seat.winner),
});

const toPartyListing = (
  party: IdentifiedPartyRow,
  tallies: ReadonlyArray<ElectionTally>,
): PartyListing => ({
  party: toNamedParty(party),
  otherAbbreviations: otherAbbreviations(party.key),
  symbol: latestSymbol(tallies),
  tallies: houseTallies(tallies),
});

const toPartySeat = (row: PartyCandidacyRow): PartySeat => ({
  constituency: toConstituency(row.constituency),
  candidateId: row.candidateId as CandidateId,
  candidateName: { en: row.candidateNameEn, ta: row.candidateNameTa },
  votes: row.totalVotes,
  voteShare: seatShare(row),
  isWinner: row.isWinner,
});

const toDistrict = ({
  slug,
  nameEn,
  nameTa,
  seats,
}: ReturnType<typeof districtsOf>[number]): District => ({
  slug,
  name: { en: nameEn, ta: nameTa },
  seats: seats.map((seat) => ({
    number: seat.number,
    name: { en: seat.nameEn, ta: seat.nameTa },
    reservation: seat.reservation,
  })),
});

const toDistrictResult = ({
  constituency,
  margin: lead,
  marginShare,
  ...row
}: DistrictResultRow): DistrictResult => ({
  ...toSeatWinner(row),
  number: constituency.number,
  margin: lead,
  marginShare,
});

const HOUSE_SEATS: Readonly<Record<Election["house"], number>> = {
  assembly: CONSTITUENCY_COUNT,
  lok_sabha: LOK_SABHA_SEATS,
};

const toOverview = (
  election: ElectionRow,
  { seats, parties }: ElectionTallies,
): ElectionOverview => ({
  election: toElection(election),
  houseSeats: HOUSE_SEATS[election.house],
  seatsWithResult: seats.length,
  seatsWon: seatsWon(parties).map((row) => ({ ...row, party: toParty(row.party) })),
  turnout: turnout(seats),
});

const documentsOf = (sources: ReadonlyArray<SourceRow>): ReadonlyArray<SourceRef> => [
  ...new Map(
    sources.map((source) => [
      source.sourceDocumentId,
      toSourceRef({ ...source, sheet: null, row: null, page: null }),
    ]),
  ).values(),
];

const unpublishedByeElections: ReadonlyArray<UnpublishedByeElection> =
  UNPUBLISHED_BYE_ELECTIONS.map(({ termElectionId, seatNumber, member }) => ({
    termElectionId: termElectionId as ElectionId,
    constituencyNumber: seatNumber,
    member,
    sourceUrl: PARLIAMENT_MEMBER_LIST,
  }));

export const ElectionRpcsLive = ElectionRpcs.toLayer(
  Effect.gen(function* () {
    const repo = yield* ElectionRepository;
    const photos = yield* PhotoRepository;
    const policy: PhotoPolicy = yield* PhotoConfig;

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

    const electionResults = (electionId: string) =>
      Effect.all({
        constituencies: repo.listConstituencies(electionId),
        candidacies: repo.listElectionCandidacies(electionId),
      });

    const electionTallies = (electionIds: ReadonlyArray<string>) =>
      Effect.all({
        seats: repo.listSeatTallies(electionIds),
        parties: repo.listElectionPartyTallies(electionIds),
      });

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
              winner: winner === null ? null : toWinner(winner),
            };
          }),
        );
      });

    const winnerPhotos = (rows: ReadonlyArray<CandidacyRow>) =>
      Effect.gen(function* () {
        const ids = rows.filter((row) => row.isWinner).map((row) => row.candidacyId);
        const chosen = choosePhotos(ids, yield* photos.listForCandidacies(ids), policy);
        return new Map(
          chosen.flatMap((photo) => (photo === null ? [] : [[photo.candidacyId, toPhoto(photo)]])),
        );
      });

    const mpSeats = (election: ElectionRow) =>
      Effect.gen(function* () {
        const [constituencies, candidacies, members] = yield* Effect.all([
          repo.listConstituencies(election.id),
          repo.listElectionCandidacies(election.id),
          repo.listParliamentMembers,
        ]);
        const photoOf = yield* winnerPhotos(candidacies);
        const winners = new Map(
          candidacies.filter((row) => row.isWinner).map((row) => [row.constituencyId, row]),
        );
        return {
          seats: [...constituencies]
            .sort((a, b) => a.number - b.number)
            .map((constituency) => ({
              constituency: toConstituency(constituency),
              mp: seatHolder(
                election,
                constituency,
                winners.get(constituency.id) ?? null,
                members,
                photoOf,
              ),
            })),
          check: memberListCheck(members),
        };
      });

    const currentAssembly = repo.latestGeneralElection.pipe(
      Effect.map((election) =>
        election !== null && election.year >= FIRST_ELECTION_ON_2008_BOUNDARIES ? election : null,
      ),
    );

    const constituencyResult = (constituencyId: ConstituencyId) =>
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
        const declared = yield* repo.listDeclaredTotals(constituencyId);
        const declaredBy = (candidacyId: string) => {
          const totals = declared.get(candidacyId);
          return totals === undefined ? null : toDeclaredTotals(totals);
        };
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
            declared: declaredBy(row.candidacyId),
          })),
          notaVotes: constituency.notaVotes,
          totalVotes: total,
          margin: margin(rows),
          source: toSourceRef(constituency.source),
          laterByeElections: yield* laterByeElections(election, constituency),
          vacancy: vacancyOf(election, constituency, yield* repo.listVacancies),
        };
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
          const [constituencies, candidacies, seatTotals, vacancies] = yield* Effect.all([
            repo.listConstituencies(election.id),
            repo.listElectionCandidacies(election.id),
            repo.partySeatTotals("assembly"),
            repo.listVacancies,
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
                toOutcome(
                  constituency,
                  byConstituency.get(constituency.id) ?? [],
                  vacancyOf(election, constituency, vacancies) !== null,
                ),
              ),
            partySeatTotals: rankedSeats(seatTotals),
          };
        }),

      GetVoteShareChange: ({ electionId, partyId }) =>
        Effect.gen(function* () {
          const election = yield* resolveElection(electionId);
          const elections =
            election.house === "lok_sabha" ? repo.listLokSabhaElections : repo.listElections;
          const previous = previousGeneralElection(yield* elections, election);
          const change =
            previous === null
              ? null
              : partyChange(
                  yield* electionResults(election.id),
                  yield* electionResults(previous.id),
                  partyId,
                );
          return {
            election: toElection(election),
            comparison:
              previous === null || change === null
                ? null
                : {
                    previousElection: toElection(previous),
                    party: toNamedParty(change.party),
                    parties: change.parties.map(toNamedParty),
                    seats: change.seats.map((seat) => ({
                      ...seat,
                      constituency: toConstituency(seat.constituency),
                    })),
                  },
          };
        }),

      ListElectionOverviews: () =>
        Effect.gen(function* () {
          const [assembly, lokSabha] = yield* Effect.all([
            repo.listElections,
            repo.listLokSabhaElections,
          ]);
          const elections = [...assembly, ...lokSabha].filter(({ kind }) => kind === "general");
          const ids = elections.map(({ id }) => id);
          const tallies = yield* electionTallies(ids);
          return {
            elections: elections
              .sort((a, b) => b.year - a.year || a.id.localeCompare(b.id))
              .map((election) => toOverview(election, talliesOf(election.id, tallies))),
          };
        }),

      GetElectionSummary: ({ electionId }) =>
        Effect.gen(function* () {
          const election = yield* repo.findElection(electionId);
          if (election?.kind !== "general") return yield* new ElectionNotFound({ electionId });
          const { previous, next } = nearestElections(
            yield* election.house === "lok_sabha" ? repo.listLokSabhaElections : repo.listElections,
            election,
          );
          const ids = previous === null ? [electionId] : [electionId, previous.id];
          const [tallies, constituencies, winners, byeElections] = yield* Effect.all([
            electionTallies(ids),
            repo.listConstituencies(electionId),
            repo.listWinners([electionId]),
            repo.listByeElections(election.house),
          ]);
          const current = talliesOf(electionId, tallies);
          const summary = summarise(
            current,
            previous === null ? null : talliesOf(previous.id, tallies),
          );
          const constituencyOf = new Map(
            constituencies.map((row) => [row.id, toConstituency(row)]),
          );
          const winnerOf = new Map(winners.map((row) => [row.constituencyId, row.winner]));
          const named = <T extends { readonly constituencyId: string }>(rows: ReadonlyArray<T>) =>
            rows.flatMap(({ constituencyId, ...row }) => {
              const constituency = constituencyOf.get(constituencyId);
              return constituency === undefined ? [] : [{ ...row, constituency }];
            });
          const won = (rows: typeof summary.closestWins) =>
            named(rows).flatMap((row) => {
              const winner = winnerOf.get(row.constituency.id);
              return winner === undefined ? [] : [{ ...row, winner: toWinner(winner) }];
            });
          return {
            ...summary,
            ...toOverview(election, current),
            previousElection: previous === null ? null : toElection(previous),
            nextElection: next === null ? null : toElection(next),
            parties: summary.parties.map((row) => ({ ...row, party: toParty(row.party) })),
            closestWins: won(summary.closestWins),
            largestWins: won(summary.largestWins),
            highestTurnout: named(summary.highestTurnout),
            lowestTurnout: named(summary.lowestTurnout),
            byeElections: byeElections
              .filter((seat) => seat.election.termElectionId === electionId)
              .map((seat) => ({
                ...toSeatWinner(seat),
                constituency: toConstituency(seat.constituency),
              })),
            byeElectionsSince:
              election.house === "assembly" && election.year < FIRST_STORED_BYE_ELECTION_YEAR
                ? FIRST_STORED_BYE_ELECTION_YEAR
                : null,
            unpublishedByeElections: unpublishedByeElections
              .filter((missing) => missing.termElectionId === electionId)
              .flatMap(({ constituencyNumber, member }) => {
                const seat = constituencies.find((row) => row.number === constituencyNumber);
                return seat === undefined ? [] : [{ constituency: toConstituency(seat), member }];
              }),
            sources: documentsOf(constituencies.map(({ source }) => source)),
          };
        }),

      GetRecords: ({ house }) =>
        Effect.gen(function* () {
          const elections = (yield* house === "lok_sabha"
            ? repo.listLokSabhaElections
            : repo.listElections).filter(({ kind }) => kind === "general");
          const years = elections.map(({ year }) => year);
          const ids = elections.map(({ id }) => id);
          const [tallies, winners, documents] = yield* Effect.all([
            electionTallies(ids),
            repo.listWinners(ids),
            repo.listElectionDocuments(ids),
          ]);
          const records = electionRecords(elections, tallies, winners);
          if (records.seatRecords.length === 0) {
            return yield* new DataUnavailable({ message: "No election result is stored yet." });
          }
          const { partyChanges, turnoutLeftOut } = records;
          const constituencies = yield* repo.findConstituencies([
            ...new Set([
              ...records.seatRecords.flatMap(({ seats }) =>
                seats.map(({ tally }) => tally.constituencyId),
              ),
              ...turnoutLeftOut.map(({ tally }) => tally.constituencyId),
              ...[...partyChanges.differentEveryTime, ...partyChanges.sameEveryTime].map(
                ({ constituencyId }) => constituencyId,
              ),
              ...partyChanges.leftOut,
            ]),
          ]);
          const constituencyOf = new Map(constituencies.map((row) => [row.id, row]));
          const named = (constituencyId: string) => {
            const row = constituencyOf.get(constituencyId);
            return row === undefined ? [] : [toConstituency(row)];
          };
          const sourcesOf = (shownYears: ReadonlyArray<number>) =>
            elections
              .filter(({ year }) => shownYears.includes(year))
              .sort((x, y) => x.year - y.year)
              .flatMap(({ id }) => documents.filter(({ electionId }) => electionId === id))
              .map(({ source }) => toSourceRef(source));
          const toSeatParties = (seat: (typeof partyChanges.sameEveryTime)[number]) =>
            named(seat.constituencyId).map((constituency) => ({
              constituency,
              parties: seat.parties.map(({ year, party }) => ({
                year,
                party: toNamedParty(party),
              })),
            }));
          return {
            house,
            firstYear: Math.min(...years),
            lastYear: Math.max(...years),
            seatRecords: records.seatRecords.map(({ kind, sinceYear, seats }) => ({
              kind,
              sinceYear,
              seats: seats.flatMap(({ place, value, figures, election, tally, winner }) => {
                const row = constituencyOf.get(tally.constituencyId);
                return row === undefined
                  ? []
                  : [
                      {
                        place,
                        value,
                        figures,
                        election: toElection(election),
                        constituency: toConstituency(row),
                        winner: toWinner(winner),
                        source: toSourceRef(row.source),
                      },
                    ];
              }),
            })),
            turnoutLeftOut: turnoutLeftOut.flatMap(({ election, tally }) =>
              named(tally.constituencyId).map((constituency) => ({
                election: toElection(election),
                constituency,
              })),
            ),
            womenElected: records.womenElected.map(({ place, election, won, seats }) => ({
              place,
              election: toElection(election),
              won,
              seats,
              sources: sourcesOf([election.year]),
            })),
            womenNotRecorded: records.womenNotRecorded,
            partyChanges: {
              years: partyChanges.years,
              seatsCompared: partyChanges.seatsCompared,
              differentEveryTime: partyChanges.differentEveryTime.flatMap(toSeatParties),
              sameEveryTime: partyChanges.sameEveryTime.flatMap(toSeatParties),
              leftOut: partyChanges.leftOut.flatMap(named),
              sources: sourcesOf(partyChanges.years),
            },
          };
        }),

      GetConstituencyResult: ({ constituencyId }) => constituencyResult(constituencyId),

      ListLokSabhaElections: () =>
        Effect.gen(function* () {
          const [byeElections, elections, current, seatTotals] = yield* Effect.all([
            repo.listByeElections("lok_sabha"),
            repo.listLokSabhaElections,
            repo.lokSabhaElection,
            repo.partySeatTotals("lok_sabha"),
          ]);
          return {
            elections: elections.map(toElection),
            currentElectionId: current === null ? null : (current.id as ElectionId),
            partySeatTotals: rankedSeats(seatTotals),
            byeElections: byeElections.flatMap((seat) =>
              seat.election.termElectionId === null
                ? []
                : [
                    {
                      ...toSeatWinner(seat),
                      termElectionId: seat.election.termElectionId as ElectionId,
                      constituency: toConstituency(seat.constituency),
                    },
                  ],
            ),
            unpublishedByeElections,
          };
        }),

      ListMps: () =>
        Effect.gen(function* () {
          const election = yield* repo.lokSabhaElection;
          if (election === null) {
            return yield* new DataUnavailable({ message: "No Lok Sabha election is stored yet." });
          }
          return { election: toElection(election), ...(yield* mpSeats(election)) };
        }),

      GetLokSabhaSeat: ({ constituencyId }) =>
        Effect.gen(function* () {
          const constituency = yield* repo.findConstituency(constituencyId);
          const election =
            constituency === null ? null : yield* repo.findElection(constituency.electionId);
          if (constituency === null || election?.house !== "lok_sabha") {
            return yield* new ConstituencyNotFound({ constituencyId });
          }
          const currentId = (yield* repo.lokSabhaElection)?.id;
          const isCurrent = currentId === election.id;
          const { from, to } = yearsOnTheSameMap(election.year);
          const winners = yield* repo.listLokSabhaWinners(constituency.number, from, to);
          const [result, candidacies, members, segments, current] = yield* Effect.all([
            constituencyResult(constituencyId),
            repo.listCandidacies(constituencyId),
            repo.listParliamentMembers,
            repo.listSegments(constituencyId),
            currentAssembly,
          ]);
          const assemblySeats = current === null ? [] : yield* repo.listConstituencies(current.id);
          const generalElectionId = (election.termElectionId ?? election.id) as ElectionId;
          return {
            result,
            generalElectionId,
            unpublishedByeElection:
              unpublishedByeElections.find(
                (missing) =>
                  missing.termElectionId === election.id &&
                  missing.constituencyNumber === constituency.number,
              ) ?? null,
            mp: isCurrent
              ? seatHolder(
                  election,
                  constituency,
                  candidacies.find((row) => row.isWinner) ?? null,
                  members,
                  yield* winnerPhotos(candidacies),
                )
              : null,
            todaysSeatId:
              (winners.find((seat) => seat.election.id === currentId)?.constituencyId as
                | ConstituencyId
                | undefined) ?? null,
            otherElections: winners
              .filter((seat) => seat.election.id !== election.id)
              .map(toSeatWinner),
            check: isCurrent ? memberListCheck(members) : null,
            segments: segments.flatMap((segment) => toSegment(segment, candidacies, assemblySeats)),
          };
        }),

      GetAssemblySeatMp: ({ constituencyId }) =>
        Effect.gen(function* () {
          const constituency = yield* repo.findConstituency(constituencyId);
          if (constituency === null) return yield* new ConstituencyNotFound({ constituencyId });
          const [own, current, lokSabha] = yield* Effect.all([
            repo.findElection(constituency.electionId),
            currentAssembly,
            repo.lokSabhaElection,
          ]);
          const isCurrentTerm =
            current !== null && (own?.id === current.id || own?.termElectionId === current.id);
          const seat =
            isCurrentTerm && lokSabha !== null
              ? (yield* repo.listLokSabhaSeatsOf([constituency.number]))[0]?.constituency
              : undefined;
          if (seat === undefined || lokSabha === null) return { seat: null };
          const [candidacies, members] = yield* Effect.all([
            repo.listCandidacies(seat.id),
            repo.listParliamentMembers,
          ]);
          return {
            seat: {
              constituency: toConstituency(seat),
              mp: seatHolder(
                lokSabha,
                seat,
                candidacies.find((row) => row.isWinner) ?? null,
                members,
                yield* winnerPhotos(candidacies),
              ),
            },
          };
        }),

      GetAssemblySeatHistory: ({ constituencyId }) =>
        Effect.gen(function* () {
          const constituency = yield* repo.findConstituency(constituencyId);
          const own =
            constituency === null ? null : yield* repo.findElection(constituency.electionId);
          if (constituency === null || own?.house !== "assembly") {
            return yield* new ConstituencyNotFound({ constituencyId });
          }
          const byeElectionsSince = FIRST_STORED_BYE_ELECTION_YEAR;
          if (own.year < FIRST_ELECTION_ON_2008_BOUNDARIES) {
            return { elections: [], byeElectionsSince };
          }
          const [elections, seats] = yield* Effect.all([
            repo.listElections,
            repo.listAssemblySeats(constituency.number, FIRST_ELECTION_ON_2008_BOUNDARIES),
          ]);
          const seatIn = new Map(seats.map((seat) => [seat.electionId, seat.constituencyId]));
          const shown = elections
            .filter(
              (election) =>
                seatIn.has(election.id) ||
                (election.kind === "general" && election.year >= FIRST_ELECTION_ON_2008_BOUNDARIES),
            )
            .sort((a, b) => b.year - a.year || b.id.localeCompare(a.id));
          return {
            elections: yield* Effect.forEach(shown, (election) =>
              Effect.gen(function* () {
                const seatId = seatIn.get(election.id);
                if (seatId === undefined) return { election: toElection(election), result: null };
                const rows = yield* repo.listCandidacies(seatId);
                const winner = rows.find((row) => row.isWinner);
                return {
                  election: toElection(election),
                  result: {
                    constituencyId: seatId as ConstituencyId,
                    winner: winner === undefined ? null : toWinner(winner),
                    margin: margin(rows),
                  },
                };
              }),
            ),
            byeElectionsSince,
          };
        }),

      ListDistricts: () =>
        repo.listDistrictSeats.pipe(
          Effect.map((rows) => ({
            districts: districtsOf(rows).map(toDistrict),
            sources: documentsOf(rows.flatMap(({ sources }) => sources)),
          })),
        ),

      GetDistrict: ({ slug }) =>
        Effect.gen(function* () {
          const district = districtsOf(yield* repo.listDistrictSeats).find(
            (row) => row.slug === slug,
          );
          if (district === undefined) return yield* new DistrictNotFound({ slug });
          const numbers = district.seats.map(({ number }) => number);
          const elections = (yield* repo.listElections).filter(
            ({ year }) => year >= FIRST_ELECTION_ON_2008_BOUNDARIES,
          );
          const ids = elections.map(({ id }) => id);
          const lokSabha = yield* repo.lokSabhaElection;
          const [stateTallies, partiesHere, winners, vacancies, lokSabhaSeats, mps, seatTotals] =
            yield* Effect.all([
              electionTallies(ids),
              repo.listElectionPartyTallies(ids, numbers),
              repo.listAssemblyWinners(numbers, FIRST_ELECTION_ON_2008_BOUNDARIES),
              repo.listVacancies,
              repo.listLokSabhaSeatsOf(numbers),
              lokSabha === null ? Effect.succeed({ seats: [], check: null }) : mpSeats(lokSabha),
              repo.partySeatTotals("assembly"),
            ]);
          const here = new Set(winners.map(({ constituencyId }) => constituencyId));
          const talliesHere = {
            seats: stateTallies.seats.filter((seat) => here.has(seat.constituencyId)),
            parties: partiesHere,
          };
          const results = withMargins(winners, talliesHere.seats);
          const general = elections
            .filter(({ kind }) => kind === "general")
            .sort((a, b) => b.year - a.year);
          const [current] = general;
          const { seats, ...named } = toDistrict(district);
          const seatsToday = seats.map((seat) => {
            const last = current === undefined ? null : lastResult(results, current, seat.number);
            const vacancy =
              current === undefined || last === null
                ? null
                : vacancyOf(current, last.constituency, vacancies);
            return {
              ...seat,
              vacancy,
              lastResult: last === null ? null : toDistrictResult(last),
            };
          });
          return {
            ...named,
            seats: seatsToday.map(({ vacancy, ...seat }) => ({
              ...seat,
              isVacant: vacancy !== null,
            })),
            vacancyCheck:
              seatsToday.find(({ vacancy }) => vacancy !== null)?.vacancy?.check ?? null,
            lokSabhaSeats: mps.seats.flatMap((seat) => {
              const assemblySeats = lokSabhaSeats
                .filter(({ constituency }) => constituency.id === seat.constituency.id)
                .map(({ acNumber }) => acNumber);
              return assemblySeats.length === 0 ? [] : [{ ...seat, assemblySeats }];
            }),
            mpCheck: mps.check,
            elections: general.map((election) => {
              const own = talliesOf(election.id, talliesHere);
              const closest = closestResult(results, election.id);
              return {
                election: toElection(election),
                seatsWithResult: own.seats.length,
                seatsWon: seatsWon(own.parties).map((row) => ({
                  ...row,
                  party: toParty(row.party),
                })),
                turnout: turnout(own.seats),
                stateTurnout: turnout(talliesOf(election.id, stateTallies).seats),
                closest: closest === null ? null : toDistrictResult(closest),
              };
            }),
            partyShares:
              current === undefined
                ? []
                : sharesAgainstState(
                    talliesOf(current.id, talliesHere),
                    talliesOf(current.id, stateTallies),
                  ).map((row) => ({ ...row, party: toNamedParty(row.party) })),
            partySeatTotals: rankedSeats(seatTotals),
            sources: documentsOf([
              ...winners.map(({ constituency }) => constituency.source),
              ...district.seats.flatMap(({ sources }) => sources),
            ]),
          };
        }),

      SearchCandidates: ({ query }) =>
        Effect.gen(function* () {
          const words = searchWords(query);
          if (words.every(isInitial)) return { total: 0, candidates: [] };
          const { total, rows } = yield* repo.searchCandidates(words, CANDIDATES_SHOWN);
          return {
            total,
            candidates: rows.map((row) => ({
              ...toWinner(row),
              isWinner: row.isWinner,
              election: toElection(row.election),
              constituency: toConstituency(row.constituency),
            })),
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

      ListParties: () =>
        Effect.gen(function* () {
          const [rows, assembly, lokSabha] = yield* Effect.all([
            repo.listPartyTallies,
            repo.listElections,
            repo.listLokSabhaElections,
          ]);
          const elections = new Map([...assembly, ...lokSabha].map((row) => [row.id, row]));
          return {
            parties: groupBy(rows, ({ party }) => party.id).map((own) =>
              toPartyListing(
                own[0].party,
                own.flatMap((row) => {
                  const election = elections.get(row.electionId);
                  return election === undefined ? [] : [{ ...row, election }];
                }),
              ),
            ),
          };
        }),

      GetParty: ({ partyId }) =>
        Effect.gen(function* () {
          const party = yield* repo.findParty(partyId);
          if (party === null) return yield* new PartyNotFound({ partyId });
          const [candidacies, elections] = yield* Effect.all([
            repo.listPartyCandidacies(partyId),
            repo.listGeneralElectionVotes,
          ]);
          return {
            ...toPartyListing(party, tallyElections(candidacies)),
            elections: partyElectionResults(candidacies, elections).map((row) => ({
              ...row,
              election: toElection(row.election),
              source: toSourceRef(row.source),
            })),
            repeatWins: repeatWins(candidacies).map((row) => ({
              ...row,
              constituency: toConstituency(row.constituency),
            })),
            byeElections: candidacies
              .filter(({ election }) => election.kind === "bye")
              .sort(
                (a, b) =>
                  b.election.year - a.election.year || b.election.id.localeCompare(a.election.id),
              )
              .map((row) => ({ ...toPartySeat(row), election: toElection(row.election) })),
          };
        }),

      GetPartyElectionSeats: ({ partyId, electionId }) =>
        Effect.gen(function* () {
          const [party, election] = yield* Effect.all([
            repo.findParty(partyId),
            repo.findElection(electionId),
          ]);
          if (party === null) return yield* new PartyNotFound({ partyId });
          if (election === null) return yield* new ElectionNotFound({ electionId });
          const candidacies = yield* repo.listPartyCandidacies(partyId, electionId);
          return {
            election: toElection(election),
            seats: candidacies
              .map(toPartySeat)
              .sort((a, b) => a.constituency.number - b.constituency.number || b.votes - a.votes),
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
