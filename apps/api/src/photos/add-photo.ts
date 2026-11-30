/**
 * Adds a photo that staff received with written permission: a candidate's or
 * party's grant, a TN Assembly photo with the Secretariat's permission, or a
 * PIB photo. The photo is marked reviewed and shown once stored.
 *
 * Usage:
 *   pnpm --filter @team-republic/api photos:add -- \
 *     --candidacy <uuid> --file <photo.jpg> --source candidate_grant|tnla|pib \
 *     --credit "Photo: …" --source-page <url> --licence <code> \
 *     [--licence-url <url>] [--permission <link to the signed grant or letter>]
 *
 * `--permission` is required for candidate_grant and tnla.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import { NodeRuntime } from "@effect/platform-node";
import { eq } from "drizzle-orm";
import { Effect, Layer } from "effect";
import { Database, DatabaseLive } from "../db/database.ts";
import * as t from "../db/schema.ts";
import { ObjectStorageLive } from "../storage/object-storage.ts";
import { PhotoImportError, storePhoto } from "./store-photo.ts";

const STAFF_SOURCES = ["candidate_grant", "tnla", "pib"] as const;
type StaffSource = (typeof STAFF_SOURCES)[number];

export interface AddPhotoArgs {
  readonly candidacyId: string;
  readonly file: string;
  readonly source: StaffSource;
  readonly credit: string;
  readonly sourcePage: string;
  readonly licence: string;
  readonly licenceUrl: string | null;
  readonly permission: string | null;
}

/** Validates the command line. Returns an error message instead of throwing. */
export const parseAddPhotoArgs = (argv: ReadonlyArray<string>): AddPhotoArgs | string => {
  let values: Record<string, string | boolean | undefined>;
  try {
    ({ values } = parseArgs({
      args: [...argv],
      options: {
        candidacy: { type: "string" },
        file: { type: "string" },
        source: { type: "string" },
        credit: { type: "string" },
        "source-page": { type: "string" },
        licence: { type: "string" },
        "licence-url": { type: "string" },
        permission: { type: "string" },
      },
      strict: true,
    }));
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  const text = (key: string) => {
    const value = values[key];
    return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
  };
  const required = ["candidacy", "file", "source", "credit", "source-page", "licence"];
  const missing = required.filter((key) => text(key) === null);
  if (missing.length > 0) return `missing ${missing.map((key) => `--${key}`).join(", ")}`;
  const source = text("source")!;
  if (!(STAFF_SOURCES as readonly string[]).includes(source)) {
    return `--source must be one of ${STAFF_SOURCES.join(", ")}`;
  }
  const permission = text("permission");
  if ((source === "candidate_grant" || source === "tnla") && permission === null) {
    return `--permission is required for ${source}: link the signed grant or permission letter`;
  }
  if (!/^[0-9a-f-]{36}$/i.test(text("candidacy")!)) return "--candidacy must be a candidacy UUID";
  for (const key of ["source-page", "licence-url"]) {
    const value = text(key);
    if (value !== null && !value.startsWith("https://")) return `--${key} must be an https URL`;
  }
  return {
    candidacyId: text("candidacy")!,
    file: text("file")!,
    source: source as StaffSource,
    credit: text("credit")!,
    sourcePage: text("source-page")!,
    licence: text("licence")!,
    licenceUrl: text("licence-url"),
    permission,
  };
};

const addPhoto = (args: AddPhotoArgs) =>
  Effect.gen(function* () {
    const db = yield* Database;
    const found = yield* db
      .select({ id: t.candidacy.id })
      .from(t.candidacy)
      .where(eq(t.candidacy.id, args.candidacyId));
    if (found.length === 0) {
      return yield* new PhotoImportError({ message: `no candidacy ${args.candidacyId}` });
    }
    const bytes = yield* Effect.tryPromise({
      try: () => readFile(args.file),
      catch: (cause) =>
        new PhotoImportError({ message: `cannot read ${args.file}: ${String(cause)}` }),
    });
    const result = yield* storePhoto({
      candidacyId: args.candidacyId,
      source: args.source,
      sourcePageUrl: args.sourcePage,
      fileUrl: `file:${path.basename(args.file)}`,
      bytes: new Uint8Array(bytes),
      licenceCode: args.licence,
      licenceUrl: args.licenceUrl,
      authorText: null,
      creditText: args.credit,
      attributionRequired: true,
      shareAlike: false,
      modified: false,
      commercialOk: "yes",
      reviewStatus: "reviewed",
      permissionDocRef: args.permission,
    });
    yield* Effect.logInfo("Photo added", { candidacyId: args.candidacyId, ...result });
  });

if (import.meta.main) {
  const parsed = parseAddPhotoArgs(process.argv.slice(2));
  if (typeof parsed === "string") {
    console.error(`photos:add: ${parsed}`);
    process.exitCode = 2;
  } else {
    addPhoto(parsed).pipe(
      Effect.provide(Layer.mergeAll(DatabaseLive, ObjectStorageLive)),
      NodeRuntime.runMain,
    );
  }
}
