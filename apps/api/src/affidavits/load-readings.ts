import { readFile } from "node:fs/promises";
import path from "node:path";
import { NodeRuntime } from "@effect/platform-node";
import { and, inArray, isNotNull, ne } from "drizzle-orm";
import { Data, Effect, Schema } from "effect";
import { parseCli, rejectUnknownFlags } from "../cli.ts";
import { Database, DatabaseLive } from "../db/database.ts";
import * as t from "../db/schema.ts";
import { writeEntry } from "./desk-store.ts";
import { agreeReadings, Reading } from "./readings.ts";

export class ReadingsError extends Data.TaggedError("ReadingsError")<{
  readonly message: string;
}> {}

export const readFileOfReadings = <A extends { readonly affidavitId: string }>(
  schema: Schema.Codec<A, unknown>,
  file: string,
) =>
  Effect.gen(function* () {
    const text = yield* Effect.tryPromise({
      try: () => readFile(file, "utf8"),
      catch: (cause) => new ReadingsError({ message: `could not read ${file}: ${String(cause)}` }),
    });
    const readings = yield* Schema.decodeUnknownEffect(Schema.fromJsonString(Schema.Array(schema)))(
      text,
    ).pipe(Effect.mapError((error) => new ReadingsError({ message: `${file}: ${error.message}` })));
    const byId = new Map(readings.map((reading) => [reading.affidavitId, reading]));
    if (byId.size !== readings.length) {
      return yield* new ReadingsError({ message: `${file} lists an affidavit twice` });
    }
    return byId;
  });

export const loadReadings = (files: ReadonlyArray<string>, dryRun: boolean) =>
  Effect.gen(function* () {
    const db = yield* Database;
    const sets = yield* Effect.forEach(files, (file) => readFileOfReadings(Reading, file));
    const ids = [...new Set(sets.flatMap((set) => [...set.keys()]))];
    const open = { assets: 0, liabilities: 0, education: 0, criminalCases: 0 };
    let saved = 0;
    let matched = 0;
    yield* db.transaction((tx) =>
      Effect.gen(function* () {
        const rows = yield* tx
          .select({
            id: t.affidavit.id,
            portalId: t.affidavit.portalAffidavitId,
            origin: t.affidavit.origin,
          })
          .from(t.affidavit)
          .where(
            and(
              isNotNull(t.affidavit.portalAffidavitId),
              inArray(t.affidavit.portalAffidavitId, ids),
              ne(t.affidavit.origin, "staff"),
              ne(t.affidavit.reviewStatus, "verified"),
            ),
          )
          .for("update");
        matched = rows.length;
        for (const row of rows) {
          const result = agreeReadings(sets.flatMap((set) => set.get(row.portalId!) ?? []));
          for (const field of result.open) open[field] += 1;
          const nothingAgreed = result.open.length === 4;
          if (!nothingAgreed) saved += 1;
          if (dryRun || (nothingAgreed && row.origin !== "model")) continue;
          yield* writeEntry(tx, row.id, result.entry, "model");
        }
      }),
    );
    const summary = {
      dryRun,
      affidavitsRead: ids.length,
      notStoredOrKeptForStaff: ids.length - matched,
      saved,
      leftUnread: open,
    };
    yield* Effect.logInfo("Affidavit readings", summary);
    return summary;
  });

export const parseReadingsArgs = (args: ReadonlyArray<string>) => {
  rejectUnknownFlags(args, ["--dry-run"]);
  const files = args.filter((arg) => !arg.startsWith("-"));
  if (files.length < 2 || new Set(files.map((file) => path.resolve(file))).size < files.length) {
    throw new Error("give at least two different files of readings, each only once");
  }
  return { files, dryRun: args.includes("--dry-run") };
};

export const USAGE = `Usage: pnpm --filter @team-republic/api affidavits:readings <first.json> <second.json> [more.json ...] [--dry-run]

Loads affidavit figures that an AI model read from the scans. Every file holds
one independent reading of each affidavit. A figure is saved only when two of
the readings agree on it; anything else stays "not read yet". Saved rows have
origin = model and stay unreviewed. Staff and verified rows are never changed.

Options:
  --dry-run   count what would be saved and change nothing
  -h, --help  show this help`;

if (import.meta.main) {
  const parsed = parseCli(USAGE, parseReadingsArgs);
  if (parsed !== null) {
    loadReadings(parsed.files, parsed.dryRun).pipe(
      Effect.provide(DatabaseLive),
      NodeRuntime.runMain,
    );
  }
}
