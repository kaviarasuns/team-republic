import { describe, expect, it } from "@effect/vitest";
import { ElectionRpcs, type House, type SeatRecordKind } from "@team-republic/contracts";
import { Effect, Layer } from "effect";
import { RpcTest } from "effect/rpc";
import type { ElectionRow, PartyRow } from "../src/elections/repository.ts";
import { ElectionRpcsLive } from "../src/elections/rpc-handlers.ts";
import { type InMemoryData, inMemoryRepository } from "./support/in-memory-repository.ts";

const source = {
  sourceDocumentId: "00000000-0000-0000-0000-00000000000a",
  publisher: "Test Publisher",
  title: "Synthetic fixture",
  landingUrl: "https://example.test/fixture",
  sheet: null,
  row: null,
  page: 3,
};

const party = (id: string): PartyRow => ({ id, abbreviation: id, nameEn: id, nameTa: null });
const [a, b, c] = [party("A"), party("B"), party("C")];

interface Seat {
  readonly electionId: string;
  readonly number: number;
  readonly votes: ReadonlyArray<number>;
  readonly party?: PartyRow | null;
  readonly electors?: number;
  readonly nota?: number;
  readonly age?: number;
  readonly sex?: string;
}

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

const stored = (
  elections: ReadonlyArray<ElectionRow>,
  seats: ReadonlyArray<Seat>,
): InMemoryData => ({
  elections,
  constituencies: seats.map(({ electionId, number, nota = null }) => ({
    id: `${electionId}/${number}`,
    electionId,
    number,
    nameEn: `Seat ${number}`,
    nameTa: null,
    reservation: null,
    districtEn: null,
    districtTa: null,
    notaVotes: nota,
    source,
  })),
  electors: new Map(
    seats.flatMap(({ electionId, number, electors }) =>
      electors === undefined ? [] : [[`${electionId}/${number}`, electors] as const],
    ),
  ),
  candidacies: seats.flatMap((seat) =>
    seat.votes.map((totalVotes, index) => ({
      candidacyId: `${seat.electionId}/${seat.number}/${index}`,
      candidateId: `${seat.electionId}/${seat.number}/${index}`,
      candidateNameEn: "Candidate",
      candidateNameTa: null,
      constituencyId: `${seat.electionId}/${seat.number}`,
      electionId: seat.electionId,
      party: index === 0 ? (seat.party === undefined ? a : seat.party) : b,
      sex: index === 0 ? (seat.sex ?? "M") : "M",
      age: index === 0 ? (seat.age ?? null) : null,
      category: null,
      symbol: null,
      generalVotes: null,
      postalVotes: null,
      totalVotes,
      rank: index + 1,
      isWinner: index === 0,
      source,
    })),
  ),
});

const recordsOf = (data: InMemoryData, house: House = "assembly") =>
  Effect.gen(function* () {
    const client = yield* RpcTest.makeClient(ElectionRpcs);
    return yield* client.GetRecords({ house });
  }).pipe(Effect.provide(ElectionRpcsLive.pipe(Layer.provide(inMemoryRepository(data)))));

const listed = (records: Effect.Success<ReturnType<typeof recordsOf>>, kind: SeatRecordKind) =>
  records.seatRecords
    .find((record) => record.kind === kind)
    ?.seats.map(({ place, value, election: { year }, constituency }) => [
      place,
      value,
      year,
      constituency.number,
    ]);

describe("GetRecords", () => {
  it.effect("shares a place between equal results and keeps everyone tied for the fifth", () =>
    Effect.gen(function* () {
      const margins = [7, 1, 1, 4, 9, 9, 9, 20];
      const records = yield* recordsOf(
        stored(
          [election("tn-ae-1984", 1984)],
          margins.map((margin, index) => ({
            electionId: "tn-ae-1984",
            number: index + 1,
            votes: [100 + margin, 100],
          })),
        ),
      );
      expect(listed(records, "closest-win")).toEqual([
        [1, 1, 1984, 2],
        [1, 1, 1984, 3],
        [3, 4, 1984, 4],
        [4, 7, 1984, 1],
        [5, 9, 1984, 5],
        [5, 9, 1984, 6],
        [5, 9, 1984, 7],
      ]);
    }),
  );

  it.effect("orders shares by the exact votes, not by the rounded percentage", () =>
    Effect.gen(function* () {
      const records = yield* recordsOf(
        stored(
          [election("tn-ae-1984", 1984)],
          [
            { electionId: "tn-ae-1984", number: 1, votes: [50_001, 49_999] },
            { electionId: "tn-ae-1984", number: 2, votes: [50_000, 49_999] },
          ],
        ),
      );
      expect(listed(records, "smallest-winning-share")).toEqual([
        [1, 50, 1984, 2],
        [2, 50, 1984, 1],
      ]);
    }),
  );

  it.effect("counts neither bye-elections nor the other house", () =>
    Effect.gen(function* () {
      const data = stored(
        [
          election("tn-ae-1984", 1984),
          election("bye", 1985, { kind: "bye", termElectionId: "tn-ae-1984" }),
          election("ls", 1984, { house: "lok_sabha" }),
        ],
        [
          { electionId: "tn-ae-1984", number: 1, votes: [90, 10] },
          { electionId: "bye", number: 1, votes: [51, 50] },
          { electionId: "ls", number: 1, votes: [80, 78] },
        ],
      );
      expect(listed(yield* recordsOf(data), "closest-win")).toEqual([[1, 80, 1984, 1]]);
      expect(listed(yield* recordsOf(data, "lok_sabha"), "closest-win")).toEqual([[1, 2, 1984, 1]]);
    }),
  );

  it.effect(
    "leaves unknown and unreliable numbers of voters out of the turnout and names them",
    () =>
      Effect.gen(function* () {
        const records = yield* recordsOf(
          stored(
            [election("tn-ae-1989", 1989)],
            [
              { electionId: "tn-ae-1989", number: 1, votes: [60, 20], electors: 100 },
              { electionId: "tn-ae-1989", number: 2, votes: [60, 20] },
              { electionId: "tn-ae-1989", number: 186, votes: [60, 38], electors: 100 },
            ],
          ),
        );
        expect(listed(records, "highest-turnout")).toEqual([[1, 80, 1989, 1]]);
        expect(records.turnoutLeftOut.map(({ constituency }) => constituency.number)).toEqual([
          2, 186,
        ]);
      }),
  );

  it.effect("starts a record in the first election that has the figure", () =>
    Effect.gen(function* () {
      const records = yield* recordsOf(
        stored(
          [election("tn-ae-2001", 2001), election("tn-ae-2016", 2016)],
          [
            { electionId: "tn-ae-2001", number: 1, votes: [60, 20] },
            { electionId: "tn-ae-2016", number: 1, votes: [50, 40], nota: 10, age: 30 },
          ],
        ),
      );
      const since = new Map(records.seatRecords.map((row) => [row.kind, row.sinceYear]));
      expect(since.get("closest-win")).toBe(2001);
      expect(since.get("highest-nota")).toBe(2016);
      expect(since.get("oldest-winner")).toBe(2016);
      expect(listed(records, "highest-nota")).toEqual([[1, 10, 2016, 1]]);
    }),
  );

  it.effect("leaves a report without any woman out of the women elected", () =>
    Effect.gen(function* () {
      const records = yield* recordsOf(
        stored(
          [election("tn-ae-1967", 1967), election("tn-ae-1971", 1971)],
          [
            { electionId: "tn-ae-1967", number: 1, votes: [60, 20], sex: "F" },
            { electionId: "tn-ae-1967", number: 2, votes: [60, 20] },
            { electionId: "tn-ae-1971", number: 1, votes: [60, 20] },
          ],
        ),
      );
      expect(records.womenElected).toMatchObject([{ place: 1, won: 1, seats: 2 }]);
      expect(records.womenNotRecorded).toEqual([1971]);
    }),
  );

  it.effect("compares parties on today's boundaries, in seats with every result", () =>
    Effect.gen(function* () {
      const seat = (year: number, number: number, winner: PartyRow | null): Seat => ({
        electionId: `tn-ae-${year}`,
        number,
        votes: [60, 20],
        party: winner,
      });
      const { partyChanges } = yield* recordsOf(
        stored(
          [2006, 2011, 2016, 2021].map((year) => election(`tn-ae-${year}`, year)),
          [
            ...[1, 2, 3, 4, 5].map((number) => seat(2006, number, b)),
            seat(2011, 1, a),
            seat(2016, 1, b),
            seat(2021, 1, c),
            seat(2011, 2, a),
            seat(2016, 2, a),
            seat(2021, 2, a),
            seat(2011, 3, a),
            seat(2016, 3, b),
            seat(2021, 3, a),
            seat(2011, 4, a),
            seat(2021, 4, a),
            seat(2011, 5, null),
            seat(2016, 5, null),
            seat(2021, 5, null),
          ],
        ),
      );
      expect(partyChanges.years).toEqual([2011, 2016, 2021]);
      expect(partyChanges.seatsCompared).toBe(4);
      expect(partyChanges.differentEveryTime.map((row) => row.constituency.number)).toEqual([1]);
      expect(partyChanges.sameEveryTime.map((row) => row.constituency.number)).toEqual([2]);
      expect(partyChanges.leftOut.map(({ number }) => number)).toEqual([4]);
    }),
  );

  it.effect("says so when no election is stored", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(recordsOf(stored([], [])));
      expect(error._tag).toBe("DataUnavailable");
    }),
  );
});
