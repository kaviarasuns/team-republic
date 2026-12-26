import { describe, expect, it } from "@effect/vitest";
import { type ElectionId, ElectionRpcs, type PartyId } from "@team-republic/contracts";
import { Effect, Layer } from "effect";
import { RpcTest } from "effect/rpc";
import type { CandidacyRow, ElectionRow, PartyRow } from "../src/elections/repository.ts";
import { ElectionRpcsLive } from "../src/elections/rpc-handlers.ts";
import { type InMemoryData, inMemoryRepository } from "./support/in-memory-repository.ts";

const source = {
  sourceDocumentId: "00000000-0000-0000-0000-00000000000a",
  publisher: "Test Publisher",
  title: "Synthetic fixture",
  landingUrl: "https://example.test/fixture",
  sheet: null,
  row: null,
  page: null,
};

const party = (abbreviation: string): PartyRow => ({
  id: abbreviation,
  abbreviation,
  nameEn: `Party ${abbreviation}`,
  nameTa: null,
});

const A = party("A");
const B = party("B");

type Vote = readonly [party: PartyRow | null, votes: number, symbol?: string];

const seat = (
  electionId: string,
  number: number,
  notaVotes: number | null,
  votes: ReadonlyArray<Vote>,
) => ({
  constituency: {
    id: `${electionId}-${number}`,
    electionId,
    number,
    nameEn: `Seat ${number}`,
    nameTa: null,
    reservation: null,
    districtEn: null,
    districtTa: null,
    notaVotes,
    source,
  },
  candidacies: votes.map(([own, totalVotes, symbol = null], index): CandidacyRow => ({
    candidacyId: `${electionId}-${number}-${index}`,
    candidateId: `${electionId}-${number}-${index}`,
    candidateNameEn: "Candidate",
    candidateNameTa: null,
    constituencyId: `${electionId}-${number}`,
    electionId,
    party: own,
    sex: null,
    age: null,
    category: null,
    symbol,
    generalVotes: null,
    postalVotes: null,
    totalVotes,
    rank: index + 1,
    isWinner: index === 0,
    source,
  })),
});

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

const seats = [
  seat("1967", 1, null, [
    [A, 60],
    [A, 30],
    [null, 10],
  ]),
  seat("2006", 1, null, [
    [A, 60],
    [B, 40],
  ]),
  seat("2011", 1, null, [
    [B, 60],
    [null, 40],
  ]),
  seat("2016", 1, 10, [
    [A, 60, "Sun"],
    [B, 30, "Moon"],
  ]),
  seat("2016", 2, 100, [
    [B, 700, "Moon"],
    [null, 100],
  ]),
  seat("2021", 1, 0, [
    [A, 50, "Sun"],
    [B, 50, "Star"],
  ]),
  seat("2021", 2, 0, [
    [B, 99, "Moon"],
    [A, 1, "Sun"],
  ]),
  seat("bye", 2, 0, [
    [A, 75, "Kite"],
    [B, 25, "Moon"],
  ]),
  seat("ls-2019", 1, 0, [
    [A, 1],
    [null, 99_999],
  ]),
];

const data: InMemoryData = {
  elections: [
    election("1967", 1967),
    election("2006", 2006),
    election("2011", 2011),
    election("2016", 2016),
    election("2021", 2021),
    election("bye", 2023, { kind: "bye", termElectionId: "2021" }),
    election("ls-2019", 2019, { house: "lok_sabha" }),
  ],
  constituencies: seats.map(({ constituency }) => constituency),
  candidacies: seats.flatMap(({ candidacies }) => candidacies),
};

const makeClient = RpcTest.makeClient(ElectionRpcs);

const run = <A, E>(f: (client: Effect.Success<typeof makeClient>) => Effect.Effect<A, E>) =>
  makeClient.pipe(
    Effect.flatMap(f),
    Effect.provide(ElectionRpcsLive.pipe(Layer.provide(inMemoryRepository(data)))),
  );

const partyA = run((client) => client.GetParty({ partyId: "A" as PartyId }));

describe("party records", () => {
  it.effect("counts a seat once when a party has two candidates there", () =>
    Effect.gen(function* () {
      const { elections } = yield* partyA;
      expect(elections[0]?.result).toEqual({
        seatsContested: 1,
        seatsWon: 1,
        votes: 90,
        voteShare: 90,
        contestedVoteShare: 90,
      });
    }),
  );

  it.effect("divides by every vote in the state, NOTA included, and by the seats contested", () =>
    Effect.gen(function* () {
      const { elections } = yield* partyA;
      const row = elections.find(({ election: { year } }) => year === 2016);
      expect(row?.seatsInReport).toBe(2);
      expect(row?.result).toEqual({
        seatsContested: 1,
        seatsWon: 1,
        votes: 60,
        voteShare: 6,
        contestedVoteShare: 60,
      });
    }),
  );

  it.effect("keeps an election without candidates as a gap, not as zero", () =>
    Effect.gen(function* () {
      const { elections } = yield* partyA;
      expect(elections.map(({ election: { id }, result }) => [id, result === null])).toEqual([
        ["1967", false],
        ["2006", false],
        ["2011", true],
        ["2016", false],
        ["ls-2019", false],
        ["2021", false],
      ]);
    }),
  );

  it.effect("leaves out elections before the first and after the last contested", () =>
    Effect.gen(function* () {
      const { elections } = yield* run((client) => client.GetParty({ partyId: "B" as PartyId }));
      expect(elections.map((row) => row.election.id)).toEqual(["2006", "2011", "2016", "2021"]);
    }),
  );

  it.effect("joins wins by constituency number from 2011 on only, without bye-elections", () =>
    Effect.gen(function* () {
      const { repeatWins } = yield* partyA;
      expect(repeatWins.map(({ constituency, years }) => [constituency.id, years])).toEqual([
        ["2021-1", [2016, 2021]],
      ]);
    }),
  );

  it.effect("lists bye-elections apart from the totals", () =>
    Effect.gen(function* () {
      const { byeElections, tallies } = yield* partyA;
      expect(byeElections.map((row) => [row.election.id, row.voteShare])).toEqual([["bye", 75]]);
      expect(tallies).toEqual([
        {
          house: "assembly",
          elections: 4,
          firstYear: 1967,
          lastYear: 2021,
          seatsContested: 5,
          seatsWon: 4,
        },
        {
          house: "lok_sabha",
          elections: 1,
          firstYear: 2019,
          lastYear: 2019,
          seatsContested: 1,
          seatsWon: 1,
        },
      ]);
    }),
  );

  it.effect("names a symbol only when all candidates of the latest general election share it", () =>
    Effect.gen(function* () {
      const { parties } = yield* run((client) => client.ListParties({}));
      expect(parties.map((row) => [row.party.id, row.symbol])).toEqual([
        ["A", { name: "Sun", year: 2021 }],
        ["B", null],
      ]);
    }),
  );

  it.effect("lists a party's seats in one election", () =>
    Effect.gen(function* () {
      const { seats: listed } = yield* run((client) =>
        client.GetPartyElectionSeats({
          partyId: "A" as PartyId,
          electionId: "2021" as ElectionId,
        }),
      );
      expect(listed.map((row) => [row.constituency.number, row.voteShare, row.isWinner])).toEqual([
        [1, 50, true],
        [2, 1, false],
      ]);
    }),
  );

  it.effect("reports an unknown party", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(
        run((client) => client.GetParty({ partyId: "independent" as PartyId })),
      );
      expect(error).toMatchObject({ _tag: "PartyNotFound" });
    }),
  );
});
