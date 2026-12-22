import { NodeRuntime } from "@effect/platform-node";
import { and, asc, eq } from "drizzle-orm";
import { Effect } from "effect";
import { parseCli } from "../cli.ts";
import { Database, DatabaseLive } from "../db/database.ts";
import * as t from "../db/schema.ts";
import { PhotoImportError } from "./store-photo.ts";

const isUuid = (value: string | undefined): value is string =>
  value !== undefined && /^[0-9a-f-]{36}$/i.test(value);

const decideReport = (reportId: string, decision: "upheld" | "rejected") =>
  Effect.gen(function* () {
    const db = yield* Database;
    yield* db.transaction((tx) =>
      Effect.gen(function* () {
        const rows = yield* tx
          .update(t.photoReport)
          .set({ status: decision })
          .where(eq(t.photoReport.id, reportId))
          .returning({ photoId: t.photoReport.candidatePhotoId });
        const row = rows[0];
        if (row === undefined) {
          return yield* new PhotoImportError({ message: `no report ${reportId}` });
        }
        if (row.photoId === null) return;
        if (decision === "upheld") {
          yield* tx
            .update(t.candidatePhoto)
            .set({ takedownStatus: "removed" })
            .where(eq(t.candidatePhoto.id, row.photoId));
          return;
        }
        const others = yield* tx
          .select({ status: t.photoReport.status })
          .from(t.photoReport)
          .where(eq(t.photoReport.candidatePhotoId, row.photoId));
        if (others.every((other) => other.status === "rejected")) {
          yield* tx
            .update(t.candidatePhoto)
            .set({ takedownStatus: "none" })
            .where(eq(t.candidatePhoto.id, row.photoId));
        }
      }),
    );
    yield* Effect.logInfo("Report decided", { reportId, decision });
  });

const reviewPhoto = (photoId: string, approve: boolean) =>
  Effect.gen(function* () {
    const db = yield* Database;
    const rows = yield* db
      .update(t.candidatePhoto)
      .set(
        approve
          ? { reviewStatus: "reviewed", commercialOk: "yes" }
          : { reviewStatus: "rejected", commercialOk: "no" },
      )
      .where(and(eq(t.candidatePhoto.id, photoId), eq(t.candidatePhoto.source, "commons")))
      .returning({ id: t.candidatePhoto.id });
    if (rows.length === 0) {
      return yield* new PhotoImportError({ message: `no Commons photo ${photoId}` });
    }
    yield* Effect.logInfo("Photo reviewed", { photoId, approve });
  });

export type ReportsCommand =
  | { readonly kind: "list" | "pending" }
  | { readonly kind: "uphold" | "reject"; readonly reportId: string }
  | { readonly kind: "approve" | "refuse"; readonly photoId: string };

export const parseReportsArgs = (args: ReadonlyArray<string>): ReportsCommand => {
  const [command, id, ...extra] = args;
  if (extra.length > 0) throw new Error(`unexpected argument ${extra.join(", ")}`);
  switch (command) {
    case "list":
    case "pending":
      if (id !== undefined) throw new Error(`unexpected argument ${id}`);
      return { kind: command };
    case "uphold":
    case "reject":
      if (!isUuid(id)) throw new Error(`${command} needs a report id`);
      return { kind: command, reportId: id };
    case "approve":
    case "refuse":
      if (!isUuid(id)) throw new Error(`${command} needs a photo id`);
      return { kind: command, photoId: id };
    default:
      throw new Error(command === undefined ? "give a command" : `unknown command ${command}`);
  }
};

const main = (command: ReportsCommand) =>
  Effect.gen(function* () {
    const db = yield* Database;
    switch (command.kind) {
      case "list": {
        const rows = yield* db
          .select({
            id: t.photoReport.id,
            photoId: t.photoReport.candidatePhotoId,
            reporterRole: t.photoReport.reporterRole,
            reason: t.photoReport.reason,
            details: t.photoReport.details,
            contact: t.photoReport.contact,
            createdAt: t.photoReport.createdAt,
          })
          .from(t.photoReport)
          .where(eq(t.photoReport.status, "open"))
          .orderBy(asc(t.photoReport.createdAt));
        console.table(rows);
        return;
      }
      case "pending": {
        const rows = yield* db
          .select({
            id: t.candidatePhoto.id,
            licence: t.candidatePhoto.licenceCode,
            page: t.candidatePhoto.sourcePageUrl,
          })
          .from(t.candidatePhoto)
          .where(
            and(
              eq(t.candidatePhoto.source, "commons"),
              eq(t.candidatePhoto.reviewStatus, "auto"),
              eq(t.candidatePhoto.commercialOk, "unknown"),
            ),
          );
        console.table(rows);
        return;
      }
      case "uphold":
      case "reject":
        return yield* decideReport(
          command.reportId,
          command.kind === "uphold" ? "upheld" : "rejected",
        );
      case "approve":
      case "refuse":
        return yield* reviewPhoto(command.photoId, command.kind === "approve");
    }
  });

export const USAGE = `Usage: pnpm --filter @team-republic/api photos:reports -- <command> [id]

Staff tools for photo reports and Commons files waiting for review.

Commands:
  list                  open reports, oldest first
  uphold <report-id>    keep the photo off the app for good
  reject <report-id>    the report was wrong: show the photo again
  pending               Commons files waiting for a person's check
  approve <photo-id>    a person checked the file: allow commercial use
  refuse <photo-id>     a person checked the file: never show it
  -h, --help            show this help`;

if (import.meta.main) {
  const command = parseCli(USAGE, parseReportsArgs);
  if (command !== null) main(command).pipe(Effect.provide(DatabaseLive), NodeRuntime.runMain);
}
