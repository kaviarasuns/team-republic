import { createHash } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Duration, Effect, Schedule } from "effect";
import { PhotoImportError } from "./store-photo.ts";

/** Sent with every photo-import request. Generic on purpose: no personal contact details. */
export const PHOTO_USER_AGENT = "TeamRepublicPhotoImport/0.1";

export const repoRoot = fileURLToPath(new URL("../../../..", import.meta.url));
export const photoCacheRoot = path.join(repoRoot, ".cache", "photos");

const errorText = (cause: unknown): string =>
  cause instanceof Error ? cause.message : String(cause);

/** Retries network errors and 5xx/429 replies a few times, slowing down each time. */
const retrySchedule = Schedule.exponential(Duration.seconds(2));

class RetryableHttpError extends Error {}

const fetchOnce = async (url: string, accept: string, userAgent: string): Promise<Uint8Array> => {
  const response = await fetch(url, {
    headers: { "User-Agent": userAgent, Accept: accept },
    redirect: "follow",
    signal: AbortSignal.timeout(30_000),
  });
  if (response.status === 429 || response.status >= 500) {
    throw new RetryableHttpError(`HTTP ${response.status}`);
  }
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return new Uint8Array(await response.arrayBuffer());
};

/** GET with retries. Fails with PhotoImportError naming the URL. */
export const fetchBytes = (url: string, accept = "*/*", userAgent = PHOTO_USER_AGENT) =>
  Effect.tryPromise({
    try: () => fetchOnce(url, accept, userAgent),
    catch: (cause) => cause,
  }).pipe(
    Effect.retry({
      schedule: retrySchedule,
      times: 4,
      while: (cause) =>
        cause instanceof RetryableHttpError ||
        cause instanceof TypeError ||
        (cause instanceof Error && cause.name === "TimeoutError"),
    }),
    Effect.mapError(
      (cause) => new PhotoImportError({ message: `GET ${url} failed: ${errorText(cause)}` }),
    ),
  );

export const fetchText = (url: string, accept = "text/html,application/json") =>
  fetchBytes(url, accept).pipe(Effect.map((bytes) => new TextDecoder().decode(bytes)));

export const fetchJson = (url: string) =>
  fetchText(url, "application/json").pipe(
    Effect.flatMap((text) =>
      Effect.try({
        try: () => JSON.parse(text) as unknown,
        catch: () => new PhotoImportError({ message: `GET ${url} did not return JSON` }),
      }),
    ),
  );

const cachePath = (root: string, namespace: string, key: string, extension: string) => {
  const digest = createHash("sha256").update(key).digest("hex").slice(0, 32);
  return path.join(root, namespace, `${digest}${extension}`);
};

export interface CachedFetchOptions {
  readonly extension: string;
  readonly refresh: boolean;
  readonly accept?: string;
  /** Directory the cache lives in. Defaults to `.cache/photos/`. */
  readonly cacheRoot?: string;
  /** Names the cached file instead of the URL, for URLs that change between visits. */
  readonly cacheKey?: string;
  readonly userAgent?: string;
}

/**
 * Reads a cached copy of `url`, or fetches and caches it. `refresh` skips the
 * cached copy. The cache lives under `.cache/` and is never committed.
 */
export const cachedFetch = (namespace: string, url: string, options: CachedFetchOptions) =>
  Effect.gen(function* () {
    const file = cachePath(
      options.cacheRoot ?? photoCacheRoot,
      namespace,
      options.cacheKey ?? url,
      options.extension,
    );
    if (!options.refresh) {
      const cached = yield* Effect.tryPromise({
        try: () => readFile(file),
        catch: () => null,
      }).pipe(Effect.orElseSucceed(() => null));
      if (cached !== null) return { bytes: new Uint8Array(cached), fromCache: true };
    }
    const bytes = yield* fetchBytes(url, options.accept ?? "*/*", options.userAgent);
    yield* Effect.tryPromise({
      try: async () => {
        await mkdir(path.dirname(file), { recursive: true });
        await writeFile(`${file}.partial`, bytes);
        await rename(`${file}.partial`, file);
      },
      catch: (cause) =>
        new PhotoImportError({ message: `cache write failed for ${url}: ${errorText(cause)}` }),
    });
    return { bytes, fromCache: false };
  });
