import { describe, expect, it } from "@effect/vitest";
import { ElectionRpcs } from "@team-republic/contracts";
import { Effect, Layer } from "effect";
import { RpcTest } from "effect/rpc";
import type {
  CandidacyRow,
  ConstituencyRow,
  DistrictSeatRow,
  ElectionRow,
  PartyRow,
  SourceRow,
} from "../src/elections/repository.ts";
import { ElectionRpcsLive } from "../src/elections/rpc-handlers.ts";
import { type InMemoryData, inMemoryRepository } from "./support/in-memory-repository.ts";

const source: SourceRow = {
  sourceDocumentId: "00000000-0000-0000-0000-00000000000a",
  publisher: "Test Publisher",
  title: "Synthetic fixture",
  landingUrl: "https://example.test/fixture",
  sheet: null,
  row: null,
  page: null,
};

const party = (id: string): PartyRow => ({ id, abbreviation: id, nameEn: id, nameTa: null });
const [a, b, small, away] = [party("A"), party("B"), party("SMALL"), party("AWAY")];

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

const seat = (electionId: string, number: number): ConstituencyRow => ({
  id: `${electionId}/${number}`,
  electionId,
  number,
  nameEn: `SEAT ${number}`,
  nameTa: null,
  reservation: null,
  districtEn: null,
  districtTa: null,
  notaVotes: 0,
  source,
});

const votes = (
  electionId: string,
  number: number,
  results: ReadonlyArray<readonly [PartyRow, number]>,
): ReadonlyArray<CandidacyRow> =>
  results.map(([candidateParty, totalVotes], index) => ({
    candidacyId: `${electionId}/${number}/${index}`,
    candidateId: `${electionId}/${number}/${index}`,
    candidateNameEn: "Candidate",
    candidateNameTa: null,
    constituencyId: `${electionId}/${number}`,
    electionId,
    party: candidateParty,
    sex: null,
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

const inDistrict = (number: number, districtEn: string): DistrictSeatRow => ({
  number,
  nameEn: `Seat ${number}`,
  nameTa: `தொகுதி ${number}`,
  reservation: "GEN",
  districtEn,
  districtTa: "மாவட்டம்",
  sources: [source],
});

const vacancy = (constituencyNumber: number) => ({
  termElectionId: "new",
  constituencyNumber,
  memberEn: "Candidate",
  reason: "resigned" as const,
  checkedAt: new Date("2026-12-26T00:00:00Z"),
  source,
});

const data: InMemoryData = {
  elections: [
    election("before", 2006),
    election("old", 2016),
    election("old-bye", 2018, { kind: "bye", termElectionId: "old" }),
    election("new", 2021),
    election("new-bye-1", 2023, { kind: "bye", termElectionId: "new" }),
    election("new-bye-2", 2025, { kind: "bye", termElectionId: "new" }),
    election("ls", 2024, { house: "lok_sabha" }),
  ],
  constituencies: [
    seat("before", 1),
    seat("old", 1),
    seat("old", 3),
    seat("old-bye", 2),
    seat("new", 1),
    seat("new", 2),
    seat("new", 3),
    seat("new-bye-1", 1),
    seat("new-bye-2", 1),
    seat("ls", 7),
    seat("ls", 8),
    seat("ls", 9),
  ],
  electors: new Map([
    ["old/1", 200],
    ["old/3", 200],
    ["new/1", 200],
    ["new/2", 200],
    ["new/3", 100],
  ]),
  candidacies: [
    ...votes("before", 1, [[a, 100]]),
    ...votes("old", 1, [
      [a, 60],
      [b, 40],
    ]),
    ...votes("old", 3, [
      [b, 120],
      [a, 80],
    ]),
    ...votes("old-bye", 2, [
      [b, 51],
      [a, 49],
    ]),
    ...votes("new", 1, [
      [a, 60],
      [b, 39],
      [small, 1],
    ]),
    ...votes("new", 2, [
      [b, 52],
      [a, 48],
    ]),
    ...votes("new", 3, [
      [away, 90],
      [a, 10],
    ]),
    ...votes("new-bye-1", 1, [
      [a, 55],
      [b, 45],
    ]),
    ...votes("new-bye-2", 1, [
      [b, 70],
      [a, 30],
    ]),
  ],
  vacancies: [vacancy(2)],
  segments: new Map(
    [
      ["ls/7", 1],
      ["ls/8", 2],
      ["ls/9", 3],
    ].map(([id, acNumber]) => [
      String(id),
      [{ acNumber: Number(acNumber), acNameEn: "", source, votes: [] }],
    ]),
  ),
  districtSeats: [inDistrict(1, "The Hills"), inDistrict(2, "The Hills"), inDistrict(3, "Plains")],
};

const makeClient = RpcTest.makeClient(ElectionRpcs);

const live = ElectionRpcsLive.pipe(Layer.provide(inMemoryRepository(data)));

const district = (slug: string) =>
  Effect.gen(function* () {
    const client = yield* makeClient;
    return yield* client.GetDistrict({ slug });
  }).pipe(Effect.scoped, Effect.provide(live));

describe("districts", () => {
  it.effect("lists each district once, with its seats and a readable address", () =>
    Effect.gen(function* () {
      const client = yield* makeClient;
      const { districts, sources } = yield* client.ListDistricts({});
      expect(districts.map(({ slug, seats }) => [slug, seats.map((row) => row.number)])).toEqual([
        ["the-hills", [1, 2]],
        ["plains", [3]],
      ]);
      expect(sources).toHaveLength(1);
    }).pipe(Effect.scoped, Effect.provide(live)),
  );

  it.effect("names the member after the last bye-election of this term, and vacant seats", () =>
    Effect.gen(function* () {
      const { seats } = yield* district("the-hills");
      expect(seats.map((row) => [row.number, row.isVacant, row.lastResult?.election.id])).toEqual([
        [1, false, "new-bye-2"],
        [2, true, "new"],
      ]);
      expect(seats[0]?.lastResult).toMatchObject({ margin: 40, marginShare: 40 });
    }),
  );

  it.effect("counts today's seats in every general election on today's boundaries", () =>
    Effect.gen(function* () {
      const { elections } = yield* district("the-hills");
      expect(
        elections.map((row) => ({
          id: row.election.id,
          seats: row.seatsWithResult,
          won: row.seatsWon.map(({ party: winner, seats }) => [winner?.id, seats]),
          turnout: row.turnout?.percent,
          state: row.stateTurnout?.percent,
          closest: [row.closest?.number, row.closest?.margin],
        })),
      ).toEqual([
        {
          id: "new",
          seats: 2,
          won: [
            ["A", 1],
            ["B", 1],
          ],
          turnout: 50,
          state: 60,
          closest: [2, 4],
        },
        { id: "old", seats: 1, won: [["A", 1]], turnout: 50, state: 75, closest: [1, 20] },
      ]);
    }),
  );

  it.effect(
    "compares vote shares with the state, and never shows 0% for a party that stayed away",
    () =>
      Effect.gen(function* () {
        const { partyShares } = yield* district("the-hills");
        expect(
          partyShares.map((row) => [
            row.party.id,
            row.seatsContested,
            row.voteShare,
            row.stateVoteShare,
          ]),
        ).toEqual([
          ["A", 2, 54, 39.33],
          ["B", 2, 45.5, 30.33],
          ["AWAY", 0, null, 30],
        ]);
      }),
  );

  it.effect("lists every Lok Sabha constituency that has a seat of the district", () =>
    Effect.gen(function* () {
      const { lokSabhaSeats } = yield* district("the-hills");
      expect(lokSabhaSeats.map((row) => [row.constituency.number, row.assemblySeats])).toEqual([
        [7, [1]],
        [8, [2]],
      ]);
    }),
  );

  it.effect("does not know other addresses", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(district("hills"));
      expect(error).toMatchObject({ _tag: "DistrictNotFound", slug: "hills" });
    }),
  );
});
