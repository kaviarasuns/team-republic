import { createHash } from "node:crypto";
import { mkdir, readFile, rename, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Effect } from "effect";
import { ObjectStorage, type ObjectStorageError } from "../storage/object-storage.ts";
import { type ListedReport, parseListing } from "./eci-listing.ts";
import { type ListingSource, USER_AGENT, XLSX_MIME } from "./elections.ts";
import { IngestError } from "./errors.ts";
import type { ArchivedSourceFile } from "./store.ts";

const repoRoot = fileURLToPath(new URL("../../../..", import.meta.url));
const cacheRoot = path.join(repoRoot, ".cache", "sources");

const cacheIndexPath = (electionId: string) => path.join(cacheRoot, `${electionId}.index.json`);

interface CacheIndex {
  readonly [fileName: string]: { readonly sha256: string; readonly byteSize: number };
}

const sha256Of = (bytes: Uint8Array): string => createHash("sha256").update(bytes).digest("hex");

const storageKeyFor = (electionId: string, sha256: string, fileName: string): string =>
  `eci/${electionId}/${sha256}/${fileName}`;

const errorText = (cause: unknown): string =>
  cause instanceof Error ? cause.message : String(cause);

const readCacheIndex = async (electionId: string): Promise<CacheIndex> => {
  try {
    const parsed: unknown = JSON.parse(await readFile(cacheIndexPath(electionId), "utf8"));
    if (typeof parsed !== "object" || parsed === null) return {};
    return parsed as CacheIndex;
  } catch {
    return {};
  }
};

const cachedBytes = async (fileName: string, index: CacheIndex): Promise<Uint8Array | null> => {
  const entry = index[fileName];
  if (entry === undefined || typeof entry.sha256 !== "string") return null;
  const filePath = path.join(cacheRoot, entry.sha256, fileName);
  try {
    const bytes = new Uint8Array(await readFile(filePath));
    if (sha256Of(bytes) === entry.sha256 && bytes.byteLength === entry.byteSize) return bytes;
  } catch {
    return null;
  }
  return null;
};

const writeCache = async (
  electionId: string,
  fileName: string,
  bytes: Uint8Array,
  index: CacheIndex,
): Promise<CacheIndex> => {
  const sha256 = sha256Of(bytes);
  const dest = path.join(cacheRoot, sha256, fileName);
  await mkdir(path.dirname(dest), { recursive: true });
  const partial = `${dest}.partial`;
  await writeFile(partial, bytes);
  await rename(partial, dest);
  const next: CacheIndex = { ...index, [fileName]: { sha256, byteSize: bytes.byteLength } };
  await writeFile(cacheIndexPath(electionId), `${JSON.stringify(next, null, 2)}\n`);
  return next;
};

const fetchJson = (url: string) =>
  Effect.tryPromise({
    try: async () => {
      const response = await fetch(url, {
        headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return (await response.json()) as unknown;
    },
    catch: (cause) =>
      new IngestError({ message: `ECI listing request failed: ${errorText(cause)}` }),
  });

const downloadFile = (electionId: string, report: ListedReport, index: CacheIndex) =>
  Effect.gen(function* () {
    const cached = yield* Effect.tryPromise({
      try: () => cachedBytes(report.fileName, index),
      catch: (cause) =>
        new IngestError({ message: `Cache read failed for ${report.fileName}: ${String(cause)}` }),
    });
    if (cached !== null) {
      yield* Effect.logInfo("Using cached ECI file", {
        file: report.fileName,
        bytes: cached.byteLength,
      });
      return { bytes: cached, index };
    }
    yield* Effect.logInfo("Downloading ECI file", { file: report.fileName });
    const bytes = yield* Effect.tryPromise({
      try: async () => {
        const response = await fetch(report.downloadUrl, {
          headers: { "User-Agent": USER_AGENT, Accept: "*/*" },
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return new Uint8Array(await response.arrayBuffer());
      },
      catch: (cause) =>
        new IngestError({
          message: `Download failed for ${report.fileName}: ${errorText(cause)}`,
        }),
    });
    const next = yield* Effect.tryPromise({
      try: async () => {
        await mkdir(cacheRoot, { recursive: true });
        return writeCache(electionId, report.fileName, bytes, index);
      },
      catch: (cause) =>
        new IngestError({ message: `Cache write failed for ${report.fileName}: ${String(cause)}` }),
    });
    return { bytes, index: next };
  });

export const archive = (
  electionId: string,
  report: ListedReport,
  bytes: Uint8Array,
  mediaType: string = XLSX_MIME,
): Effect.Effect<ArchivedSourceFile, IngestError | ObjectStorageError, ObjectStorage> =>
  Effect.gen(function* () {
    const storage = yield* ObjectStorage;
    const sha256 = sha256Of(bytes);
    const storageKey = storageKeyFor(electionId, sha256, report.fileName);
    const exists = yield* storage.exists(storageKey);
    if (!exists) {
      yield* storage.put({ key: storageKey, body: bytes, contentType: mediaType, sha256 });
      yield* Effect.logInfo("Uploaded source file", { key: storageKey, bytes: bytes.byteLength });
    } else {
      yield* Effect.logInfo("Source file already in object storage", { key: storageKey });
    }
    return {
      title: report.title,
      fileName: report.fileName,
      downloadUrl: report.downloadUrl,
      mediaType,
      sha256,
      byteSize: bytes.byteLength,
      storageKey,
    };
  });

export const parseSync = <A>(run: () => A) =>
  Effect.try({
    try: run,
    catch: (cause) =>
      cause instanceof IngestError ? cause : new IngestError({ message: errorText(cause) }),
  });

export const assertRepoRoot = Effect.gen(function* () {
  const marker = path.join(repoRoot, "pnpm-workspace.yaml");
  const rootReady = yield* Effect.tryPromise({
    try: () => stat(marker),
    catch: () => new IngestError({ message: `Repo root not found at ${repoRoot}` }),
  });
  if (!rootReady.isFile())
    return yield* new IngestError({ message: `Repo root not found at ${repoRoot}` });
});

export interface DownloadedReport {
  readonly report: ListedReport;
  readonly bytes: Uint8Array;
}

export const downloadReports = (
  electionId: string,
  listingSource: ListingSource,
  titles: readonly string[],
  by: "title" | "file" = "title",
) =>
  Effect.gen(function* () {
    const listingBody = yield* fetchJson(listingSource.url);
    const listing = yield* parseSync(() => parseListing(listingSource.kind, listingBody));
    let index = yield* Effect.tryPromise({
      try: () => readCacheIndex(electionId),
      catch: (cause) =>
        new IngestError({ message: `Could not read the download cache: ${String(cause)}` }),
    });
    const downloaded = new Map<string, DownloadedReport>();
    const listed = by === "title" ? listing.reports : listing.files;
    for (const title of titles) {
      if (by === "file" && listing.repeatedFileNames.has(title)) {
        return yield* new IngestError({
          message: `${electionId}: ECI listing has more than one file named ${JSON.stringify(title)}`,
        });
      }
      const report = listed.get(title);
      if (report === undefined) {
        return yield* new IngestError({
          message: `${electionId}: ECI listing has no ${by === "title" ? "XLSX report titled" : "file named"} ${JSON.stringify(title)} (found: ${[...listed.keys()].join(", ")})`,
        });
      }
      const result = yield* downloadFile(electionId, report, index);
      index = result.index;
      downloaded.set(title, { report, bytes: result.bytes });
    }
    return { electionName: listing.electionName, downloaded };
  });

export const pick = (downloaded: ReadonlyMap<string, DownloadedReport>, title: string) => {
  const found = downloaded.get(title);
  if (found === undefined) throw new IngestError({ message: `report ${title} was not downloaded` });
  return found;
};
