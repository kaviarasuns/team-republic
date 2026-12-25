import { describe, expect, it } from "@effect/vitest";
import { type ElectionId, ElectionRpcs, type PartyId } from "@team-republic/contracts";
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
  sheet: null,
  row: null,
  page: null,
};

const party = (id: string): PartyRow => ({ id, abbreviation: id, nameEn: id, nameTa: null });
const [a, b, fresh, gone] = [party("A"), party("B"), party("NEW"), party("GONE")];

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
  results: ReadonlyArray<readonly [PartyRow | null, number]>,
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

const repository = inMemoryRepository({
  elections: [
    election("g-2006", 2006),
    election("g-2011", 2011),
    election("g-2016", 2016),
    election("b-2017", 2017, { kind: "bye", termElectionId: "g-2016" }),
    election("g-2021", 2021),
    election("ls-2004", 2004, { house: "lok_sabha" }),
    election("ls-2009", 2009, { house: "lok_sabha" }),
    election("ls-2019", 2019, { house: "lok_sabha" }),
    election("ls-b-2021", 2021, { house: "lok_sabha", kind: "bye", termElectionId: "ls-2019" }),
    election("ls-2024", 2024, { house: "lok_sabha" }),
  ],
  constituencies: [
    seat("g-2006", 1, null),
    ...[1, 2, 3, 4, 5].map((number) => seat("g-2011", number, null)),
    ...[1, 2, 3, 5].map((number) => seat("g-2016", number, 100)),
    seat("b-2017", 1, 0),
    ...["ls-2004", "ls-2009", "ls-2019", "ls-b-2021", "ls-2024"].map((id) => seat(id, 1, 0)),
    ...[1, 2, 3, 4, 5].map((number) => seat("g-2021", number, 0)),
  ],
  candidacies: [
    ...votes("g-2006", 1, [[a, 1000]]),
    ...votes("g-2011", 1, [
      [b, 600],
      [a, 400],
    ]),
    ...votes("g-2011", 2, [
      [b, 700],
      [gone, 300],
    ]),
    ...votes("g-2011", 3, [
      [a, 500],
      [null, 500],
    ]),
    ...votes("g-2011", 4, [
      [a, 900],
      [b, 100],
    ]),
    ...votes("g-2011", 5, [[b, 1000]]),
    ...votes("g-2016", 1, [
      [a, 500],
      [b, 400],
    ]),
    ...votes("g-2016", 2, [
      [a, 600],
      [b, 300],
    ]),
    ...votes("g-2016", 3, [
      [null, 500],
      [b, 400],
    ]),
    ...votes("g-2016", 5, [
      [b, 500],
      [null, 400],
    ]),
    ...votes("b-2017", 1, [[a, 9999]]),
    ...votes("ls-2004", 1, [[a, 1000]]),
    ...votes("ls-2009", 1, [
      [a, 550],
      [b, 450],
    ]),
    ...votes("ls-2019", 1, [
      [b, 700],
      [a, 300],
    ]),
    ...votes("ls-b-2021", 1, [[a, 9999]]),
    ...votes("ls-2024", 1, [
      [a, 450],
      [b, 550],
    ]),
    ...votes("g-2021", 1, [
      [fresh, 700],
      [a, 300],
    ]),
    ...votes("g-2021", 2, [
      [fresh, 800],
      [a, 200],
    ]),
    ...votes("g-2021", 3, [
      [fresh, 600],
      [b, 400],
    ]),
    ...votes("g-2021", 4, [
      [a, 500],
      [b, 500],
    ]),
  ],
});

const change = (electionId?: string, partyId?: string) =>
  Effect.gen(function* () {
    const client = yield* RpcTest.makeClient(ElectionRpcs);
    return yield* client.GetVoteShareChange({
      ...(electionId === undefined ? {} : { electionId: electionId as ElectionId }),
      ...(partyId === undefined ? {} : { partyId: partyId as PartyId }),
    });
  }).pipe(Effect.provide(ElectionRpcsLive.pipe(Layer.provide(repository))));

const contested = (count: number, voteShare: number) => ({
  status: "contested",
  votes: count,
  voteShare,
});

describe("GetVoteShareChange", () => {
  it.effect("compares shares of all votes, NOTA included, with the general election before", () =>
    Effect.gen(function* () {
      const result = yield* change("g-2016", "A");
      expect(result.election.id).toBe("g-2016");
      expect(result.comparison?.previousElection.id).toBe("g-2011");
      expect(result.comparison?.party.id).toBe("A");
      expect(result.comparison?.seats[0]).toMatchObject({
        constituency: { id: "g-2016/1", number: 1 },
        current: contested(500, 50),
        previous: contested(400, 40),
        change: 10,
      });
    }),
  );

  it.effect("never reads a seat the party did not contest as 0%", () =>
    Effect.gen(function* () {
      const seats = (yield* change("g-2016", "A")).comparison!.seats;
      expect(seats[1]).toMatchObject({
        current: contested(600, 60),
        previous: { status: "not_contested" },
        change: null,
      });
      expect(seats[2]).toMatchObject({
        current: { status: "not_contested" },
        previous: contested(500, 50),
        change: null,
      });
      expect(seats[4]).toMatchObject({
        current: { status: "not_contested" },
        previous: { status: "not_contested" },
        change: null,
      });
    }),
  );

  it.effect("keeps a seat with an adjourned poll, on either side, as having no result", () =>
    Effect.gen(function* () {
      const adjourned = (yield* change("g-2016", "A")).comparison!.seats[3];
      expect(adjourned).toMatchObject({
        constituency: { id: "g-2011/4", number: 4 },
        current: { status: "no_result" },
        previous: contested(900, 90),
        change: null,
      });
      const next = (yield* change("g-2021", "A")).comparison!.seats[3];
      expect(next).toMatchObject({
        constituency: { id: "g-2021/4", number: 4 },
        current: contested(500, 50),
        previous: { status: "no_result" },
        change: null,
      });
    }),
  );

  it.effect("treats a listed seat without any votes as having no result", () =>
    Effect.gen(function* () {
      const seats = (yield* change("g-2021", "B")).comparison!.seats;
      expect(seats[4]).toMatchObject({ current: { status: "no_result" }, change: null });
    }),
  );

  it.effect("leaves the bye-election out of the comparison", () =>
    Effect.gen(function* () {
      const comparison = (yield* change("g-2021", "A")).comparison!;
      expect(comparison.previousElection.id).toBe("g-2016");
      expect(comparison.seats[0]?.previous).toEqual(contested(500, 50));
      expect((yield* change("b-2017")).comparison).toBeNull();
    }),
  );

  it.effect("compares a Lok Sabha election with the Lok Sabha general election before it", () =>
    Effect.gen(function* () {
      const comparison = (yield* change("ls-2024", "A")).comparison!;
      expect(comparison.previousElection.id).toBe("ls-2019");
      expect(comparison.seats).toHaveLength(1);
      expect(comparison.seats[0]).toMatchObject({
        constituency: { id: "ls-2024/1" },
        current: contested(450, 45),
        previous: contested(300, 30),
        change: 15,
      });
      expect((yield* change("ls-2019")).comparison?.previousElection.id).toBe("ls-2009");
      expect((yield* change("ls-b-2021")).comparison).toBeNull();
    }),
  );

  it.effect("has nothing to compare for the first election on the 2008 boundaries", () =>
    Effect.gen(function* () {
      expect((yield* change("g-2011")).comparison).toBeNull();
      expect((yield* change("g-2006")).comparison).toBeNull();
      expect((yield* change("ls-2009")).comparison).toBeNull();
      expect((yield* change("ls-2004")).comparison).toBeNull();
    }),
  );

  it.effect("starts with the party that won most seats among those with a change to show", () =>
    Effect.gen(function* () {
      const comparison = (yield* change()).comparison!;
      expect(comparison.parties.map((row) => row.id)).toEqual(["NEW", "A", "B"]);
      expect(comparison.party.id).toBe("A");
      expect((yield* change("g-2021", "NEW")).comparison?.party.id).toBe("NEW");
    }),
  );

  it.effect("offers no independents and no party absent from the chosen election", () =>
    Effect.gen(function* () {
      const comparison = (yield* change("g-2016", "GONE")).comparison!;
      expect(comparison.parties.map((row) => row.id)).toEqual(["A", "B"]);
      expect(comparison.party.id).toBe("A");
    }),
  );

  it.effect("fails with ElectionNotFound for an unknown election", () =>
    Effect.gen(function* () {
      const error = yield* change("nope").pipe(Effect.flip);
      expect(error._tag).toBe("ElectionNotFound");
    }),
  );
});
