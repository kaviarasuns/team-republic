import { describe, expect, it } from "@effect/vitest";
import {
  type CandidateId,
  type ConstituencyId,
  type ElectionId,
  ElectionRpcs,
} from "@team-republic/contracts";
import { Effect, Layer } from "effect";
import { RpcTest } from "effect/rpc";
import type { AffidavitRow, CandidacyRow } from "../src/elections/repository.ts";
import { ElectionRpcsLive } from "../src/elections/rpc-handlers.ts";
import { type InMemoryData, inMemoryRepository } from "./support/in-memory-repository.ts";

const source = {
  sourceDocumentId: "00000000-0000-0000-0000-00000000000a",
  publisher: "Test Publisher",
  title: "Synthetic fixture",
  landingUrl: "https://example.test/fixture",
  sheet: "Sheet1",
  row: 2,
  page: null as number | null,
};

const candidacy = (
  overrides: Partial<CandidacyRow> & Pick<CandidacyRow, "candidacyId" | "candidateId">,
) =>
  ({
    candidateNameEn: "Candidate",
    candidateNameTa: null,
    constituencyId: "ac-1",
    electionId: "test-2001",
    party: null,
    sex: null,
    age: null,
    category: null,
    symbol: null,
    generalVotes: null,
    postalVotes: null,
    totalVotes: 0,
    rank: 1,
    isWinner: false,
    source,
    ...overrides,
  }) satisfies CandidacyRow;

const fixtures: InMemoryData = {
  elections: [
    {
      id: "test-1996",
      house: "assembly",
      kind: "general",
      year: 1996,
      termElectionId: null,
      nameEn: "Older test election",
      nameTa: null,
    },
    {
      id: "test-2001",
      house: "assembly",
      kind: "general",
      year: 2001,
      termElectionId: null,
      nameEn: "Test election",
      nameTa: null,
    },
  ],
  constituencies: [
    {
      id: "ac-2",
      electionId: "test-2001",
      number: 2,
      nameEn: "Test AC Two",
      nameTa: null,
      reservation: "SC",
      districtEn: null,
      districtTa: null,
      notaVotes: null,
      source,
    },
    {
      id: "ac-1",
      electionId: "test-2001",
      number: 1,
      nameEn: "Test AC One",
      nameTa: null,
      reservation: "GEN",
      districtEn: "Test District",
      districtTa: null,
      notaVotes: 100,
      source: { ...source, row: 4 },
    },
  ],
  candidacies: [
    candidacy({
      candidacyId: "c-b",
      candidateId: "cand-b",
      candidateNameEn: "Candidate B",
      totalVotes: 300,
      rank: 2,
    }),
    candidacy({
      candidacyId: "c-a",
      candidateId: "cand-a",
      candidateNameEn: "Candidate A",
      symbol: "Sun",
      totalVotes: 600,
      rank: 1,
      isWinner: true,
      party: { id: "p-1", abbreviation: "TP", nameEn: "Test Party", nameTa: null },
    }),
  ],
};

const run = <A, E>(
  f: (client: Effect.Success<ReturnType<typeof makeClient>>) => Effect.Effect<A, E>,
) =>
  Effect.gen(function* () {
    const client = yield* makeClient();
    return yield* f(client);
  }).pipe(Effect.provide(ElectionRpcsLive.pipe(Layer.provide(inMemoryRepository(fixtures)))));

const makeClient = () => RpcTest.makeClient(ElectionRpcs);

describe("ElectionRpcs", () => {
  it.effect("lists every stored election, newest year first", () =>
    Effect.gen(function* () {
      const list = yield* run((client) => client.ListElections({}));
      expect(list.elections.map((election) => [election.id, election.year])).toEqual([
        ["test-2001", 2001],
        ["test-1996", 1996],
      ]);
      expect(list.elections[0]?.name).toEqual({ en: "Test election", ta: null });
    }),
  );

  it.effect("lists no elections before anything is ingested", () =>
    Effect.gen(function* () {
      const client = yield* makeClient();
      const list = yield* client.ListElections({});
      expect(list.elections).toEqual([]);
    }).pipe(
      Effect.provide(
        ElectionRpcsLive.pipe(
          Layer.provide(inMemoryRepository({ elections: [], constituencies: [], candidacies: [] })),
        ),
      ),
    ),
  );

  it.effect("lists constituencies of the latest general election in number order", () =>
    Effect.gen(function* () {
      const list = yield* run((client) => client.ListConstituencies({}));
      expect(list.election.id).toBe("test-2001");
      expect(list.constituencies.map((c) => c.number)).toEqual([1, 2]);
      expect(list.constituencies[0]?.district).toEqual({ en: "Test District", ta: null });
      expect(list.constituencies[1]?.district).toBeNull();
    }),
  );

  it.effect("maps every constituency of the latest election with its winner and margin", () =>
    Effect.gen(function* () {
      const map = yield* run((client) => client.GetElectionMap({}));
      expect(map.election.id).toBe("test-2001");
      expect(map.constituencies.map((c) => c.constituency.number)).toEqual([1, 2]);
      const first = map.constituencies[0]!;
      expect(first.winner?.name.en).toBe("Candidate A");
      expect(first.winner?.party?.abbreviation).toBe("TP");
      expect(first.winner?.symbol).toBe("Sun");
      expect(first.winner?.voteShare).toBe(60);
      expect(first.totalVotes).toBe(1000);
      expect(first.margin).toBe(300);
      expect(first.marginShare).toBe(30);
      const second = map.constituencies[1]!;
      expect(second.winner).toBeNull();
      expect(second.margin).toBeNull();
      expect(second.marginShare).toBeNull();
      expect(map.partySeatTotals).toEqual([]);
    }),
  );

  it.effect("totals seats across general elections from 2011 on, leaving out independents", () => {
    const partyA = { id: "p-a", abbreviation: "PA", nameEn: "Party A", nameTa: null };
    const partyB = { id: "p-b", abbreviation: "PB", nameEn: "Party B", nameTa: null };
    const win = (id: string, electionId: string, party: CandidacyRow["party"]) =>
      candidacy({
        candidacyId: id,
        candidateId: `cand-${id}`,
        electionId,
        constituencyId: `ac-${id}`,
        party,
        isWinner: true,
      });
    const data: InMemoryData = {
      elections: [
        {
          id: "g-0",
          house: "assembly",
          kind: "general",
          year: 2006,
          termElectionId: null,
          nameEn: null,
          nameTa: null,
        },
        {
          id: "g-1",
          house: "assembly",
          kind: "general",
          year: 2011,
          termElectionId: null,
          nameEn: null,
          nameTa: null,
        },
        {
          id: "g-2",
          house: "assembly",
          kind: "general",
          year: 2016,
          termElectionId: null,
          nameEn: null,
          nameTa: null,
        },
        {
          id: "b-1",
          house: "assembly",
          kind: "bye",
          year: 2017,
          termElectionId: "g-2",
          nameEn: null,
          nameTa: null,
        },
      ],
      constituencies: [],
      candidacies: [
        win("1", "g-1", partyB),
        win("2", "g-2", partyB),
        win("3", "g-2", partyA),
        win("4", "g-1", partyA),
        win("5", "b-1", partyA),
        win("6", "g-2", null),
        win("7", "g-0", partyB),
      ],
    };
    return Effect.gen(function* () {
      const client = yield* makeClient();
      const map = yield* client.GetElectionMap({ electionId: "g-1" as ElectionId });
      expect(map.constituencies).toEqual([]);
      expect(map.partySeatTotals).toEqual([
        { party: { id: "p-a", abbreviation: "PA", name: { en: "Party A", ta: null } }, seats: 2 },
        { party: { id: "p-b", abbreviation: "PB", name: { en: "Party B", ta: null } }, seats: 2 },
      ]);
    }).pipe(Effect.provide(ElectionRpcsLive.pipe(Layer.provide(inMemoryRepository(data)))));
  });

  it.effect("fails GetElectionMap with ElectionNotFound for an unknown election", () =>
    Effect.gen(function* () {
      const error = yield* run((client) =>
        client.GetElectionMap({ electionId: "nope" as ElectionId }),
      ).pipe(Effect.flip);
      expect(error._tag).toBe("ElectionNotFound");
    }),
  );

  it.effect("fails with ElectionNotFound for an unknown election", () =>
    Effect.gen(function* () {
      const error = yield* run((client) =>
        client.ListConstituencies({ electionId: "nope" as ElectionId }),
      ).pipe(Effect.flip);
      expect(error._tag).toBe("ElectionNotFound");
    }),
  );

  it.effect("returns ranked results with NOTA-inclusive vote share and margin", () =>
    Effect.gen(function* () {
      const result = yield* run((client) =>
        client.GetConstituencyResult({ constituencyId: "ac-1" as ConstituencyId }),
      );
      expect(result.candidates.map((c) => c.name.en)).toEqual(["Candidate A", "Candidate B"]);
      expect(result.totalVotes).toBe(1000);
      expect(result.candidates.map((c) => c.voteShare)).toEqual([60, 30]);
      expect(result.margin).toBe(300);
      expect(result.candidates[0]?.party?.abbreviation).toBe("TP");
      expect(result.candidates[1]?.party).toBeNull();
      expect(result.source).toMatchObject({ url: source.landingUrl, row: 4 });
      expect(result.candidates[0]?.source).toMatchObject({
        url: source.landingUrl,
        sheet: "Sheet1",
        row: 2,
      });
    }),
  );

  it.effect("fails with ConstituencyNotFound for an unknown constituency", () =>
    Effect.gen(function* () {
      const error = yield* run((client) =>
        client.GetConstituencyResult({ constituencyId: "missing" as ConstituencyId }),
      ).pipe(Effect.flip);
      expect(error._tag).toBe("ConstituencyNotFound");
    }),
  );

  it.effect("returns a candidate profile with an explicit not_available affidavit", () =>
    Effect.gen(function* () {
      const profile = yield* run((client) =>
        client.GetCandidateProfile({ candidateId: "cand-a" as CandidateId }),
      );
      expect(profile.name.en).toBe("Candidate A");
      expect(profile.candidacies).toHaveLength(1);
      expect(profile.candidacies[0]?.voteShare).toBe(60);
      expect(profile.candidacies[0]?.affidavit).toEqual({ status: "not_available" });
    }),
  );

  describe("affidavit", () => {
    const pdfUrl = "https://example.test/affidavit.pdf";
    const affidavitRow = (overrides: Partial<AffidavitRow> = {}): AffidavitRow => ({
      document: {
        sourceDocumentId: "00000000-0000-0000-0000-00000000000b",
        publisher: "Test Publisher",
        title: "Synthetic affidavit",
        landingUrl: "https://example.test/profile",
        sheet: null,
        row: null,
        page: null,
      },
      pdfUrl,
      assetsRupees: 1_165_500,
      assetsPage: 3,
      liabilitiesRupees: 250_000,
      liabilitiesPage: 5,
      education: "B.A. (History)",
      educationPage: 6,
      criminalCasesStatus: "none_declared",
      criminalCasesPage: 2,
      criminalCases: [],
      details: null,
      reviewStatus: "unreviewed",
      ...overrides,
    });
    const profileWith = (row: AffidavitRow) =>
      Effect.gen(function* () {
        const client = yield* makeClient();
        const profile = yield* client.GetCandidateProfile({ candidateId: "cand-a" as CandidateId });
        return profile.candidacies[0]?.affidavit;
      }).pipe(
        Effect.provide(
          ElectionRpcsLive.pipe(
            Layer.provide(inMemoryRepository({ ...fixtures, affidavits: new Map([["c-a", row]]) })),
          ),
        ),
      );

    it.effect("puts the declared totals of each candidate on the seat's result", () =>
      Effect.gen(function* () {
        const client = yield* makeClient();
        const { candidates } = yield* client.GetConstituencyResult({
          constituencyId: "ac-1" as ConstituencyId,
        });
        expect(candidates.map((row) => row.candidateId)).toEqual(["cand-a", "cand-b"]);
        expect(candidates[0]?.declared).toMatchObject({
          assets: { rupees: 1_165_500, source: { url: `${pdfUrl}#page=3`, page: 3 } },
          liabilities: null,
          reviewed: false,
          document: { url: pdfUrl, page: null },
        });
        expect(candidates[0]?.declared).not.toHaveProperty("criminalCases");
        expect(candidates[1]?.declared).toBeNull();
      }).pipe(
        Effect.provide(
          ElectionRpcsLive.pipe(
            Layer.provide(
              inMemoryRepository({
                ...fixtures,
                affidavits: new Map([
                  ["c-a", affidavitRow({ liabilitiesRupees: null, liabilitiesPage: null })],
                  ["c-elsewhere", affidavitRow()],
                ]),
              }),
            ),
          ),
        ),
      ),
    );

    it.effect("links every figure to its page of the affidavit PDF", () =>
      Effect.gen(function* () {
        const affidavit = yield* profileWith(affidavitRow());
        if (affidavit?.status !== "available") throw new Error("expected an affidavit");
        expect(affidavit.assets).toMatchObject({
          rupees: 1_165_500,
          source: { url: `${pdfUrl}#page=3`, page: 3 },
        });
        expect(affidavit.liabilities?.source).toMatchObject({ url: `${pdfUrl}#page=5`, page: 5 });
        expect(affidavit.education).toMatchObject({
          declared: "B.A. (History)",
          source: { url: `${pdfUrl}#page=6`, page: 6 },
        });
        expect(affidavit.criminalCases).toMatchObject({
          status: "none_declared",
          source: { url: `${pdfUrl}#page=2`, page: 2 },
        });
        expect(affidavit.document).toMatchObject({ url: pdfUrl, page: null });
        expect(affidavit.reviewed).toBe(false);
      }),
    );

    it.effect("lists declared cases as written, each with its page", () =>
      Effect.gen(function* () {
        const affidavit = yield* profileWith(
          affidavitRow({
            criminalCasesStatus: "declared",
            criminalCasesPage: null,
            criminalCases: [
              { description: "Crime No. 1/2020, Test Police Station", status: "pending", page: 7 },
              { description: "C.C. No. 2/2019, Test Court", status: "convicted", page: 8 },
            ],
            reviewStatus: "verified",
          }),
        );
        if (affidavit?.status !== "available") throw new Error("expected an affidavit");
        expect(affidavit.criminalCases).toMatchObject({
          status: "declared",
          cases: [
            {
              description: "Crime No. 1/2020, Test Police Station",
              status: "pending",
              source: { url: `${pdfUrl}#page=7`, page: 7 },
            },
            { description: "C.C. No. 2/2019, Test Court", status: "convicted" },
          ],
        });
        expect(affidavit.reviewed).toBe(true);
      }),
    );

    it.effect("never shows unread figures or cases as zero or none", () =>
      Effect.gen(function* () {
        const unread = yield* profileWith(
          affidavitRow({
            assetsRupees: null,
            assetsPage: null,
            liabilitiesRupees: null,
            liabilitiesPage: null,
            education: null,
            educationPage: null,
            criminalCasesStatus: "unread",
            criminalCasesPage: null,
          }),
        );
        expect(unread).toMatchObject({
          status: "available",
          assets: null,
          liabilities: null,
          education: null,
          criminalCases: { status: "not_read" },
        });
        const declaredWithoutCases = yield* profileWith(
          affidavitRow({ criminalCasesStatus: "declared", criminalCasesPage: null }),
        );
        expect(declaredWithoutCases).toMatchObject({ criminalCases: { status: "not_read" } });
        const noneWithoutPage = yield* profileWith(affidavitRow({ criminalCasesPage: null }));
        expect(noneWithoutPage).toMatchObject({ criminalCases: { status: "not_read" } });
      }),
    );
  });

  it.effect("fails with CandidateNotFound for an unknown candidate", () =>
    Effect.gen(function* () {
      const error = yield* run((client) =>
        client.GetCandidateProfile({ candidateId: "missing" as CandidateId }),
      ).pipe(Effect.flip);
      expect(error._tag).toBe("CandidateNotFound");
    }),
  );

  describe("bye-elections", () => {
    const seat = (id: string, electionId: string, number: number) => ({
      id,
      electionId,
      number,
      nameEn: `Seat ${number}`,
      nameTa: null,
      reservation: "GEN" as const,
      districtEn: null,
      districtTa: null,
      notaVotes: 0,
      source,
    });
    const winner = (constituencyId: string, electionId: string, name: string) =>
      candidacy({
        candidacyId: `win-${constituencyId}`,
        candidateId: `cand-${constituencyId}`,
        candidateNameEn: name,
        constituencyId,
        electionId,
        totalVotes: 10,
        isWinner: true,
        party: { id: "p-n", abbreviation: null, nameEn: "Name Only Party", nameTa: null },
      });
    const general = (id: string, year: number) => ({
      id,
      house: "assembly" as const,
      kind: "general" as const,
      year,
      termElectionId: null,
      nameEn: null,
      nameTa: null,
    });
    const bye = (id: string, year: number, termElectionId: string) => ({
      id,
      house: "assembly" as const,
      kind: "bye" as const,
      year,
      termElectionId,
      nameEn: null,
      nameTa: null,
    });
    const data: InMemoryData = {
      elections: [
        general("g-2006", 2006),
        general("g-2016", 2016),
        general("g-2021", 2021),
        bye("tn-be-2023-02-ac005", 2023, "g-2021"),
        bye("tn-be-2025-02-ac005", 2025, "g-2021"),
        bye("tn-be-2024-07-ac006", 2024, "g-2021"),
        bye("tn-be-2019-04-ac005", 2019, "g-2016"),
        bye("tn-be-2026-10-ac005", 2026, "g-2021"),
      ],
      constituencies: [
        seat("g06-5", "g-2006", 5),
        seat("g21-5", "g-2021", 5),
        seat("b23-5", "tn-be-2023-02-ac005", 5),
        seat("b25-5", "tn-be-2025-02-ac005", 5),
        seat("b24-6", "tn-be-2024-07-ac006", 6),
        seat("b19-5", "tn-be-2019-04-ac005", 5),
        seat("g16-6", "g-2016", 6),
        seat("b26-5", "tn-be-2026-10-ac005", 5),
      ],
      candidacies: [
        winner("g21-5", "g-2021", "General Winner"),
        winner("b23-5", "tn-be-2023-02-ac005", "First Bye Winner"),
        winner("b25-5", "tn-be-2025-02-ac005", "Second Bye Winner"),
        winner("b24-6", "tn-be-2024-07-ac006", "Other Seat Winner"),
        winner("b19-5", "tn-be-2019-04-ac005", "Earlier Term Winner"),
      ],
      vacancies: [
        {
          termElectionId: "g-2021",
          constituencyNumber: 6,
          memberEn: "Other Seat Winner",
          reason: "resigned",
          checkedAt: new Date("2026-12-24T00:00:00Z"),
          source,
        },
      ],
    };
    const runWith = <A, E>(
      f: (client: Effect.Success<ReturnType<typeof makeClient>>) => Effect.Effect<A, E>,
    ) =>
      Effect.gen(function* () {
        const client = yield* makeClient();
        return yield* f(client);
      }).pipe(Effect.provide(ElectionRpcsLive.pipe(Layer.provide(inMemoryRepository(data)))));

    it.effect("lists later bye-elections for the same AC in the same term, oldest first", () =>
      Effect.gen(function* () {
        const result = yield* runWith((client) =>
          client.GetConstituencyResult({ constituencyId: "g21-5" as ConstituencyId }),
        );
        expect(
          result.laterByeElections.map((entry) => [
            entry.election.id,
            entry.constituencyId,
            entry.winner?.name.en ?? null,
          ]),
        ).toEqual([
          ["tn-be-2023-02-ac005", "b23-5", "First Bye Winner"],
          ["tn-be-2025-02-ac005", "b25-5", "Second Bye Winner"],
          ["tn-be-2026-10-ac005", "b26-5", null],
        ]);
        expect(result.laterByeElections[0]?.winner?.party).toEqual({
          id: "p-n",
          abbreviation: null,
          name: { en: "Name Only Party", ta: null },
        });
      }),
    );

    it.effect("lists a seat's elections on today's boundaries, newest first", () =>
      runWith((client) =>
        Effect.gen(function* () {
          const history = yield* client.GetAssemblySeatHistory({
            constituencyId: "g21-5" as ConstituencyId,
          });
          expect(
            history.elections.map(({ election, result }) => [
              election.id,
              result === null ? "no result" : (result.winner?.name.en ?? null),
            ]),
          ).toEqual([
            ["tn-be-2026-10-ac005", null],
            ["tn-be-2025-02-ac005", "Second Bye Winner"],
            ["tn-be-2023-02-ac005", "First Bye Winner"],
            ["g-2021", "General Winner"],
            ["tn-be-2019-04-ac005", "Earlier Term Winner"],
            ["g-2016", "no result"],
          ]);
          const older = yield* client.GetAssemblySeatHistory({
            constituencyId: "g06-5" as ConstituencyId,
          });
          expect(older.elections).toEqual([]);
        }),
      ),
    );

    it.effect("finds candidates by name, and asks nothing for initials alone", () =>
      runWith((client) =>
        Effect.gen(function* () {
          const found = yield* client.SearchCandidates({ query: " BYE, second " });
          expect(found.total).toBe(1);
          expect(found.candidates[0]).toMatchObject({
            candidateId: "cand-b25-5",
            name: { en: "Second Bye Winner", ta: null },
            isWinner: true,
            election: { id: "tn-be-2025-02-ac005" },
            constituency: { id: "b25-5" },
          });
          expect(yield* client.SearchCandidates({ query: "w." })).toEqual({
            total: 0,
            candidates: [],
          });
        }),
      ),
    );

    it.effect("marks a vacant seat in its own term only", () =>
      Effect.gen(function* () {
        const vacancyOf = (constituencyId: string) =>
          runWith((client) =>
            client.GetConstituencyResult({ constituencyId: constituencyId as ConstituencyId }),
          ).pipe(Effect.map(({ vacancy }) => vacancy));
        expect(yield* vacancyOf("b24-6")).toMatchObject({
          member: "Other Seat Winner",
          reason: "resigned",
          check: { checkedAt: "2026-12-24T00:00:00.000Z" },
        });
        expect(yield* vacancyOf("b25-5")).toBeNull();
        expect(yield* vacancyOf("g16-6")).toBeNull();
        const seatsOf = (electionId: string) =>
          runWith((client) => client.GetElectionMap({ electionId: electionId as ElectionId })).pipe(
            Effect.map((map) => map.constituencies.map((seat) => seat.isVacant)),
          );
        expect(yield* seatsOf("tn-be-2024-07-ac006")).toEqual([true]);
        expect(yield* seatsOf("g-2016")).toEqual([false]);
      }),
    );

    it.effect("lists only the bye-elections after this one when viewing a bye-election", () =>
      Effect.gen(function* () {
        const result = yield* runWith((client) =>
          client.GetConstituencyResult({ constituencyId: "b23-5" as ConstituencyId }),
        );
        expect(result.election.kind).toBe("bye");
        expect(result.laterByeElections.map((entry) => entry.election.id)).toEqual([
          "tn-be-2025-02-ac005",
          "tn-be-2026-10-ac005",
        ]);
      }),
    );

    it.effect("defaults lists and the map to the latest general election", () =>
      Effect.gen(function* () {
        const [map, list] = yield* runWith((client) =>
          Effect.all([client.GetElectionMap({}), client.ListConstituencies({})]),
        );
        expect(map.election.id).toBe("g-2021");
        expect(list.election.id).toBe("g-2021");
        expect(map.partySeatTotals.map((entry) => entry.seats)).toEqual([1]);
      }),
    );
  });
});
