import { describe, expect, it } from "@effect/vitest";
import { type ConstituencyId, ElectionRpcs } from "@team-republic/contracts";
import { ConfigProvider, Effect, Layer } from "effect";
import { RpcTest } from "effect/rpc";
import type {
  CandidacyRow,
  ConstituencyRow,
  ElectionRow,
  ParliamentMemberRow,
} from "../../src/elections/repository.ts";
import { ElectionRpcsLive } from "../../src/elections/rpc-handlers.ts";
import type { PhotoRecord } from "../../src/photos/selection.ts";
import { type InMemoryData, inMemoryRepository } from "../support/in-memory-repository.ts";

const source = {
  sourceDocumentId: "00000000-0000-0000-0000-00000000000a",
  publisher: "Test Publisher",
  title: "Synthetic fixture",
  landingUrl: "https://example.test/fixture",
  sheet: null,
  row: null,
  page: null,
};
const election = (id: string, house: ElectionRow["house"], year: number): ElectionRow => ({
  id,
  house,
  kind: "general",
  year,
  termElectionId: null,
  nameEn: id,
  nameTa: null,
});
const seat = (id: string, electionId: string, nameEn: string): ConstituencyRow => ({
  id,
  electionId,
  number: 1,
  nameEn,
  nameTa: null,
  reservation: null,
  districtEn: null,
  districtTa: null,
  notaVotes: 5,
  source,
});
const candidacy = (id: string, name: string, votes: number, rank: number): CandidacyRow => ({
  candidacyId: `c-${id}`,
  candidateId: `p-${id}`,
  candidateNameEn: name,
  candidateNameTa: null,
  constituencyId: "ls-1",
  electionId: "ls-2024",
  party: { id: `party-${id}`, abbreviation: id.toUpperCase(), nameEn: null, nameTa: null },
  sex: null,
  age: null,
  category: null,
  symbol: null,
  generalVotes: null,
  postalVotes: null,
  totalVotes: votes,
  rank,
  isWinner: rank === 1,
  source,
});
const member: ParliamentMemberRow = {
  constituencyNumber: 1,
  nameEn: "Asha S",
  partyAbbreviation: "NEW",
  status: "Sitting",
  isElectionWinner: true,
  checkedAt: new Date("2026-12-24T00:00:00Z"),
  source,
};

const data: InMemoryData = {
  elections: [
    election("ae-2021", "assembly", 2021),
    election("ae-2023", "assembly", 2023),
    election("ls-2024", "lok_sabha", 2024),
  ],
  constituencies: [
    seat("old-1", "ae-2021", "Sample Seat"),
    seat("ac-1", "ae-2023", "Sample Seat"),
    seat("ls-1", "ls-2024", "Sample Town"),
  ],
  candidacies: [candidacy("aaa", "ASHA S", 700, 1), candidacy("bbb", "BALU", 300, 2)],
  members: [member],
  segments: new Map([
    [
      "ls-1",
      [
        {
          acNumber: 1,
          acNameEn: "Sample Seat (2024)",
          source,
          votes: [
            { candidacyId: "c-aaa", candidateNameEn: "ASHA S", evmVotes: 90 },
            { candidacyId: "c-bbb", candidateNameEn: "BALU", evmVotes: 120 },
          ],
        },
      ],
    ],
  ]),
};

const eciPhoto = (candidacyId: string, overrides: Partial<PhotoRecord> = {}): PhotoRecord => ({
  id: `photo-${candidacyId}`,
  candidacyId,
  source: "eci",
  sourcePageUrl: "https://example.test/profile",
  width: 300,
  height: 400,
  licenceCode: "none",
  licenceUrl: null,
  creditText: "Test credit",
  commercialOk: "unknown",
  reviewStatus: "auto",
  takedownStatus: "none",
  storageKey: `photos/${candidacyId}.jpg`,
  mediaType: "image/jpeg",
  ...overrides,
});

const client = (overrides: Partial<InMemoryData> = {}, eciPhotos = false) =>
  RpcTest.makeClient(ElectionRpcs).pipe(
    Effect.provide(
      ElectionRpcsLive.pipe(
        Layer.provide([
          inMemoryRepository({ ...data, ...overrides }),
          ConfigProvider.layer(
            ConfigProvider.fromEnvRecord(eciPhotos ? { PHOTOS_ECI_ENABLED: "true" } : {}),
          ),
        ]),
      ),
    ),
  );
const id = (value: string) => value as ConstituencyId;

describe("MP RPCs", () => {
  it.effect("keeps Lok Sabha out of the Assembly election list and default", () =>
    Effect.gen(function* () {
      const rpc = yield* client();
      const { elections } = yield* rpc.ListElections({});
      expect(elections.map((e) => e.id)).toEqual(["ae-2023", "ae-2021"]);
      expect((yield* rpc.ListConstituencies({})).election.id).toBe("ae-2023");
    }).pipe(Effect.scoped),
  );

  it.effect("shows the MP with the party they were elected for", () =>
    Effect.gen(function* () {
      const rpc = yield* client();
      const { seats, check } = yield* rpc.ListMps({});
      expect(seats.map((s) => s.mp)).toEqual([
        {
          status: "sitting",
          name: { en: "ASHA S", ta: null },
          party: "AAA",
          electedIn: 2024,
          candidateId: "p-aaa",
          photo: null,
        },
      ]);
      expect(check?.checkedAt).toBe("2026-12-24T00:00:00.000Z");
    }).pipe(Effect.scoped),
  );

  it.effect("shows a vacancy, a successor, and a list that was never checked", () =>
    Effect.gen(function* () {
      const mpWith = (members: ReadonlyArray<ParliamentMemberRow>) =>
        client({ members }).pipe(
          Effect.flatMap((rpc) => rpc.ListMps({})),
          Effect.map(({ seats }) => seats[0]?.mp),
        );
      expect(yield* mpWith([{ ...member, status: "Died" }])).toEqual({ status: "vacant" });
      expect(yield* mpWith([])).toEqual({ status: "not_checked" });
      expect(
        yield* mpWith([
          { ...member, status: "Died" },
          { ...member, nameEn: "Chitra", isElectionWinner: false },
        ]),
      ).toEqual({
        status: "sitting",
        name: { en: "Chitra", ta: null },
        party: "NEW",
        electedIn: null,
        candidateId: null,
        photo: null,
      });
    }).pipe(Effect.scoped),
  );

  it.effect("shows the winner's photo, under the photo policy, in every place an MP is named", () =>
    Effect.gen(function* () {
      const photoIds = (photos: ReadonlyArray<PhotoRecord>, eciPhotos: boolean) =>
        Effect.gen(function* () {
          const rpc = yield* client({ photos }, eciPhotos);
          const listed = (yield* rpc.ListMps({})).seats[0]?.mp;
          const own = (yield* rpc.GetLokSabhaSeat({ constituencyId: id("ls-1") })).mp;
          const yours = (yield* rpc.GetAssemblySeatMp({ constituencyId: id("ac-1") })).seat?.mp;
          return [listed, own, yours].map((mp) =>
            mp?.status === "sitting" ? (mp.photo?.id ?? null) : "nobody",
          );
        });
      const winner = eciPhoto("c-aaa");
      expect(yield* photoIds([winner, eciPhoto("c-bbb")], true)).toEqual([
        winner.id,
        winner.id,
        winner.id,
      ]);
      expect(yield* photoIds([winner], true)).toEqual([winner.id, winner.id, winner.id]);
      expect(yield* photoIds([winner], false)).toEqual([null, null, null]);
      expect(yield* photoIds([{ ...winner, takedownStatus: "hidden" }], true)).toEqual([
        null,
        null,
        null,
      ]);
    }).pipe(Effect.scoped),
  );

  it.effect("never gives the winner's photo to a successor or an empty seat", () =>
    Effect.gen(function* () {
      const died = { ...member, status: "Died" };
      const mpWith = (members: ReadonlyArray<ParliamentMemberRow>) =>
        client({ members, photos: [eciPhoto("c-aaa")] }, true).pipe(
          Effect.flatMap((rpc) =>
            Effect.all([rpc.ListMps({}), rpc.GetLokSabhaSeat({ constituencyId: id("ls-1") })]),
          ),
          Effect.map(([list, seat]) => [list.seats[0]?.mp, seat.mp]),
        );
      for (const mp of yield* mpWith([died, { ...member, isElectionWinner: false }])) {
        expect(mp).toMatchObject({ status: "sitting", candidateId: null, photo: null });
      }
      for (const mp of yield* mpWith([died])) expect(mp).toEqual({ status: "vacant" });
    }).pipe(Effect.scoped),
  );

  it.effect("shows who led in each Assembly constituency and links to today's seat", () =>
    Effect.gen(function* () {
      const rpc = yield* client();
      const { segments, result } = yield* rpc.GetLokSabhaSeat({ constituencyId: id("ls-1") });
      expect(result.candidates[0]?.name.en).toBe("ASHA S");
      expect(segments).toMatchObject([
        {
          number: 1,
          name: { en: "Sample Seat" },
          constituencyId: "ac-1",
          leader: { name: { en: "BALU" }, votes: 120 },
          runnerUp: { name: { en: "ASHA S" }, votes: 90 },
        },
      ]);
      const wrongHouse = yield* Effect.flip(rpc.GetLokSabhaSeat({ constituencyId: id("ac-1") }));
      expect(wrongHouse._tag).toBe("ConstituencyNotFound");
    }).pipe(Effect.scoped),
  );

  it.effect("does not join seats across the 2008 change of boundaries", () =>
    Effect.gen(function* () {
      const rpc = yield* client({
        elections: [election("ae-2023", "assembly", 2006), election("ls-2024", "lok_sabha", 2024)],
      });
      const { segments } = yield* rpc.GetLokSabhaSeat({ constituencyId: id("ls-1") });
      expect(segments).toMatchObject([
        { name: { en: "Sample Seat (2024)" }, constituencyId: null },
      ]);
      expect((yield* rpc.GetAssemblySeatMp({ constituencyId: id("ac-1") })).seat).toBeNull();
    }).pipe(Effect.scoped),
  );

  it.effect("names the MP only on seats of the current Assembly", () =>
    Effect.gen(function* () {
      const rpc = yield* client();
      const current = yield* rpc.GetAssemblySeatMp({ constituencyId: id("ac-1") });
      expect(current.seat?.constituency.id).toBe("ls-1");
      expect((yield* rpc.GetAssemblySeatMp({ constituencyId: id("old-1") })).seat).toBeNull();
      expect((yield* rpc.GetAssemblySeatMp({ constituencyId: id("ls-1") })).seat).toBeNull();
    }).pipe(Effect.scoped),
  );

  it.effect("shows an older election's seat without a member, and links the years", () =>
    Effect.gen(function* () {
      const older = (year: number) => election(`ls-${year}`, "lok_sabha", year);
      const won = (year: number, name: string) => ({
        ...candidacy(`w${year}`, name, 500, 1),
        constituencyId: `ls-1-${year}`,
        electionId: `ls-${year}`,
      });
      const rpc = yield* client({
        elections: [...data.elections, older(2019), older(2009), older(2004)],
        constituencies: [
          ...data.constituencies,
          ...[2019, 2009, 2004].map((year) => seat(`ls-1-${year}`, `ls-${year}`, "Sample Town")),
        ],
        candidacies: [...data.candidacies, won(2019, "CHITRA"), won(2009, "DEVI"), won(2004, "E")],
      });
      const { elections, currentElectionId, partySeatTotals } = yield* rpc.ListLokSabhaElections(
        {},
      );
      expect(elections.map((e) => e.year)).toEqual([2024, 2019, 2009, 2004]);
      expect(currentElectionId).toBe("ls-2024");
      expect(partySeatTotals.map((entry) => entry.party.abbreviation)).toEqual([
        "AAA",
        "W2009",
        "W2019",
      ]);

      const past = yield* rpc.GetLokSabhaSeat({ constituencyId: id("ls-1-2019") });
      expect(past).toMatchObject({ mp: null, check: null, result: { election: { year: 2019 } } });
      expect(past.otherElections.map((e) => [e.election.year, e.winner.name.en])).toEqual([
        [2024, "ASHA S"],
        [2009, "DEVI"],
      ]);

      expect(past.todaysSeatId).toBe("ls-1");

      const beforeTheMap = yield* rpc.GetLokSabhaSeat({ constituencyId: id("ls-1-2004") });
      expect(beforeTheMap).toMatchObject({ todaysSeatId: null, otherElections: [] });

      const today = yield* rpc.GetLokSabhaSeat({ constituencyId: id("ls-1") });
      expect(today.mp).toMatchObject({ status: "sitting" });
      expect(today.otherElections.map((e) => e.election.year)).toEqual([2019, 2009]);
    }).pipe(Effect.scoped),
  );

  it.effect("shows a bye-election on the seat it filled and in its term's list", () =>
    Effect.gen(function* () {
      const bye = {
        ...election("ls-be-2021", "lok_sabha", 2021),
        kind: "bye" as const,
        termElectionId: "ls-2019",
      };
      const won = (year: string, name: string, electionId: string) => ({
        ...candidacy(`w${year}`, name, 500, 1),
        constituencyId: `ls-1-${year}`,
        electionId,
      });
      const rpc = yield* client({
        elections: [...data.elections, election("ls-2019", "lok_sabha", 2019), bye],
        constituencies: [
          ...data.constituencies,
          seat("ls-1-2019", "ls-2019", "Sample Town"),
          seat("ls-1-2021", "ls-be-2021", "Sample Town"),
        ],
        candidacies: [
          ...data.candidacies,
          won("2019", "CHITRA", "ls-2019"),
          won("2021", "DEVI", "ls-be-2021"),
        ],
      });

      const list = yield* rpc.ListLokSabhaElections({});
      expect(list.elections.map((e) => e.year)).toEqual([2024, 2019]);
      expect(list.byeElections).toMatchObject([
        {
          termElectionId: "ls-2019",
          constituency: { number: 1 },
          winner: { name: { en: "DEVI" } },
        },
      ]);

      const general = yield* rpc.GetLokSabhaSeat({ constituencyId: id("ls-1-2019") });
      expect(general.result.laterByeElections).toMatchObject([
        { election: { year: 2021 }, constituencyId: "ls-1-2021", winner: { name: { en: "DEVI" } } },
      ]);

      const filled = yield* rpc.GetLokSabhaSeat({ constituencyId: id("ls-1-2021") });
      expect(filled).toMatchObject({
        mp: null,
        generalElectionId: "ls-2019",
        todaysSeatId: "ls-1",
      });
      expect(filled.result.laterByeElections).toEqual([]);
      expect(filled.otherElections.map((e) => e.election.year)).toEqual([2024, 2019]);
    }).pipe(Effect.scoped),
  );
});
