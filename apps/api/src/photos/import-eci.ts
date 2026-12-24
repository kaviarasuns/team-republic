import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { NodeRuntime } from "@effect/platform-node";
import { and, eq, inArray } from "drizzle-orm";
import { Effect, Layer } from "effect";
import { parseCli, parseElectionArgs } from "../cli.ts";
import { Database, DatabaseLive } from "../db/database.ts";
import * as t from "../db/schema.ts";
import { STATE_CODE } from "../ingest/elections.ts";
import { LOK_SABHA_ELECTION } from "../lok-sabha/election.ts";
import { ObjectStorageLive } from "../storage/object-storage.ts";
import {
  type EciListingEntry,
  listingPageUrl,
  parseListingPage,
  parseProfileAge,
} from "./eci-affidavit-listing.ts";
import { cachedFetch, photoCacheRoot } from "./fetch.ts";
import { matchConstituency, matchNamesakesByAge, namesakeListings, squash } from "./match.ts";
import { PhotoImportError, storePhoto } from "./store-photo.ts";

export const ECI_AFFIDAVIT_ELECTIONS: ReadonlyArray<{
  readonly electionId: string;
  readonly eciElection: string;
}> = [
  { electionId: "tn-ae-2021", eciElection: "10-AC-GENERAL-3-16" },
  { electionId: "tn-be-2023-02-ac098", eciElection: "19-AC-BYE-4-35" },
  { electionId: "tn-ls-2024", eciElection: "24-PC-GENERAL-1-46" },
  { electionId: "tn-be-2024-04-ac233", eciElection: "24-AC-BYE-4-48" },
  { electionId: "tn-be-2024-07-ac075", eciElection: "25-AC-BYE-4-49" },
  { electionId: "tn-be-2025-02-ac098", eciElection: "28-AC-BYE-4-55" },
  { electionId: "tn-ae-2026", eciElection: "32-AC-GENERAL-3-60" },
  { electionId: "tn-be-2026-10-ac035", eciElection: "34-AC-BYE-4-63" },
  { electionId: "tn-be-2026-10-ac101", eciElection: "34-AC-BYE-4-63" },
];

export const ECI_PHOTO_CREDIT =
  "Photo submitted by the candidate to the Election Commission of India (affidavit.eci.gov.in).";

const PAGE_DELAY = "250 millis";
const PHOTO_CONCURRENCY = 3;

const listingKey = (entry: EciListingEntry) =>
  [
    squash(entry.constituency),
    squash(entry.name),
    squash(entry.party ?? "IND"),
    entry.photoUrl ?? "",
  ].join("|");

const crawlListing = (eciElection: string, refresh: boolean) =>
  Effect.gen(function* () {
    const fetchPage = (page: number) =>
      cachedFetch(`eci-listing/${eciElection}`, listingPageUrl(eciElection, STATE_CODE, page), {
        extension: ".html",
        refresh,
        accept: "text/html",
      }).pipe(
        Effect.map(({ bytes, fromCache }) => ({
          html: new TextDecoder().decode(bytes),
          fromCache,
        })),
      );

    const first = yield* fetchPage(1);
    const firstPage = parseListingPage(first.html);
    const entries = new Map<string, EciListingEntry>();
    const skipped: string[] = [...firstPage.skipped];
    for (const entry of firstPage.entries) entries.set(listingKey(entry), entry);
    yield* Effect.logInfo("ECI listing", {
      eciElection,
      pages: firstPage.lastPage,
      contesting: firstPage.contestingCount,
    });

    for (let page = 2; page <= firstPage.lastPage; page += 1) {
      const fetched = yield* fetchPage(page);
      const parsed = parseListingPage(fetched.html);
      skipped.push(...parsed.skipped);
      for (const entry of parsed.entries) entries.set(listingKey(entry), entry);
      if (page % 50 === 0)
        yield* Effect.logInfo("ECI listing progress", { page, entries: entries.size });
      if (!fetched.fromCache) yield* Effect.sleep(PAGE_DELAY);
    }
    return { entries: [...entries.values()], skipped, contestingCount: firstPage.contestingCount };
  });

const fetchProfileAge = (eciElection: string, profileUrl: string, refresh: boolean) =>
  Effect.gen(function* () {
    const { bytes, fromCache } = yield* cachedFetch(`eci-profiles/${eciElection}`, profileUrl, {
      extension: ".html",
      refresh,
      accept: "text/html",
    });
    if (!fromCache) yield* Effect.sleep(PAGE_DELAY);
    return parseProfileAge(new TextDecoder().decode(bytes));
  }).pipe(
    Effect.catchTag("PhotoImportError", (error) =>
      Effect.logWarning(error.message).pipe(Effect.as(null)),
    ),
  );

const loadCandidacies = (electionId: string) =>
  Effect.gen(function* () {
    const db = yield* Database;
    return yield* db
      .select({
        candidacyId: t.candidacy.id,
        name: t.candidate.nameEn,
        party: t.party.nameEn,
        age: t.candidacy.age,
        constituencyNumber: t.constituency.number,
        constituency: t.constituency.nameEn,
      })
      .from(t.candidacy)
      .innerJoin(t.candidate, eq(t.candidate.id, t.candidacy.candidateId))
      .innerJoin(t.constituency, eq(t.constituency.id, t.candidacy.constituencyId))
      .leftJoin(t.party, eq(t.party.id, t.candidacy.partyId))
      .where(and(eq(t.candidacy.electionId, electionId), eq(t.candidacy.status, "result")));
  });

export const importEciElection = (
  target: (typeof ECI_AFFIDAVIT_ELECTIONS)[number],
  { refresh, linksOnly }: { readonly refresh: boolean; readonly linksOnly: boolean },
) =>
  Effect.gen(function* () {
    const db = yield* Database;
    const candidacies = yield* loadCandidacies(target.electionId);
    if (candidacies.length === 0) {
      return yield* new PhotoImportError({
        message: `${target.electionId} has no stored results; run ${target.electionId === LOK_SABHA_ELECTION.id ? "pnpm --filter @team-republic/api ingest:lok-sabha" : "pnpm db:seed"} first`,
      });
    }
    const listing = yield* crawlListing(target.eciElection, refresh);

    const listingsByConstituency = new Map<string, EciListingEntry[]>();
    for (const entry of listing.entries) {
      const key = squash(entry.constituency);
      listingsByConstituency.set(key, [...(listingsByConstituency.get(key) ?? []), entry]);
    }
    const candidaciesByConstituency = new Map<string, typeof candidacies>();
    for (const row of candidacies) {
      const key = squash(row.constituency ?? "");
      candidaciesByConstituency.set(key, [...(candidaciesByConstituency.get(key) ?? []), row]);
    }

    const matches: Array<{ candidacyId: string; entry: EciListingEntry; rule: string }> = [];
    const report: {
      constituenciesWithoutListing: string[];
      listingConstituenciesUnknown: string[];
      unmatchedCandidates: Array<{
        constituency: string;
        name: string | null;
        party: string | null;
      }>;
      unmatchedListings: Array<{ constituency: string; name: string; party: string | null }>;
    } = {
      constituenciesWithoutListing: [],
      listingConstituenciesUnknown: [],
      unmatchedCandidates: [],
      unmatchedListings: [],
    };

    for (const [key, rows] of candidaciesByConstituency) {
      const listed = listingsByConstituency.get(key);
      if (listed === undefined) {
        report.constituenciesWithoutListing.push(rows[0]?.constituency ?? key);
        continue;
      }
      const byName = matchConstituency(
        rows.map((row) => ({ id: row.candidacyId, name: row.name ?? "", party: row.party })),
        listed.map((entry) => ({ name: entry.name, party: entry.party, value: entry })),
      );
      const ages = new Map<string, number | null>();
      for (const { value } of namesakeListings(byName)) {
        ages.set(
          value.profileUrl,
          yield* fetchProfileAge(target.eciElection, value.profileUrl, refresh),
        );
      }
      const ageOf = new Map(rows.map((row) => [row.candidacyId, row.age]));
      const result = matchNamesakesByAge(
        byName,
        (candidate) => ageOf.get(candidate.id) ?? null,
        (listing) => ages.get(listing.value.profileUrl) ?? null,
      );
      for (const match of result.matched) {
        matches.push({
          candidacyId: match.candidateId,
          entry: match.listing.value,
          rule: match.rule,
        });
      }
      for (const candidate of result.unmatchedCandidates) {
        report.unmatchedCandidates.push({
          constituency: rows[0]?.constituency ?? key,
          name: candidate.name,
          party: candidate.party,
        });
      }
      for (const left of result.unmatchedListings) {
        report.unmatchedListings.push({
          constituency: left.value.constituency,
          name: left.name,
          party: left.party,
        });
      }
    }
    for (const [key, listed] of listingsByConstituency) {
      if (!candidaciesByConstituency.has(key)) {
        report.listingConstituenciesUnknown.push(listed[0]?.constituency ?? key);
      }
    }

    const withPhoto = matches.filter((match) => match.entry.photoUrl !== null);
    if (!linksOnly && matches.length > 0 && withPhoto.length === 0) {
      return yield* new PhotoImportError({
        message: `${target.electionId}: ${matches.length} candidates matched, but no photo link was recognised; the portal may have moved its photos`,
      });
    }

    const checkedAt = new Date();
    const candidacyIds = candidacies.map((row) => row.candidacyId);
    yield* db.transaction((tx) =>
      Effect.gen(function* () {
        yield* tx
          .delete(t.eciAffidavitEntry)
          .where(inArray(t.eciAffidavitEntry.candidacyId, candidacyIds));
        for (let i = 0; i < matches.length; i += 500) {
          yield* tx.insert(t.eciAffidavitEntry).values(
            matches.slice(i, i + 500).map(({ candidacyId, entry }) => ({
              candidacyId,
              profileUrl: entry.profileUrl,
              photoUrl: entry.photoUrl,
              listedName: entry.name,
              listedParty: entry.party ?? "Independent",
              listedConstituency: entry.constituency,
              checkedAt,
            })),
          );
        }
      }),
    );

    const storedIds = new Set<string>();
    let hidden = 0;
    const photoFailures: string[] = [];
    yield* Effect.forEach(
      linksOnly ? [] : withPhoto,
      ({ candidacyId, entry }, index) =>
        Effect.gen(function* () {
          const { bytes } = yield* cachedFetch("eci-photos", entry.photoUrl!, {
            extension: ".jpg",
            refresh,
            accept: "image/jpeg,image/*",
          });
          const result = yield* storePhoto({
            candidacyId,
            source: "eci",
            sourcePageUrl: entry.profileUrl,
            fileUrl: entry.photoUrl!,
            bytes,
            licenceCode: "none",
            licenceUrl: null,
            authorText: null,
            creditText: ECI_PHOTO_CREDIT,
            attributionRequired: true,
            shareAlike: false,
            modified: false,
            commercialOk: "unknown",
            reviewStatus: "auto",
            permissionDocRef: null,
          });
          storedIds.add(candidacyId);
          if (result.hidden) hidden += 1;
          if ((index + 1) % 500 === 0) {
            yield* Effect.logInfo("ECI photos stored", { stored: storedIds.size });
          }
        }).pipe(
          Effect.catchTag("PhotoImportError", (error) =>
            Effect.sync(() =>
              photoFailures.push(`${entry.constituency} / ${entry.name}: ${error.message}`),
            ),
          ),
        ),
      { concurrency: PHOTO_CONCURRENCY },
    );

    const fullConstituencies = [...candidaciesByConstituency.values()].filter((rows) =>
      rows.every((row) => storedIds.has(row.candidacyId)),
    ).length;

    const summary = {
      electionId: target.electionId,
      candidacies: candidacies.length,
      portalContesting: listing.contestingCount,
      listedEntries: listing.entries.length,
      matched: matches.length,
      matchedByRule: Object.fromEntries(
        ["name", "name+party", "party", "similar", "name+age"].map((rule) => [
          rule,
          matches.filter((match) => match.rule === rule).length,
        ]),
      ),
      matchedWithoutPhoto: matches.length - withPhoto.length,
      photosStored: storedIds.size,
      photosHiddenByReports: hidden,
      photoFailures: photoFailures.length,
      constituencies: candidaciesByConstituency.size,
      constituenciesWithEveryPhoto: fullConstituencies,
      unmatchedCandidates: report.unmatchedCandidates.length,
      skippedRows: listing.skipped.length,
    };
    const reportFile = path.join(photoCacheRoot, `eci-report-${target.electionId}.json`);
    yield* Effect.tryPromise({
      try: async () => {
        await mkdir(photoCacheRoot, { recursive: true });
        await writeFile(
          reportFile,
          `${JSON.stringify({ summary, ...report, photoFailures, skippedRows: listing.skipped }, null, 2)}\n`,
        );
      },
      catch: (cause) =>
        new PhotoImportError({ message: `could not write ${reportFile}: ${String(cause)}` }),
    });
    yield* Effect.logInfo("ECI photo import finished", { ...summary, reportFile });
    return summary;
  });

export const USAGE = `Usage: pnpm --filter @team-republic/api photos:eci [election-id ...] [options]

Imports candidate photos and "View on ECI" profile links from the ECI affidavit
portal. The photos carry no licence and are shown only while
PHOTOS_ECI_ENABLED is on (docs/adr/0006-candidate-photos.md).

Options:
  --links-only  store the profile links and download no photos
  --refresh     fetch the listing pages and photos again
  -h, --help    show this help`;

if (import.meta.main) {
  const parsed = parseCli(USAGE, (args) => ({
    ...parseElectionArgs(args, ECI_AFFIDAVIT_ELECTIONS, ["--links-only"]),
    linksOnly: args.includes("--links-only"),
  }));
  if (parsed !== null) {
    Effect.forEach(parsed.elections, (target) => importEciElection(target, parsed)).pipe(
      Effect.provide(Layer.mergeAll(DatabaseLive, ObjectStorageLive)),
      NodeRuntime.runMain,
    );
  }
}
