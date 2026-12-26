import { describe, expect, it } from "@effect/vitest";
import { type ElectionId, ElectionRpcs } from "@team-republic/contracts";
import { Effect, Layer } from "effect";
import { RpcTest } from "effect/rpc";
import type {
  CandidacyRow,
  ConstituencyRow,
  ElectionRow,
  PartyRow,
} from "../src/elections/repository.ts";
import { ElectionRpcsLive } from "../src/elections/rpc-handlers.ts";
import { inMemoryRepository } from "./support/in-memory-repository.ts";

const source = {
  sourceDocumentId: "00000000-0000-0000-0000-00000000000a",
  publisher: "Test Publisher",
  title: "Synthetic fixture",
  landingUrl: "https://example.test/fixture",
  sheet: "Sheet1",
  row: 7,
  page: null,
};

const party = (id: string): PartyRow => ({ id, abbreviation: id, nameEn: id, nameTa: null });
const [a, b, fresh] = [party("A"), party("B"), party("NEW")];

const election = (id: string, year: number, overrides: Partial<ElectionRow> = {}): ElectionRow => ({
  id,
  house: "assembly",
  kind: "general",
  year,
  termElectionId: null,
  nameEn: id,
  nameTa: null,
  ...overrides,
});

const seat = (electionId: string, number: number, notaVotes: number | null): ConstituencyRow => ({
  id: `${electionId}/${number}`,
  electionId,
  number,
  nameEn: `Seat ${number}`,
  nameTa: null,
  reservation: null,
  districtEn: null,
  districtTa: null,
  notaVotes,
  source,
});

const votes = (
  electionId: string,
  number: number,
  results: ReadonlyArray<readonly [PartyRow | null, number, ("F" | "M")?]>,
): ReadonlyArray<CandidacyRow> =>
  results.map(([candidateParty, totalVotes, sex = "M"], index) => ({
    candidacyId: `${electionId}/${number}/${index}`,
    candidateId: `${electionId}/${number}/${index}`,
    candidateNameEn: "Candidate",
    candidateNameTa: null,
    constituencyId: `${electionId}/${number}`,
    electionId,
    party: candidateParty,
    sex,
    age: null,
    category: null,
    symbol: null,
    generalVotes: null,
    postalVotes: null,
    totalVotes,
    rank: index + 1,
    isWinner: index === 0,
    source,
  }));

const data = {
  elections: [
    election("old", 2011),
    election("new", 2016),
    election("bye", 2018, { kind: "bye", termElectionId: "new" }),
    election("ls", 2014, { house: "lok_sabha" }),
  ],
  constituencies: [
    seat("old", 1, null),
    seat("old", 2, null),
    seat("new", 1, 10),
    seat("new", 2, 0),
    seat("new", 3, 20),
    seat("bye", 2, 5),
    seat("ls", 1, 1),
  ],
  electors: new Map([
    ["old/1", 200],
    ["old/2", 200],
    ["new/1", 200],
    ["new/3", 100],
  ]),
  candidacies: [
    ...votes("old", 1, [
      [a, 60],
      [b, 40],
    ]),
    ...votes("old", 2, [
      [a, 70],
      [b, 30],
    ]),
    ...votes("new", 1, [
      [a, 50, "F"],
      [a, 30],
      [b, 10],
    ]),
    ...votes("new", 2, [
      [b, 101],
      [null, 99, "F"],
    ]),
    ...votes("new", 3, [
      [b, 45],
      [fresh, 25],
    ]),
    ...votes("bye", 2, [
      [a, 80],
      [b, 20],
    ]),
    ...votes("ls", 1, [
      [a, 9],
      [b, 1],
    ]),
  ],
};

const makeClient = () => RpcTest.makeClient(ElectionRpcs);

const run = <A, E>(
  f: (client: Effect.Success<ReturnType<typeof makeClient>>) => Effect.Effect<A, E>,
) =>
  Effect.gen(function* () {
    return yield* f(yield* makeClient());
  }).pipe(Effect.provide(ElectionRpcsLive.pipe(Layer.provide(inMemoryRepository(data)))));

const summaryOf = (id: string) =>
  run((client) => client.GetElectionSummary({ electionId: id as ElectionId }));

describe("GetElectionSummary", () => {
  it.effect("counts votes with NOTA and says when NOTA was first counted", () =>
    Effect.gen(function* () {
      const summary = yield* summaryOf("new");
      expect(summary).toMatchObject({
        houseSeats: 234,
        seatsWithResult: 3,
        candidates: 7,
        nota: { votes: 30, voteShare: 7.69 },
        totalVotes: 390,
        isFirstWithNota: true,
        previousElection: { id: "old" },
        nextElection: null,
      });
      expect(yield* summaryOf("old")).toMatchObject({ nota: null, isFirstWithNota: false });
    }),
  );

  it.effect("leaves a seat without electors out of both sides of the turnout", () =>
    Effect.gen(function* () {
      const summary = yield* summaryOf("new");
      expect(summary.turnout).toEqual({ electors: 300, votes: 190, percent: 63.33, seats: 2 });
      expect(summary.highestTurnout.map((row) => [row.constituency.number, row.percent])).toEqual([
        [3, 90],
        [1, 50],
      ]);
      expect(summary.lowestTurnout.map((row) => row.constituency.number)).toEqual([1, 3]);
    }),
  );

  it.effect("compares each party with the general election before", () =>
    Effect.gen(function* () {
      const { parties } = yield* summaryOf("new");
      expect(parties.map((row) => row.party?.id ?? null)).toEqual(["B", "A", null, "NEW"]);
      expect(parties[0]).toMatchObject({
        seatsContested: 3,
        seatsWon: 2,
        seatShare: 66.67,
        votes: 156,
        voteShare: 40,
        change: { seatsWon: 2, voteShare: 5 },
      });
      expect(parties[2]?.change).toBeNull();
      expect(parties[3]?.change).toBeNull();
    }),
  );

  it.effect("counts a seat once when a party has two candidates in it", () =>
    Effect.gen(function* () {
      const { parties } = yield* summaryOf("new");
      expect(parties[1]).toMatchObject({ candidates: 2, seatsContested: 1, votes: 80 });
    }),
  );

  it.effect("shows no figure for women when the report lists none at all", () =>
    Effect.gen(function* () {
      expect((yield* summaryOf("new")).women).toEqual({ stood: 2, won: 1 });
      expect((yield* summaryOf("old")).women).toBeNull();
    }),
  );

  it.effect("ranks the closest wins by votes and the largest by share of votes", () =>
    Effect.gen(function* () {
      const summary = yield* summaryOf("new");
      expect(summary.closestWins.map((win) => [win.constituency.number, win.margin])).toEqual([
        [2, 2],
        [1, 20],
        [3, 20],
      ]);
      expect(summary.largestWins.map((win) => [win.constituency.number, win.marginShare])).toEqual([
        [3, 22.22],
        [1, 20],
        [2, 1],
      ]);
    }),
  );

  it.effect("lists the term's bye-elections and cites each document once", () =>
    Effect.gen(function* () {
      const summary = yield* summaryOf("new");
      expect(summary.byeElections).toMatchObject([
        { election: { id: "bye" }, constituency: { number: 2 }, winner: { party: { id: "A" } } },
      ]);
      expect(summary.byeElectionsSince).toBe(2023);
      expect(summary.sources).toMatchObject([{ title: "Synthetic fixture", row: null }]);
      expect(yield* summaryOf("ls")).toMatchObject({ byeElections: [], byeElectionsSince: null });
    }),
  );

  it.effect("has no page for a bye-election", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(summaryOf("bye"));
      expect(error._tag).toBe("ElectionNotFound");
    }),
  );
});

describe("ListElectionOverviews", () => {
  it.effect("lists the general elections of both houses, newest first", () =>
    Effect.gen(function* () {
      const { elections } = yield* run((client) => client.ListElectionOverviews({}));
      expect(elections.map((row) => row.election.id)).toEqual(["new", "ls", "old"]);
      expect(elections[0]?.seatsWon.map((row) => [row.party?.id, row.seats])).toEqual([
        ["B", 2],
        ["A", 1],
      ]);
      expect(elections[1]).toMatchObject({ houseSeats: 39, turnout: null });
    }),
  );
});
