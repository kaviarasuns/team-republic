import {
  and,
  count,
  countDistinct,
  desc,
  eq,
  gte,
  inArray,
  lte,
  type SQL,
  sql,
  sum,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { Effect, Layer } from "effect";
import { Database } from "../db/database.ts";
import * as t from "../db/schema.ts";
import { tamilSeatName } from "../districts/tamil-seat-name.ts";
import { STATE_CODE } from "../ingest/elections.ts";
import { firstElectionOn2008Boundaries, LOK_SABHA_ELECTION } from "../lok-sabha/election.ts";
import { candidateMatches, closestSpellingFirst } from "./candidate-search.ts";
import {
  type CandidacyRow,
  type ConstituencyRow,
  type DeclaredTotalsRow,
  ElectionRepository,
  type SeatWinnerRow,
  type SegmentRow,
  type SourceRow,
} from "./repository.ts";

const affidavitSource = alias(t.sourceDocument, "affidavit_source");

const tamilSource = alias(t.sourceDocument, "tamil_source");

const declaredTotalsColumns = {
  assetsRupees: t.affidavit.assetsRupees,
  assetsPage: t.affidavit.assetsPage,
  liabilitiesRupees: t.affidavit.liabilitiesRupees,
  liabilitiesPage: t.affidavit.liabilitiesPage,
  reviewStatus: t.affidavit.reviewStatus,
  downloadUrl: affidavitSource.downloadUrl,
  sourceDocumentId: affidavitSource.id,
  publisher: affidavitSource.publisher,
  title: affidavitSource.title,
  landingUrl: affidavitSource.landingUrl,
};

type DeclaredTotalsSelect = Omit<DeclaredTotalsRow, "document" | "pdfUrl"> &
  Pick<SourceRow, "sourceDocumentId" | "publisher" | "title" | "landingUrl"> & {
    readonly downloadUrl: string;
  };

const toDeclaredTotalsRow = (row: DeclaredTotalsSelect): DeclaredTotalsRow => ({
  document: {
    sourceDocumentId: row.sourceDocumentId,
    publisher: row.publisher,
    title: row.title,
    landingUrl: row.landingUrl,
    sheet: null,
    row: null,
    page: null,
  },
  pdfUrl: row.downloadUrl,
  assetsRupees: row.assetsRupees,
  assetsPage: row.assetsPage,
  liabilitiesRupees: row.liabilitiesRupees,
  liabilitiesPage: row.liabilitiesPage,
  reviewStatus: row.reviewStatus,
});

const candidacyColumns = {
  candidacyId: t.candidacy.id,
  candidateId: t.candidacy.candidateId,
  candidateNameEn: t.candidate.nameEn,
  candidateNameTa: t.candidate.nameTa,
  constituencyId: t.candidacy.constituencyId,
  electionId: t.candidacy.electionId,
  partyId: t.party.id,
  partyAbbreviation: t.party.abbreviation,
  partyNameEn: t.party.nameEn,
  partyNameTa: t.party.nameTa,
  sex: t.candidacy.sex,
  age: t.candidacy.age,
  category: t.candidacy.category,
  symbol: t.candidacy.symbol,
  generalVotes: t.candidacy.generalVotes,
  postalVotes: t.candidacy.postalVotes,
  totalVotes: t.candidacy.totalVotes,
  rank: t.candidacy.rank,
  isWinner: t.candidacy.isWinner,
  sourceDocumentId: t.sourceDocument.id,
  publisher: t.sourceDocument.publisher,
  title: t.sourceDocument.title,
  landingUrl: t.sourceDocument.landingUrl,
  sheet: t.candidacy.sourceSheet,
  row: t.candidacy.sourceRow,
  page: t.candidacy.sourcePage,
};

type CandidacySelect = {
  [K in keyof typeof candidacyColumns]: (typeof candidacyColumns)[K]["_"]["data"] | null;
};

const toCandidacyRow = (r: CandidacySelect): CandidacyRow => ({
  candidacyId: r.candidacyId!,
  candidateId: r.candidateId!,
  candidateNameEn: r.candidateNameEn,
  candidateNameTa: r.candidateNameTa,
  constituencyId: r.constituencyId!,
  electionId: r.electionId!,
  party:
    r.partyId === null
      ? null
      : {
          id: r.partyId,
          abbreviation: r.partyAbbreviation,
          nameEn: r.partyNameEn,
          nameTa: r.partyNameTa,
        },
  sex: r.sex,
  age: r.age,
  category: r.category,
  symbol: r.symbol,
  generalVotes: r.generalVotes,
  postalVotes: r.postalVotes,
  totalVotes: r.totalVotes ?? 0,
  rank: r.rank ?? 0,
  isWinner: r.isWinner ?? false,
  source: {
    sourceDocumentId: r.sourceDocumentId!,
    publisher: r.publisher!,
    title: r.title!,
    landingUrl: r.landingUrl!,
    sheet: r.sheet,
    row: r.row,
    page: r.page,
  },
});

const toDocumentSource = (document: typeof t.sourceDocument.$inferSelect): SourceRow => ({
  sourceDocumentId: document.id,
  publisher: document.publisher,
  title: document.title,
  landingUrl: document.landingUrl,
  sheet: null,
  row: null,
  page: null,
});

const electionColumns = {
  id: t.election.id,
  house: t.election.house,
  kind: t.election.kind,
  year: t.election.year,
  termElectionId: t.election.termElectionId,
  nameEn: t.election.nameEn,
  nameTa: t.election.nameTa,
};

const winnerColumns = {
  candidateId: t.candidate.id,
  candidateNameEn: t.candidate.nameEn,
  candidateNameTa: t.candidate.nameTa,
  party: {
    id: t.party.id,
    abbreviation: t.party.abbreviation,
    nameEn: t.party.nameEn,
    nameTa: t.party.nameTa,
  },
};

const partyColumns = {
  id: t.party.id,
  key: t.party.key,
  abbreviation: t.party.abbreviation,
  nameEn: t.party.nameEn,
  nameTa: t.party.nameTa,
};

const constituencyColumns = {
  id: t.constituency.id,
  electionId: t.constituency.electionId,
  number: t.constituency.number,
  nameEn: t.constituency.nameEn,
  nameTa: t.constituency.nameTa,
  reservation: t.constituency.reservation,
  districtEn: t.constituency.districtEn,
  districtTa: t.constituency.districtTa,
  currentNameTa: t.acDistrict.acNameTa,
  lokSabhaNameTa: t.lokSabhaSeatName.nameTa,
  currentDistrictEn: t.acDistrict.districtEn,
  currentDistrictTa: t.acDistrict.districtTa,
  notaVotes: t.constituency.notaVotes,
  sourceDocumentId: t.sourceDocument.id,
  publisher: t.sourceDocument.publisher,
  title: t.sourceDocument.title,
  landingUrl: t.sourceDocument.landingUrl,
  sheet: t.constituency.sourceSheet,
  row: t.constituency.sourceRow,
  page: t.constituency.sourcePage,
};

type ConstituencySelect = {
  [K in keyof typeof constituencyColumns]: (typeof constituencyColumns)[K]["_"]["data"] | null;
};

const toConstituencyRow = (r: ConstituencySelect): ConstituencyRow => ({
  id: r.id!,
  electionId: r.electionId!,
  number: r.number!,
  nameEn: r.nameEn,
  nameTa: r.nameTa ?? r.lokSabhaNameTa ?? (r.currentNameTa && tamilSeatName(r.currentNameTa)),
  reservation: r.reservation,
  ...(r.currentDistrictEn === null
    ? { districtEn: r.districtEn, districtTa: r.districtTa }
    : { districtEn: r.currentDistrictEn, districtTa: r.currentDistrictTa }),
  notaVotes: r.notaVotes,
  source: {
    sourceDocumentId: r.sourceDocumentId!,
    publisher: r.publisher!,
    title: r.title!,
    landingUrl: r.landingUrl!,
    sheet: r.sheet,
    row: r.row,
    page: r.page,
  },
});

const currentDistrict = and(
  eq(t.election.house, "assembly"),
  eq(t.acDistrict.stateCode, t.election.stateCode),
  eq(t.acDistrict.acNumber, t.constituency.number),
  gte(t.election.year, t.acDistrict.fromElectionYear),
);

const lokSabhaSeat = and(
  eq(t.election.house, "lok_sabha"),
  eq(t.lokSabhaSeatName.stateCode, t.election.stateCode),
  eq(t.lokSabhaSeatName.number, t.constituency.number),
  gte(t.election.year, t.lokSabhaSeatName.fromElectionYear),
);

const isWoman = sql`upper(left(${t.candidacy.sex}, 1)) = 'F'`;

const isUuid = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

export const ElectionRepositoryDrizzle = Layer.effect(
  ElectionRepository,
  Effect.gen(function* () {
    const db = yield* Database;
    const run = <A, E>(query: Effect.Effect<A, E>) => query.pipe(Effect.orDie);

    const selectCandidacies = () =>
      db
        .select(candidacyColumns)
        .from(t.candidacy)
        .innerJoin(t.candidate, eq(t.candidate.id, t.candidacy.candidateId))
        .innerJoin(t.sourceDocument, eq(t.sourceDocument.id, t.candidacy.sourceDocumentId))
        .leftJoin(t.party, eq(t.party.id, t.candidacy.partyId));

    const selectConstituencies = () =>
      db
        .select(constituencyColumns)
        .from(t.constituency)
        .innerJoin(t.sourceDocument, eq(t.sourceDocument.id, t.constituency.sourceDocumentId))
        .innerJoin(t.election, eq(t.election.id, t.constituency.electionId))
        .leftJoin(t.acDistrict, currentDistrict)
        .leftJoin(t.lokSabhaSeatName, lokSabhaSeat);

    const listSeatWinners = (where: SQL | undefined): Effect.Effect<ReadonlyArray<SeatWinnerRow>> =>
      run(
        db
          .select({
            election: electionColumns,
            constituency: constituencyColumns,
            ...winnerColumns,
          })
          .from(t.candidacy)
          .innerJoin(t.election, eq(t.election.id, t.candidacy.electionId))
          .innerJoin(t.constituency, eq(t.constituency.id, t.candidacy.constituencyId))
          .innerJoin(t.sourceDocument, eq(t.sourceDocument.id, t.constituency.sourceDocumentId))
          .innerJoin(t.candidate, eq(t.candidate.id, t.candidacy.candidateId))
          .leftJoin(t.party, eq(t.party.id, t.candidacy.partyId))
          .leftJoin(t.acDistrict, currentDistrict)
          .leftJoin(t.lokSabhaSeatName, lokSabhaSeat)
          .where(and(where, eq(t.candidacy.isWinner, true)))
          .orderBy(t.election.id),
      ).pipe(
        Effect.map((rows) =>
          rows.map(({ election, constituency, ...winner }) => {
            const seat = toConstituencyRow(constituency);
            return { election, constituency: seat, constituencyId: seat.id, winner };
          }),
        ),
      );

    const seatVotes = db
      .select({
        constituencyId: t.candidacy.constituencyId,
        candidateVotes: sum(t.candidacy.totalVotes).as("candidate_votes"),
      })
      .from(t.candidacy)
      .where(eq(t.candidacy.status, "result"))
      .groupBy(t.candidacy.constituencyId)
      .as("seat_votes");

    return ElectionRepository.of({
      listElections: run(
        db
          .select(electionColumns)
          .from(t.election)
          .where(eq(t.election.house, "assembly"))
          .orderBy(desc(t.election.year), t.election.id),
      ),

      latestGeneralElection: run(
        db
          .select(electionColumns)
          .from(t.election)
          .where(and(eq(t.election.house, "assembly"), eq(t.election.kind, "general")))
          .orderBy(desc(t.election.year))
          .limit(1),
      ).pipe(Effect.map((rows) => rows[0] ?? null)),

      findElection: (id) =>
        id.includes("\0")
          ? Effect.succeed(null)
          : run(db.select(electionColumns).from(t.election).where(eq(t.election.id, id))).pipe(
              Effect.map((rows) => rows[0] ?? null),
            ),

      listConstituencies: (electionId) =>
        run(
          selectConstituencies()
            .where(eq(t.constituency.electionId, electionId))
            .orderBy(t.constituency.number),
        ).pipe(Effect.map((rows) => rows.map(toConstituencyRow))),

      findConstituency: (id) =>
        isUuid(id)
          ? run(selectConstituencies().where(eq(t.constituency.id, id))).pipe(
              Effect.map((rows) => (rows[0] === undefined ? null : toConstituencyRow(rows[0]))),
            )
          : Effect.succeed(null),

      findConstituencies: (ids) =>
        run(selectConstituencies().where(inArray(t.constituency.id, [...ids]))).pipe(
          Effect.map((rows) => rows.map(toConstituencyRow)),
        ),

      listByeElectionSeats: (termElectionId, number) =>
        run(
          db
            .select({ election: electionColumns, constituency: constituencyColumns })
            .from(t.election)
            .innerJoin(t.constituency, eq(t.constituency.electionId, t.election.id))
            .innerJoin(t.sourceDocument, eq(t.sourceDocument.id, t.constituency.sourceDocumentId))
            .leftJoin(t.acDistrict, currentDistrict)
            .leftJoin(t.lokSabhaSeatName, lokSabhaSeat)
            .where(
              and(
                eq(t.election.kind, "bye"),
                eq(t.election.termElectionId, termElectionId),
                eq(t.constituency.number, number),
              ),
            )
            .orderBy(t.election.id),
        ).pipe(
          Effect.map((rows) =>
            rows.map((row) => ({
              election: row.election,
              constituency: toConstituencyRow(row.constituency),
            })),
          ),
        ),

      listAssemblySeats: (number, fromYear) =>
        run(
          db
            .select({ electionId: t.election.id, constituencyId: t.constituency.id })
            .from(t.constituency)
            .innerJoin(t.election, eq(t.election.id, t.constituency.electionId))
            .where(
              and(
                eq(t.election.house, "assembly"),
                gte(t.election.year, fromYear),
                eq(t.constituency.number, number),
              ),
            ),
        ),

      listElectionCandidacies: (electionId) =>
        run(
          selectCandidacies().where(
            and(eq(t.candidacy.electionId, electionId), eq(t.candidacy.status, "result")),
          ),
        ).pipe(Effect.map((rows) => rows.map(toCandidacyRow))),

      listSeatTallies: (electionIds) =>
        run(
          db
            .select({
              electionId: t.constituency.electionId,
              constituencyId: t.constituency.id,
              number: t.constituency.number,
              candidates: count(),
              electors: t.constituency.electors,
              notaVotes: t.constituency.notaVotes,
              candidateVotes: sql`sum(${t.candidacy.totalVotes})`.mapWith(Number),
              topVotes: sql<
                number[]
              >`(array_agg(${t.candidacy.totalVotes} order by ${t.candidacy.totalVotes} desc))[1:2]`,
            })
            .from(t.constituency)
            .innerJoin(t.candidacy, eq(t.candidacy.constituencyId, t.constituency.id))
            .where(
              and(
                inArray(t.constituency.electionId, [...electionIds]),
                eq(t.candidacy.status, "result"),
              ),
            )
            .groupBy(t.constituency.id)
            .orderBy(t.constituency.number),
        ),

      listElectionPartyTallies: (electionIds, seatNumbers) =>
        run(
          db
            .select({
              electionId: t.candidacy.electionId,
              party: winnerColumns.party,
              candidates: count(),
              women: sql`count(*) filter (where ${isWoman})`.mapWith(Number),
              seatsContested: countDistinct(t.candidacy.constituencyId),
              seatsWon: sql`count(*) filter (where ${t.candidacy.isWinner})`.mapWith(Number),
              seatsWonByWomen:
                sql`count(*) filter (where ${t.candidacy.isWinner} and ${isWoman})`.mapWith(Number),
              votes: sql`sum(${t.candidacy.totalVotes})`.mapWith(Number),
            })
            .from(t.candidacy)
            .leftJoin(t.party, eq(t.party.id, t.candidacy.partyId))
            .where(
              and(
                inArray(t.candidacy.electionId, [...electionIds]),
                eq(t.candidacy.status, "result"),
                seatNumbers === undefined
                  ? undefined
                  : inArray(
                      t.candidacy.constituencyId,
                      db
                        .select({ id: t.constituency.id })
                        .from(t.constituency)
                        .where(inArray(t.constituency.number, [...seatNumbers])),
                    ),
              ),
            )
            .groupBy(t.candidacy.electionId, t.party.id),
        ),

      listWinners: (electionIds) =>
        run(
          db
            .select({
              constituencyId: t.candidacy.constituencyId,
              ...winnerColumns,
              age: t.candidacy.age,
            })
            .from(t.candidacy)
            .innerJoin(t.candidate, eq(t.candidate.id, t.candidacy.candidateId))
            .leftJoin(t.party, eq(t.party.id, t.candidacy.partyId))
            .where(
              and(
                inArray(t.candidacy.electionId, [...electionIds]),
                eq(t.candidacy.isWinner, true),
              ),
            ),
        ).pipe(
          Effect.map((rows) =>
            rows.map(({ constituencyId, ...winner }) => ({ constituencyId, winner })),
          ),
        ),

      listElectionDocuments: (electionIds) =>
        run(
          db
            .selectDistinct({ electionId: t.constituency.electionId, document: t.sourceDocument })
            .from(t.constituency)
            .innerJoin(t.sourceDocument, eq(t.sourceDocument.id, t.constituency.sourceDocumentId))
            .where(inArray(t.constituency.electionId, [...electionIds])),
        ).pipe(
          Effect.map((rows) =>
            rows.map(({ electionId, document }) => ({
              electionId,
              source: toDocumentSource(document),
            })),
          ),
        ),

      partySeatTotals: (house) =>
        run(
          db
            .select({
              id: t.party.id,
              abbreviation: t.party.abbreviation,
              nameEn: t.party.nameEn,
              nameTa: t.party.nameTa,
              seats: count(),
            })
            .from(t.candidacy)
            .innerJoin(t.party, eq(t.party.id, t.candidacy.partyId))
            .innerJoin(t.election, eq(t.election.id, t.candidacy.electionId))
            .where(
              and(
                eq(t.candidacy.isWinner, true),
                eq(t.candidacy.status, "result"),
                eq(t.election.house, house),
                eq(t.election.kind, "general"),
                gte(t.election.year, firstElectionOn2008Boundaries[house]),
              ),
            )
            .groupBy(t.party.id),
        ).pipe(
          Effect.map((rows) =>
            rows.map(({ seats, ...party }) => ({ party, seats: Number(seats) })),
          ),
        ),

      listPartyTallies: run(
        db
          .select({
            party: partyColumns,
            electionId: t.candidacy.electionId,
            seatsContested: countDistinct(t.candidacy.constituencyId),
            seatsWon: sql<string>`count(*) filter (where ${t.candidacy.isWinner})`,
            symbols: sql<Array<string | null>>`array_agg(distinct ${t.candidacy.symbol})`,
          })
          .from(t.candidacy)
          .innerJoin(t.party, eq(t.party.id, t.candidacy.partyId))
          .where(eq(t.candidacy.status, "result"))
          .groupBy(t.party.id, t.candidacy.electionId),
      ).pipe(
        Effect.map((rows) =>
          rows.map((row) => ({
            ...row,
            seatsContested: Number(row.seatsContested),
            seatsWon: Number(row.seatsWon),
          })),
        ),
      ),

      findParty: (id) =>
        isUuid(id)
          ? run(db.select(partyColumns).from(t.party).where(eq(t.party.id, id))).pipe(
              Effect.map((rows) => rows[0] ?? null),
            )
          : Effect.succeed(null),

      listGeneralElectionVotes: run(
        db
          .select({
            election: electionColumns,
            document: t.sourceDocument,
            seats: count(),
            candidateVotes: sum(seatVotes.candidateVotes),
            notaVotes: sum(t.constituency.notaVotes),
          })
          .from(t.election)
          .innerJoin(t.constituency, eq(t.constituency.electionId, t.election.id))
          .innerJoin(seatVotes, eq(seatVotes.constituencyId, t.constituency.id))
          .innerJoin(t.sourceDocument, eq(t.sourceDocument.id, t.election.sourceDocumentId))
          .where(eq(t.election.kind, "general"))
          .groupBy(t.election.id, t.sourceDocument.id)
          .orderBy(t.election.year),
      ).pipe(
        Effect.map((rows) =>
          rows.map(({ election, document, seats, candidateVotes, notaVotes }) => ({
            election,
            seats: Number(seats),
            candidateVotes: Number(candidateVotes),
            notaVotes: Number(notaVotes),
            source: toDocumentSource(document),
          })),
        ),
      ),

      listPartyCandidacies: (partyId, electionId) =>
        run(
          db
            .select({
              election: electionColumns,
              constituency: constituencyColumns,
              candidateId: t.candidate.id,
              candidateNameEn: t.candidate.nameEn,
              candidateNameTa: t.candidate.nameTa,
              symbol: t.candidacy.symbol,
              totalVotes: t.candidacy.totalVotes,
              isWinner: t.candidacy.isWinner,
              candidateVotes: seatVotes.candidateVotes,
            })
            .from(t.candidacy)
            .innerJoin(t.election, eq(t.election.id, t.candidacy.electionId))
            .innerJoin(t.constituency, eq(t.constituency.id, t.candidacy.constituencyId))
            .innerJoin(seatVotes, eq(seatVotes.constituencyId, t.constituency.id))
            .innerJoin(t.sourceDocument, eq(t.sourceDocument.id, t.constituency.sourceDocumentId))
            .innerJoin(t.candidate, eq(t.candidate.id, t.candidacy.candidateId))
            .leftJoin(t.acDistrict, currentDistrict)
            .leftJoin(t.lokSabhaSeatName, lokSabhaSeat)
            .where(
              and(
                eq(t.candidacy.partyId, partyId),
                eq(t.candidacy.status, "result"),
                electionId === undefined ? undefined : eq(t.candidacy.electionId, electionId),
              ),
            ),
        ).pipe(
          Effect.map((rows) =>
            rows.map(({ constituency, totalVotes, candidateVotes, ...row }) => ({
              ...row,
              constituency: toConstituencyRow(constituency),
              totalVotes: totalVotes ?? 0,
              candidateVotes: Number(candidateVotes),
            })),
          ),
        ),

      listCandidacies: (constituencyId) =>
        isUuid(constituencyId)
          ? run(
              selectCandidacies().where(
                and(
                  eq(t.candidacy.constituencyId, constituencyId),
                  eq(t.candidacy.status, "result"),
                ),
              ),
            ).pipe(Effect.map((rows) => rows.map(toCandidacyRow)))
          : Effect.succeed([]),

      searchCandidates: (words, limit) =>
        run(
          db
            .select({
              election: electionColumns,
              constituency: constituencyColumns,
              ...winnerColumns,
              isWinner: t.candidacy.isWinner,
              total: sql<string>`count(*) over ()`,
            })
            .from(t.candidacy)
            .innerJoin(t.election, eq(t.election.id, t.candidacy.electionId))
            .innerJoin(t.constituency, eq(t.constituency.id, t.candidacy.constituencyId))
            .innerJoin(t.sourceDocument, eq(t.sourceDocument.id, t.constituency.sourceDocumentId))
            .innerJoin(t.candidate, eq(t.candidate.id, t.candidacy.candidateId))
            .leftJoin(t.party, eq(t.party.id, t.candidacy.partyId))
            .leftJoin(t.acDistrict, currentDistrict)
            .leftJoin(t.lokSabhaSeatName, lokSabhaSeat)
            .where(candidateMatches(words))
            .orderBy(
              ...closestSpellingFirst(words),
              desc(t.election.year),
              desc(t.election.id),
              desc(t.candidacy.isWinner),
              desc(t.candidacy.totalVotes),
              t.candidate.id,
            )
            .limit(limit),
        ).pipe(
          Effect.map((found) => ({
            total: Number(found[0]?.total ?? 0),
            rows: found.map(({ constituency, total: _, ...row }) => ({
              ...row,
              constituency: toConstituencyRow(constituency),
            })),
          })),
        ),

      findCandidate: (id) =>
        isUuid(id)
          ? run(
              db
                .select({
                  id: t.candidate.id,
                  nameEn: t.candidate.nameEn,
                  nameTa: t.candidate.nameTa,
                })
                .from(t.candidate)
                .where(eq(t.candidate.id, id)),
            ).pipe(Effect.map((rows) => rows[0] ?? null))
          : Effect.succeed(null),

      listCandidaciesForCandidate: (candidateId) =>
        isUuid(candidateId)
          ? run(
              selectCandidacies().where(
                and(eq(t.candidacy.candidateId, candidateId), eq(t.candidacy.status, "result")),
              ),
            ).pipe(Effect.map((rows) => rows.map(toCandidacyRow)))
          : Effect.succeed([]),

      listVacancies: run(
        db
          .select({ vacancy: t.assemblyVacancy, document: t.sourceDocument })
          .from(t.assemblyVacancy)
          .innerJoin(t.sourceDocument, eq(t.sourceDocument.id, t.assemblyVacancy.sourceDocumentId)),
      ).pipe(
        Effect.map((rows) =>
          rows.map(({ vacancy, document }) => ({
            termElectionId: vacancy.termElectionId,
            constituencyNumber: vacancy.constituencyNumber,
            memberEn: vacancy.memberEn,
            reason: vacancy.reason,
            checkedAt: vacancy.checkedAt,
            source: toDocumentSource(document),
          })),
        ),
      ),

      lokSabhaElection: run(
        db.select(electionColumns).from(t.election).where(eq(t.election.id, LOK_SABHA_ELECTION.id)),
      ).pipe(Effect.map((rows) => rows[0] ?? null)),

      listLokSabhaElections: run(
        db
          .select(electionColumns)
          .from(t.election)
          .where(and(eq(t.election.house, "lok_sabha"), eq(t.election.kind, "general")))
          .orderBy(desc(t.election.year)),
      ),

      listLokSabhaWinners: (number, fromYear, toYear) =>
        run(
          db
            .select({
              election: electionColumns,
              constituencyId: t.constituency.id,
              ...winnerColumns,
            })
            .from(t.candidacy)
            .innerJoin(t.election, eq(t.election.id, t.candidacy.electionId))
            .innerJoin(t.constituency, eq(t.constituency.id, t.candidacy.constituencyId))
            .innerJoin(t.candidate, eq(t.candidate.id, t.candidacy.candidateId))
            .leftJoin(t.party, eq(t.party.id, t.candidacy.partyId))
            .where(
              and(
                eq(t.election.house, "lok_sabha"),
                gte(t.election.year, fromYear),
                lte(t.election.year, toYear),
                eq(t.constituency.number, number),
                eq(t.candidacy.isWinner, true),
              ),
            )
            .orderBy(desc(t.election.year), desc(t.election.id)),
        ).pipe(
          Effect.map((rows) =>
            rows.map(({ election, constituencyId, ...winner }) => ({
              election,
              constituencyId,
              winner,
            })),
          ),
        ),

      listByeElections: (house) =>
        listSeatWinners(and(eq(t.election.house, house), eq(t.election.kind, "bye"))),

      listDistrictSeats: run(
        db
          .select({ seat: t.acDistrict, english: t.sourceDocument, tamil: tamilSource })
          .from(t.acDistrict)
          .innerJoin(t.sourceDocument, eq(t.sourceDocument.id, t.acDistrict.sourceDocumentEnId))
          .innerJoin(tamilSource, eq(tamilSource.id, t.acDistrict.sourceDocumentTaId))
          .where(eq(t.acDistrict.stateCode, STATE_CODE))
          .orderBy(t.acDistrict.acNumber),
      ).pipe(
        Effect.map((rows) =>
          rows.map(({ seat, english, tamil }) => ({
            number: seat.acNumber,
            nameEn: tamilSeatName(seat.acNameEn),
            nameTa: tamilSeatName(seat.acNameTa),
            reservation: seat.reservation,
            districtEn: seat.districtEn,
            districtTa: seat.districtTa,
            sources: [toDocumentSource(english), toDocumentSource(tamil)],
          })),
        ),
      ),

      listAssemblyWinners: (seatNumbers, fromYear) =>
        listSeatWinners(
          and(
            eq(t.election.house, "assembly"),
            gte(t.election.year, fromYear),
            inArray(t.constituency.number, [...seatNumbers]),
          ),
        ),

      listParliamentMembers: run(
        db
          .select({ member: t.parliamentMember, document: t.sourceDocument })
          .from(t.parliamentMember)
          .innerJoin(t.sourceDocument, eq(t.sourceDocument.id, t.parliamentMember.sourceDocumentId))
          .where(
            and(
              eq(t.parliamentMember.stateCode, STATE_CODE),
              eq(t.parliamentMember.lokSabha, LOK_SABHA_ELECTION.lokSabha),
            ),
          ),
      ).pipe(
        Effect.map((rows) =>
          rows.map(({ member, document }) => ({
            constituencyNumber: member.constituencyNumber,
            nameEn: member.nameEn,
            partyAbbreviation: member.partyAbbreviation,
            status: member.status,
            isElectionWinner: member.isElectionWinner,
            checkedAt: member.checkedAt,
            source: toDocumentSource(document),
          })),
        ),
      ),

      listLokSabhaSeatsOf: (acNumbers) =>
        run(
          db
            .select({ acNumber: t.assemblySegment.acNumber, constituency: constituencyColumns })
            .from(t.assemblySegment)
            .innerJoin(t.constituency, eq(t.constituency.id, t.assemblySegment.constituencyId))
            .innerJoin(t.sourceDocument, eq(t.sourceDocument.id, t.constituency.sourceDocumentId))
            .innerJoin(t.election, eq(t.election.id, t.constituency.electionId))
            .leftJoin(t.acDistrict, currentDistrict)
            .leftJoin(t.lokSabhaSeatName, lokSabhaSeat)
            .where(
              and(
                eq(t.constituency.electionId, LOK_SABHA_ELECTION.id),
                inArray(t.assemblySegment.acNumber, [...acNumbers]),
              ),
            )
            .orderBy(t.constituency.number, t.assemblySegment.acNumber),
        ).pipe(
          Effect.map((rows) =>
            rows.map(({ acNumber, constituency }) => ({
              acNumber,
              constituency: toConstituencyRow(constituency),
            })),
          ),
        ),

      listSegments: (constituencyId) =>
        isUuid(constituencyId)
          ? run(
              db
                .select({
                  segment: t.assemblySegment,
                  vote: t.assemblySegmentVote,
                  document: t.sourceDocument,
                })
                .from(t.assemblySegment)
                .innerJoin(
                  t.assemblySegmentVote,
                  eq(t.assemblySegmentVote.segmentId, t.assemblySegment.id),
                )
                .innerJoin(
                  t.sourceDocument,
                  eq(t.sourceDocument.id, t.assemblySegment.sourceDocumentId),
                )
                .where(eq(t.assemblySegment.constituencyId, constituencyId))
                .orderBy(t.assemblySegment.acNumber, t.assemblySegmentVote.sourceRow),
            ).pipe(
              Effect.map((rows) => {
                const segments = new Map<
                  number,
                  SegmentRow & { votes: SegmentRow["votes"][number][] }
                >();
                for (const { segment, vote, document } of rows) {
                  const found = segments.get(segment.acNumber) ?? {
                    acNumber: segment.acNumber,
                    acNameEn: segment.acNameEn,
                    source: {
                      sourceDocumentId: document.id,
                      publisher: document.publisher,
                      title: document.title,
                      landingUrl: document.landingUrl,
                      sheet: segment.sourceSheet,
                      row: segment.sourceRow,
                      page: segment.sourcePage,
                    },
                    votes: [],
                  };
                  found.votes.push({
                    candidacyId: vote.candidacyId,
                    candidateNameEn: vote.candidateNameEn,
                    evmVotes: vote.evmVotes,
                  });
                  segments.set(segment.acNumber, found);
                }
                return [...segments.values()];
              }),
            )
          : Effect.succeed([]),

      listDeclaredTotals: (constituencyId) =>
        isUuid(constituencyId)
          ? run(
              db
                .select({ ...declaredTotalsColumns, candidacyId: t.affidavit.candidacyId })
                .from(t.affidavit)
                .innerJoin(affidavitSource, eq(affidavitSource.id, t.affidavit.sourceDocumentId))
                .innerJoin(t.candidacy, eq(t.candidacy.id, t.affidavit.candidacyId))
                .where(eq(t.candidacy.constituencyId, constituencyId)),
            ).pipe(
              Effect.map(
                (rows) => new Map(rows.map((row) => [row.candidacyId, toDeclaredTotalsRow(row)])),
              ),
            )
          : Effect.succeed(new Map()),

      findAffidavit: (candidacyId) =>
        Effect.gen(function* () {
          const rows = yield* run(
            db
              .select({
                ...declaredTotalsColumns,
                id: t.affidavit.id,
                education: t.affidavit.education,
                educationPage: t.affidavit.educationPage,
                criminalCasesStatus: t.affidavit.criminalCasesStatus,
                criminalCasesPage: t.affidavit.criminalCasesPage,
                details: t.affidavit.details,
              })
              .from(t.affidavit)
              .innerJoin(affidavitSource, eq(affidavitSource.id, t.affidavit.sourceDocumentId))
              .where(eq(t.affidavit.candidacyId, candidacyId)),
          );
          const row = rows[0];
          if (row === undefined) return null;
          const cases = yield* run(
            db
              .select({
                description: t.affidavitCriminalCase.description,
                status: t.affidavitCriminalCase.status,
                page: t.affidavitCriminalCase.page,
              })
              .from(t.affidavitCriminalCase)
              .where(eq(t.affidavitCriminalCase.affidavitId, row.id))
              .orderBy(t.affidavitCriminalCase.page, t.affidavitCriminalCase.createdAt),
          );
          return {
            ...toDeclaredTotalsRow(row),
            education: row.education,
            educationPage: row.educationPage,
            criminalCasesStatus: row.criminalCasesStatus,
            criminalCasesPage: row.criminalCasesPage,
            criminalCases: cases,
            details: row.details,
          };
        }),
    });
  }),
);
