/**
 * Imports Wikimedia Commons photos of sitting MLAs.
 *
 * Wikidata does not record who stood in which Tamil Nadu election, so the
 * member list comes from the English Wikipedia article for each assembly
 * (matched to our winners by constituency number, then checked by name).
 * The photo is the article's lead image, which Wikipedia only reports when
 * the file is freely licensed (`pilicense=free`). Each file's licence is then
 * read from Commons and checked against the product doc's allow-list.
 *
 * Usage: pnpm --filter @team-republic/api photos:commons [election-id ...] [--refresh]
 */
import { NodeRuntime } from "@effect/platform-node";
import { and, eq } from "drizzle-orm";
import { Effect, Layer } from "effect";
import { Database, DatabaseLive } from "../db/database.ts";
import * as t from "../db/schema.ts";
import { CONSTITUENCY_COUNT } from "../ingest/elections.ts";
import { ObjectStorageLive } from "../storage/object-storage.ts";
import {
  type CommonsMetadata,
  commonsCredit,
  htmlToText,
  judgeCommonsFile,
} from "./commons-licence.ts";
import { cachedFetch } from "./fetch.ts";
import { nameSimilarity, shareLongToken } from "./match.ts";
import { PhotoImportError, storePhoto } from "./store-photo.ts";
import { parseAssemblyMembers } from "./wikipedia-members.ts";

export const COMMONS_ASSEMBLY_PAGES: ReadonlyArray<{
  readonly electionId: string;
  readonly wikipediaPage: string;
}> = [
  { electionId: "tn-ae-2021", wikipediaPage: "16th Tamil Nadu Assembly" },
  { electionId: "tn-ae-2026", wikipediaPage: "17th Tamil Nadu Assembly" },
];

const WIKIPEDIA_API = "https://en.wikipedia.org/w/api.php";
const COMMONS_API = "https://commons.wikimedia.org/w/api.php";
/** Commons serves a resized copy; 480px wide is plenty for a profile photo. */
const THUMB_WIDTH = 480;
const BATCH = 50;

const apiUrl = (base: string, params: Record<string, string>) => {
  const url = new URL(base);
  for (const [key, value] of Object.entries({ format: "json", formatversion: "2", ...params })) {
    url.searchParams.set(key, value);
  }
  return url.toString();
};

const getJson = (namespace: string, url: string, refresh: boolean) =>
  cachedFetch(namespace, url, { extension: ".json", refresh, accept: "application/json" }).pipe(
    Effect.flatMap(({ bytes }) =>
      Effect.try({
        try: () => JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>,
        catch: () => new PhotoImportError({ message: `${url} did not return JSON` }),
      }),
    ),
  );

const asRecord = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};

const asArray = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

const str = (value: unknown): string | null => (typeof value === "string" ? value : null);

/** `extmetadata.X.value` as a string, or null. */
const meta = (ext: Record<string, unknown>, key: string): string | null =>
  str(asRecord(ext[key]).value);

const chunks = <A>(values: ReadonlyArray<A>, size: number): A[][] => {
  const out: A[][] = [];
  for (let i = 0; i < values.length; i += size) out.push(values.slice(i, i + size));
  return out;
};

/** Lead images of these articles, following redirects. Title → "File name.jpg". */
const leadImages = (titles: ReadonlyArray<string>, refresh: boolean) =>
  Effect.gen(function* () {
    const images = new Map<string, string>();
    for (const batch of chunks(titles, BATCH)) {
      const body = yield* getJson(
        "wikipedia",
        apiUrl(WIKIPEDIA_API, {
          action: "query",
          prop: "pageimages",
          piprop: "name",
          pilicense: "free",
          redirects: "1",
          titles: batch.join("|"),
        }),
        refresh,
      );
      const query = asRecord(body.query);
      // Map every requested title through normalisation and redirects to the final page.
      const finalTitle = new Map<string, string>(batch.map((title) => [title, title]));
      for (const step of [...asArray(query.normalized), ...asArray(query.redirects)]) {
        const from = str(asRecord(step).from);
        const to = str(asRecord(step).to);
        if (from === null || to === null) continue;
        for (const [requested, current] of finalTitle) {
          if (current === from) finalTitle.set(requested, to);
        }
      }
      const imageOf = new Map<string, string>();
      for (const page of asArray(query.pages)) {
        const title = str(asRecord(page).title);
        const image = str(asRecord(page).pageimage);
        if (title !== null && image !== null) imageOf.set(title, image);
      }
      for (const [requested, current] of finalTitle) {
        const image = imageOf.get(current);
        if (image !== undefined) images.set(requested, image);
      }
    }
    return images;
  });

interface CommonsFile {
  readonly fileName: string;
  readonly descriptionUrl: string;
  readonly thumbUrl: string;
  readonly mime: string;
  readonly metadata: CommonsMetadata;
}

const commonsFiles = (fileNames: ReadonlyArray<string>, refresh: boolean) =>
  Effect.gen(function* () {
    const files = new Map<string, CommonsFile>();
    for (const batch of chunks(fileNames, BATCH)) {
      const body = yield* getJson(
        "commons",
        apiUrl(COMMONS_API, {
          action: "query",
          prop: "imageinfo",
          iiprop: "url|mime|extmetadata",
          iiurlwidth: String(THUMB_WIDTH),
          titles: batch.map((name) => `File:${name}`).join("|"),
        }),
        refresh,
      );
      const query = asRecord(body.query);
      const requestedFor = new Map<string, string>(batch.map((name) => [`File:${name}`, name]));
      for (const step of asArray(query.normalized)) {
        const from = str(asRecord(step).from);
        const to = str(asRecord(step).to);
        if (from !== null && to !== null && requestedFor.has(from)) {
          requestedFor.set(to, requestedFor.get(from)!);
        }
      }
      for (const page of asArray(query.pages)) {
        const record = asRecord(page);
        const title = str(record.title);
        const info = asRecord(asArray(record.imageinfo)[0]);
        const ext = asRecord(info.extmetadata);
        const requested = title === null ? undefined : requestedFor.get(title);
        const thumbUrl = str(info.thumburl) ?? str(info.url);
        const descriptionUrl = str(info.descriptionurl);
        if (requested === undefined || thumbUrl === null || descriptionUrl === null) continue;
        files.set(requested, {
          fileName: requested,
          descriptionUrl,
          thumbUrl,
          mime: str(info.mime) ?? "",
          metadata: {
            license: meta(ext, "License"),
            licenseShortName: meta(ext, "LicenseShortName"),
            licenseUrl: meta(ext, "LicenseUrl"),
            artist: meta(ext, "Artist"),
            credit: meta(ext, "Credit"),
            imageDescription: meta(ext, "ImageDescription"),
            attributionRequired: meta(ext, "AttributionRequired") !== "false",
            restrictions: meta(ext, "Restrictions"),
            usageTerms: meta(ext, "UsageTerms"),
          },
        });
      }
    }
    return files;
  });

/** The member's article title and our winner's name look like the same person. */
const samePerson = (ourName: string, articleTitle: string): boolean => {
  const title = articleTitle.replace(/\s*\([^)]*\)\s*$/, "");
  return shareLongToken(ourName, title) || nameSimilarity(ourName, title) >= 0.8;
};

export const importCommonsElection = (
  target: (typeof COMMONS_ASSEMBLY_PAGES)[number],
  refresh: boolean,
) =>
  Effect.gen(function* () {
    const db = yield* Database;
    const winners = yield* db
      .select({
        candidacyId: t.candidacy.id,
        name: t.candidate.nameEn,
        constituencyNumber: t.constituency.number,
      })
      .from(t.candidacy)
      .innerJoin(t.candidate, eq(t.candidate.id, t.candidacy.candidateId))
      .innerJoin(t.constituency, eq(t.constituency.id, t.candidacy.constituencyId))
      .where(
        and(
          eq(t.candidacy.electionId, target.electionId),
          eq(t.candidacy.status, "result"),
          eq(t.candidacy.isWinner, true),
        ),
      );
    if (winners.length === 0) {
      return yield* new PhotoImportError({
        message: `${target.electionId} has no stored winners; run pnpm db:seed first`,
      });
    }
    const winnerByNumber = new Map(winners.map((row) => [row.constituencyNumber, row]));

    const page = yield* getJson(
      "wikipedia",
      apiUrl(WIKIPEDIA_API, {
        action: "parse",
        page: target.wikipediaPage,
        prop: "wikitext",
        redirects: "1",
      }),
      refresh,
    );
    const wikitext = str(asRecord(page.parse).wikitext);
    if (wikitext === null) {
      return yield* new PhotoImportError({ message: `no wikitext for ${target.wikipediaPage}` });
    }
    const { members } = parseAssemblyMembers(wikitext, CONSTITUENCY_COUNT);

    const nameMismatches: string[] = [];
    const paired = members.flatMap((member) => {
      const winner = winnerByNumber.get(member.constituencyNumber);
      if (winner === undefined) return [];
      if (!samePerson(winner.name ?? "", member.memberTitle)) {
        nameMismatches.push(`${member.constituencyNumber}: ${winner.name} ≠ ${member.memberTitle}`);
        return [];
      }
      return [{ winner, member }];
    });

    const images = yield* leadImages(
      [...new Set(paired.map(({ member }) => member.memberTitle))],
      refresh,
    );
    const files = yield* commonsFiles([...new Set(images.values())], refresh);

    const outcome = { stored: 0, review: 0, rejected: [] as string[], failed: [] as string[] };
    yield* Effect.forEach(
      paired,
      ({ winner, member }) =>
        Effect.gen(function* () {
          const fileName = images.get(member.memberTitle);
          if (fileName === undefined) return;
          const file = files.get(fileName);
          if (file === undefined) return;
          if (file.mime !== "image/jpeg") {
            outcome.rejected.push(`${fileName}: ${file.mime} is not a JPEG`);
            return;
          }
          const verdict = judgeCommonsFile(file.metadata);
          if (verdict.kind === "rejected") {
            outcome.rejected.push(`${fileName}: ${verdict.reason}`);
            return;
          }
          const { bytes } = yield* cachedFetch("commons-photos", file.thumbUrl, {
            extension: ".jpg",
            refresh,
            accept: "image/jpeg",
          });
          yield* storePhoto({
            candidacyId: winner.candidacyId,
            source: "commons",
            sourcePageUrl: file.descriptionUrl,
            fileUrl: file.thumbUrl,
            bytes,
            licenceCode: verdict.licenceCode,
            licenceUrl: file.metadata.licenseUrl,
            authorText: file.metadata.artist === null ? null : htmlToText(file.metadata.artist),
            creditText: commonsCredit(file.metadata),
            attributionRequired: file.metadata.attributionRequired,
            shareAlike: verdict.shareAlike,
            modified: true,
            // Files that need a person's check stay off the app until staff mark them reviewed.
            commercialOk: verdict.kind === "allowed" ? "yes" : "unknown",
            reviewStatus: "auto",
            permissionDocRef: null,
          });
          if (verdict.kind === "allowed") outcome.stored += 1;
          else outcome.review += 1;
        }).pipe(
          Effect.catchTag("PhotoImportError", (error) =>
            Effect.sync(() => outcome.failed.push(`${member.memberTitle}: ${error.message}`)),
          ),
        ),
      { concurrency: 2 },
    );

    const summary = {
      electionId: target.electionId,
      winners: winners.length,
      membersListed: members.length,
      nameMismatches: nameMismatches.length,
      withFreeLeadImage: paired.filter(({ member }) => images.has(member.memberTitle)).length,
      storedForDisplay: outcome.stored,
      storedForReview: outcome.review,
      rejected: outcome.rejected.length,
      failed: outcome.failed.length,
    };
    yield* Effect.logInfo("Commons photo import finished", summary);
    for (const line of [...nameMismatches, ...outcome.rejected, ...outcome.failed]) {
      yield* Effect.logDebug(line);
    }
    return { summary, nameMismatches, rejected: outcome.rejected, failed: outcome.failed };
  });

const main = (args: ReadonlyArray<string>) =>
  Effect.gen(function* () {
    const refresh = args.includes("--refresh");
    const ids = args.filter((arg) => !arg.startsWith("--"));
    const targets = COMMONS_ASSEMBLY_PAGES.filter(
      (target) => ids.length === 0 || ids.includes(target.electionId),
    );
    if (targets.length === 0) {
      return yield* new PhotoImportError({
        message: `No known election in ${ids.join(", ")}. Known: ${COMMONS_ASSEMBLY_PAGES.map((p) => p.electionId).join(", ")}`,
      });
    }
    return yield* Effect.forEach(targets, (target) => importCommonsElection(target, refresh));
  });

if (import.meta.main) {
  main(process.argv.slice(2)).pipe(
    Effect.provide(Layer.mergeAll(DatabaseLive, ObjectStorageLive)),
    NodeRuntime.runMain,
  );
}
