import { describe, expect, it } from "@effect/vitest";
import {
  type CandidateId,
  type ConstituencyId,
  ElectionRpcs,
  type PhotoId,
} from "@team-republic/contracts";
import { ConfigProvider, Effect, Layer } from "effect";
import { RpcTest } from "effect/rpc";
import type { CandidacyRow } from "../../src/elections/repository.ts";
import { ElectionRpcsLive } from "../../src/elections/rpc-handlers.ts";
import type { PhotoReportInput } from "../../src/photos/repository.ts";
import type { PhotoRecord } from "../../src/photos/selection.ts";
import { type InMemoryData, inMemoryRepository } from "../support/in-memory-repository.ts";

// Synthetic fixtures: names, figures and URLs are made up for tests and never shipped.
const source = {
  sourceDocumentId: "00000000-0000-0000-0000-00000000000a",
  publisher: "Test Publisher",
  title: "Synthetic fixture",
  landingUrl: "https://example.test/fixture",
  sheet: "Sheet1",
  row: 2,
  page: null as number | null,
};

const candidacy = (id: string, rank: number): CandidacyRow => ({
  candidacyId: `c-${id}`,
  candidateId: `cand-${id}`,
  candidateNameEn: `Candidate ${id.toUpperCase()}`,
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
  totalVotes: 1000 - rank * 100,
  rank,
  isWinner: rank === 1,
  source,
});

const photo = (
  id: string,
  candidacyId: string,
  overrides: Partial<PhotoRecord> = {},
): PhotoRecord => ({
  id,
  candidacyId,
  source: "commons",
  sourcePageUrl: `https://example.test/file/${id}`,
  width: 300,
  height: 400,
  licenceCode: "CC-BY-SA-4.0",
  licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
  creditText: `Photo: Test author, CC BY-SA 4.0`,
  commercialOk: "yes",
  reviewStatus: "auto",
  takedownStatus: "none",
  storageKey: `photos/${id}.jpg`,
  mediaType: "image/jpeg",
  ...overrides,
});

const base = (photos: ReadonlyArray<PhotoRecord>, reports?: PhotoReportInput[]): InMemoryData => ({
  elections: [
    {
      id: "test-2001",
      kind: "general",
      year: 2001,
      termElectionId: null,
      nameEn: "Test election",
      nameTa: null,
    },
  ],
  constituencies: [
    {
      id: "ac-1",
      electionId: "test-2001",
      number: 1,
      nameEn: "Test AC One",
      nameTa: null,
      reservation: "GEN",
      districtEn: null,
      districtTa: null,
      notaVotes: 0,
      source,
    },
  ],
  candidacies: [candidacy("a", 1), candidacy("b", 2)],
  photos,
  eciEntries: [
    {
      candidacyId: "c-a",
      profileUrl: "https://affidavit.example.test/profile/a",
      checkedAt: new Date(0),
    },
  ],
  ...(reports === undefined ? {} : { reports }),
});

const withEci = (enabled: boolean) =>
  ConfigProvider.layer(ConfigProvider.fromEnvRecord(enabled ? { PHOTOS_ECI_ENABLED: "true" } : {}));

const makeClient = () => RpcTest.makeClient(ElectionRpcs);

const run = <A, E>(
  data: InMemoryData,
  eciEnabled: boolean,
  f: (client: Effect.Success<ReturnType<typeof makeClient>>) => Effect.Effect<A, E>,
) =>
  Effect.gen(function* () {
    const client = yield* makeClient();
    return yield* f(client);
  }).pipe(
    Effect.provide(
      ElectionRpcsLive.pipe(Layer.provide([inMemoryRepository(data), withEci(eciEnabled)])),
    ),
  );

const result = (data: InMemoryData, eciEnabled = false) =>
  run(data, eciEnabled, (client) =>
    client.GetConstituencyResult({ constituencyId: "ac-1" as ConstituencyId }),
  );

describe("candidate photos over RPC", () => {
  it.effect("shows every candidate's photo when all of them have one", () =>
    Effect.gen(function* () {
      const data = base([photo("p-a", "c-a"), photo("p-b", "c-b")]);
      const res = yield* result(data);
      expect(res.candidates.map((row) => row.photo?.id)).toEqual(["p-a", "p-b"]);
      expect(res.candidates[0]?.photo).toMatchObject({
        path: "/api/photos/p-a",
        source: "commons",
        credit: "Photo: Test author, CC BY-SA 4.0",
        licence: { code: "CC-BY-SA-4.0" },
      });
    }),
  );

  it.effect("shows no photos in a list when one candidate has none", () =>
    Effect.gen(function* () {
      const res = yield* result(base([photo("p-a", "c-a")]));
      expect(res.candidates.map((row) => row.photo)).toEqual([null, null]);
    }),
  );

  it.effect("still shows a candidate's own photo on the profile when the list shows none", () =>
    Effect.gen(function* () {
      const profile = yield* run(base([photo("p-a", "c-a")]), false, (client) =>
        client.GetCandidateProfile({ candidateId: "cand-a" as CandidateId }),
      );
      expect(profile.candidacies[0]?.photo?.id).toBe("p-a");
      expect(profile.candidacies[0]?.eciProfileUrl).toBe(
        "https://affidavit.example.test/profile/a",
      );
    }),
  );

  it.effect("keeps ECI photos out while the ECI switch is off, and shows them when it is on", () =>
    Effect.gen(function* () {
      const eci = { source: "eci", commercialOk: "unknown", licenceCode: "none" } as const;
      const data = base([photo("e-a", "c-a", eci), photo("e-b", "c-b", eci)]);
      const off = yield* result(data, false);
      expect(off.candidates.map((row) => row.photo)).toEqual([null, null]);
      const on = yield* result(data, true);
      expect(on.candidates.map((row) => row.photo?.id)).toEqual(["e-a", "e-b"]);
    }),
  );

  it.effect("prefers a candidate's own grant over a Commons or ECI photo", () =>
    Effect.gen(function* () {
      const data = base([
        photo("e-a", "c-a", { source: "eci", commercialOk: "unknown" }),
        photo("w-a", "c-a"),
        photo("g-a", "c-a", { source: "candidate_grant", licenceCode: "permission-letter" }),
        photo("w-b", "c-b"),
      ]);
      const res = yield* result(data, true);
      expect(res.candidates.map((row) => row.photo?.id)).toEqual(["g-a", "w-b"]);
    }),
  );

  it.effect(
    "never shows a photo without a commercial-use licence, a rejected one, or a hidden one",
    () =>
      Effect.gen(function* () {
        for (const blocked of [
          { commercialOk: "unknown" },
          { commercialOk: "no" },
          { reviewStatus: "rejected" },
          { takedownStatus: "hidden" },
        ] as const) {
          const res = yield* result(base([photo("p-a", "c-a", blocked), photo("p-b", "c-b")]));
          expect(res.candidates.map((row) => row.photo)).toEqual([null, null]);
        }
      }),
  );

  it.effect("hides a reported photo at once and logs the report", () =>
    Effect.gen(function* () {
      const reports: PhotoReportInput[] = [];
      const data = base([photo("p-a", "c-a"), photo("p-b", "c-b")], reports);
      const outcome = yield* run(data, false, (client) =>
        Effect.gen(function* () {
          const reported = yield* client.ReportPhoto({
            photoId: "p-a" as PhotoId,
            reporterRole: "candidate",
            reason: "wrong_person",
            details: "  This is not me.  ",
            contact: "   ",
          });
          const after = yield* client.GetConstituencyResult({
            constituencyId: "ac-1" as ConstituencyId,
          });
          return { reported, after };
        }),
      );
      expect(outcome.reported).toEqual({ status: "hidden" });
      expect(outcome.after.candidates.map((row) => row.photo)).toEqual([null, null]);
      expect(reports).toEqual([
        {
          photoId: "p-a",
          reporterRole: "candidate",
          reason: "wrong_person",
          details: "This is not me.",
          contact: null,
        },
      ]);
    }),
  );

  it.effect("reports PhotoNotFound for an unknown photo", () =>
    Effect.gen(function* () {
      const error = yield* run(base([]), false, (client) =>
        client
          .ReportPhoto({
            photoId: "missing" as PhotoId,
            reporterRole: "other",
            reason: "other",
            details: "",
          })
          .pipe(Effect.flip),
      );
      expect(error._tag).toBe("PhotoNotFound");
    }),
  );

  it.effect("credits shown photos one by one and counts ECI photos together", () =>
    Effect.gen(function* () {
      const data = base([
        photo("w-a", "c-a"),
        photo("e-b", "c-b", { source: "eci", commercialOk: "unknown" }),
        photo("h-b", "c-b", { takedownStatus: "hidden" }),
      ]);
      const off = yield* run(data, false, (client) => client.ListPhotoCredits({}));
      expect(off.credits.map((credit) => credit.photoId)).toEqual(["w-a"]);
      expect(off.eciPhotoCount).toBe(0);
      const on = yield* run(data, true, (client) => client.ListPhotoCredits({}));
      expect(on.credits.map((credit) => credit.photoId)).toEqual(["w-a"]);
      expect(on.eciPhotoCount).toBe(1);
    }),
  );
});
