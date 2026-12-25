import path from "node:path";
import { Effect } from "effect";
import type { Database } from "../db/database.ts";
import * as t from "../db/schema.ts";
import { IngestError } from "../ingest/errors.ts";
import { cachedFetch, repoRoot } from "../photos/fetch.ts";
import { sha256Of } from "../photos/store-photo.ts";
import { ObjectStorage } from "../storage/object-storage.ts";

const PUBLISHER = "Chief Electoral Officer, Tamil Nadu";
const USER_AGENT = "ElectionDataImport/0.1";
const cacheRoot = path.join(repoRoot, ".cache", "districts");

export const toIngestError = (cause: unknown) =>
  cause instanceof IngestError
    ? cause
    : new IngestError({ message: cause instanceof Error ? cause.message : String(cause) });

export const fetchCeoPage = (url: string, refresh: boolean) =>
  Effect.gen(function* () {
    const { bytes, fromCache } = yield* cachedFetch("ceo", url, {
      extension: ".html",
      refresh,
      accept: "text/html",
      cacheRoot,
      userAgent: USER_AGENT,
    }).pipe(Effect.mapError(toIngestError));
    yield* Effect.logInfo(fromCache ? "Using cached CEO page" : "Downloaded CEO page", { url });
    const html = yield* Effect.try({
      try: () => new TextDecoder("utf-8", { fatal: true }).decode(bytes),
      catch: (cause) => new IngestError({ message: `${url}: ${toIngestError(cause).message}` }),
    });
    return { bytes, html };
  });

export interface CeoPage {
  readonly url: string;
  readonly bytes: Uint8Array;
  readonly title: string;
  readonly fileName: string;
  readonly licenceNote: string;
}

const archive = (bytes: Uint8Array) =>
  Effect.gen(function* () {
    const storage = yield* ObjectStorage;
    const sha256 = sha256Of(bytes);
    const storageKey = `districts/tn-ceo/${sha256}.html`;
    if (!(yield* storage.exists(storageKey))) {
      yield* storage.put({ key: storageKey, body: bytes, contentType: "text/html", sha256 });
    }
    return { sha256, storageKey };
  }).pipe(
    Effect.mapError(
      (error) =>
        new IngestError({ message: `archive ${error.key} failed: ${String(error.cause)}` }),
    ),
  );

export const archiveCeoPages = (pages: ReadonlyArray<CeoPage>) =>
  Effect.forEach(pages, ({ url, bytes, title, fileName, licenceNote }) =>
    archive(bytes).pipe(
      Effect.map(({ sha256, storageKey }) => ({
        sha256,
        fields: {
          publisher: PUBLISHER,
          title,
          landingUrl: url,
          downloadUrl: url,
          fileName,
          mediaType: "text/html",
          byteSize: bytes.byteLength,
          storageKey,
          licenceNote,
          retrievedAt: new Date(),
        },
      })),
    ),
  );

type Transaction = Parameters<Parameters<Database["Service"]["transaction"]>[0]>[0];

export const storeCeoDocuments = (
  tx: Transaction,
  documents: ReadonlyArray<{
    readonly sha256: string;
    readonly fields: Omit<typeof t.sourceDocument.$inferInsert, "sha256">;
  }>,
) =>
  Effect.forEach(documents, ({ sha256, fields }) =>
    Effect.gen(function* () {
      const [document] = yield* tx
        .insert(t.sourceDocument)
        .values({ ...fields, sha256 })
        .onConflictDoUpdate({ target: t.sourceDocument.sha256, set: fields })
        .returning({ id: t.sourceDocument.id });
      if (document === undefined) {
        return yield* new IngestError({ message: "source document upsert returned no row" });
      }
      return document.id;
    }),
  );
