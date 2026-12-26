import { NodeRuntime } from "@effect/platform-node";
import { and, eq, inArray, isNotNull } from "drizzle-orm";
import { Effect } from "effect";
import { parseCli } from "../cli.ts";
import { Database, DatabaseLive } from "../db/database.ts";
import * as t from "../db/schema.ts";
import { agreeDetails, countUnread, DetailReading } from "./details.ts";
import {
  holdersOfForm,
  inElection,
  type LoadOptions,
  parseReadingsArgs,
  readFileOfReadings,
  refuseSharedForms,
  refuseSharedIds,
} from "./load-readings.ts";

export const loadDetails = ({ files, dryRun, electionId }: LoadOptions) =>
  Effect.gen(function* () {
    const db = yield* Database;
    const sets = yield* Effect.forEach(files, (file) => readFileOfReadings(DetailReading, file));
    const ids = [...new Set(sets.flatMap((set) => [...set.keys()]))].filter(
      (id) => sets.filter((set) => set.has(id)).length >= 2,
    );
    const unread: Record<string, number> = {};
    yield* db.transaction((tx) =>
      Effect.gen(function* () {
        const rows = yield* tx
          .select({
            id: t.affidavit.id,
            portalId: t.affidavit.portalAffidavitId,
            holders: holdersOfForm(tx),
          })
          .from(t.affidavit)
          .where(
            and(
              isNotNull(t.affidavit.portalAffidavitId),
              inArray(t.affidavit.portalAffidavitId, ids),
              inElection(tx, electionId),
            ),
          )
          .for("update");
        yield* refuseSharedIds(rows);
        yield* refuseSharedForms(rows);
        for (const row of rows) {
          const details = agreeDetails(sets.flatMap((set) => set.get(row.portalId!) ?? []));
          unread[row.portalId!] = countUnread(details);
          if (dryRun) continue;
          yield* tx.update(t.affidavit).set({ details }).where(eq(t.affidavit.id, row.id));
        }
      }),
    );
    const summary = {
      dryRun,
      readTwice: ids.length,
      saved: Object.keys(unread).length,
      leftUnread: Object.fromEntries(Object.entries(unread).filter(([, count]) => count > 0)),
    };
    yield* Effect.logInfo("Affidavit details", summary);
    return summary;
  });

export const USAGE = `Usage: pnpm --filter @team-republic/api affidavits:details <first.json> <second.json> [more.json ...] [--election <id>] [--dry-run]

Loads everything Part A of an affidavit declares, as an AI model read it from
the scans. Every file holds one independent reading of each affidavit. A figure
or a sentence is saved only when two of the readings agree on it; the rest is
stored as "not read yet". The four headline fields are not touched.

Options:
  --election <id>  change only the affidavits of this election; the portal may
                   reuse an affidavit number in another election
  --dry-run        count what would be left unread and change nothing
  -h, --help       show this help`;

if (import.meta.main) {
  const parsed = parseCli(USAGE, parseReadingsArgs);
  if (parsed !== null) {
    loadDetails(parsed).pipe(Effect.provide(DatabaseLive), NodeRuntime.runMain);
  }
}
