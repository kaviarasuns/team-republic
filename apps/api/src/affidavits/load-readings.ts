import { readFile } from "node:fs/promises";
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

const readFileOfReadings = (file: string) =>
  Effect.gen(function* () {
    const text = yield* Effect.tryPromise({
      try: () => readFile(file, "utf8"),
      catch: (cause) => new ReadingsError({ message: `could not read ${file}: ${String(cause)}` }),
    });
    const readings = yield* Schema.decodeUnknownEffect(
      Schema.fromJsonString(Schema.Array(Reading)),
    )(text).pipe(
      Effect.mapError((error) => new ReadingsError({ message: `${file}: ${error.message}` })),
    );
    const byId = new Map(readings.map((reading) => [reading.affidavitId, reading]));
    if (byId.size !== readings.length) {
      return yield* new ReadingsError({ message: `${file} lists an affidavit twice` });
    }
    return byId;
  });

export const loadReadings = (files: ReadonlyArray<string>, dryRun: boolean) =>
  Effect.gen(function* () {
    const db = yield* Database;
    const sets = yield* Effect.forEach(files, readFileOfReadings);
    const ids = [...new Set(sets.flatMap((set) => [...set.keys()]))];
    const rows = yield* db
      .select({ id: t.affidavit.id, portalId: t.affidavit.portalAffidavitId })
      .from(t.affidavit)
      .where(
        and(
          isNotNull(t.affidavit.portalAffidavitId),
          inArray(t.affidavit.portalAffidavitId, ids),
          ne(t.affidavit.origin, "staff"),
          ne(t.affidavit.reviewStatus, "verified"),
        ),
      );
    const open = { assets: 0, liabilities: 0, education: 0, criminalCases: 0 };
    let saved = 0;
    yield* db.transaction((tx) =>
      Effect.forEach(
        rows,
        (row) =>
          Effect.gen(function* () {
            const result = agreeReadings(sets.flatMap((set) => set.get(row.portalId!) ?? []));
            for (const field of result.open) open[field] += 1;
            if (result.open.length === 4) return;
            saved += 1;
            if (!dryRun) yield* writeEntry(tx, row.id, result.entry, "model");
          }),
        { discard: true },
      ),
    );
    const summary = {
      dryRun,
      affidavitsRead: ids.length,
      notStoredOrKeptForStaff: ids.length - rows.length,
      saved,
      leftUnread: open,
    };
    yield* Effect.logInfo("Affidavit readings", summary);
    return summary;
  });

export const parseReadingsArgs = (args: ReadonlyArray<string>) => {
  rejectUnknownFlags(args, ["--dry-run"]);
  const files = args.filter((arg) => !arg.startsWith("-"));
  if (new Set(files).size < 2) throw new Error("give at least two different files of readings");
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
