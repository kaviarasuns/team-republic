import { NodeRuntime } from "@effect/platform-node";
import { and, eq, ne } from "drizzle-orm";
import { Data, Effect } from "effect";
import { parseCli } from "../cli.ts";
import { Database, DatabaseLive } from "../db/database.ts";
import * as t from "../db/schema.ts";

export class ReviewError extends Data.TaggedError("ReviewError")<{ readonly message: string }> {}

export type ReviewCommand =
  | { readonly kind: "queue"; readonly electionId: string | null }
  | { readonly kind: "show"; readonly candidacyId: string }
  | {
      readonly kind: "set";
      readonly candidacyId: string;
      readonly assets?: { readonly rupees: number; readonly page: number };
      readonly liabilities?: { readonly rupees: number; readonly page: number };
      readonly education?: { readonly text: string; readonly page: number };
      readonly noCasesPage?: number;
    }
  | {
      readonly kind: "add-case";
      readonly candidacyId: string;
      readonly status: "pending" | "convicted";
      readonly page: number;
      readonly description: string;
    }
  | { readonly kind: "clear-cases"; readonly candidacyId: string }
  | { readonly kind: "verify"; readonly candidacyId: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const fail = (message: string): never => {
  throw new ReviewError({ message });
};

const FLAGS: Readonly<Record<string, ReadonlyArray<string>>> = {
  set: [
    "--assets",
    "--assets-page",
    "--liabilities",
    "--liabilities-page",
    "--education",
    "--education-page",
    "--no-cases",
    "--cases-page",
  ],
  "add-case": ["--status", "--page", "--description"],
};

const flags = (args: ReadonlyArray<string>, allowed: ReadonlyArray<string>) => {
  const values = new Map<string, string>();
  const switches = new Set<string>();
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i]!;
    if (!arg.startsWith("--")) fail(`unexpected argument ${arg}`);
    if (!allowed.includes(arg)) fail(`unknown option ${arg}`);
    const next = args[i + 1];
    if (next === undefined || next.startsWith("--")) {
      switches.add(arg);
    } else {
      values.set(arg, next);
      i += 1;
    }
  }
  return { values, switches };
};

const page = (value: string | undefined, flag: string): number => {
  const number = Number(value);
  if (value === undefined || !Number.isInteger(number) || number < 1) {
    return fail(`${flag} needs a page number (1 or more)`);
  }
  return number;
};

const rupees = (value: string, flag: string): number => {
  const plain = value.replace(/,/g, "");
  const number = Number(plain);
  if (!/^\d+$/.test(plain) || !Number.isSafeInteger(number)) {
    return fail(`${flag} needs whole rupees, e.g. 12,34,567`);
  }
  return number;
};

const figure = (
  values: Map<string, string>,
  name: "assets" | "liabilities",
): { rupees: number; page: number } | undefined => {
  const amount = values.get(`--${name}`);
  const at = values.get(`--${name}-page`);
  if (amount === undefined && at === undefined) return undefined;
  if (amount === undefined) return fail(`--${name}-page needs --${name}`);
  return { rupees: rupees(amount, `--${name}`), page: page(at, `--${name}-page`) };
};

export const parseReviewArgs = (args: ReadonlyArray<string>): ReviewCommand => {
  const [command, target, ...rest] = args;
  if (command === "queue") {
    if (target?.startsWith("-") || rest.length > 0) {
      return fail("queue takes at most one election-id and no options");
    }
    return { kind: "queue", electionId: target ?? null };
  }
  if (target === undefined || !UUID.test(target)) {
    return fail(`${command ?? "command"} needs a candidacy uuid`);
  }
  const { values, switches } = flags(rest, FLAGS[command ?? ""] ?? []);
  switch (command) {
    case "show":
    case "clear-cases":
    case "verify":
      return { kind: command, candidacyId: target };
    case "set": {
      const assets = figure(values, "assets");
      const liabilities = figure(values, "liabilities");
      const educationText = values.get("--education")?.replace(/\s+/g, " ").trim();
      const education =
        educationText === undefined
          ? undefined
          : educationText === ""
            ? fail("--education is empty")
            : {
                text: educationText,
                page: page(values.get("--education-page"), "--education-page"),
              };
      const noCasesPage = switches.has("--no-cases")
        ? page(values.get("--cases-page"), "--cases-page")
        : undefined;
      if (!assets && !liabilities && !education && noCasesPage === undefined) {
        return fail("set needs at least one of --assets, --liabilities, --education, --no-cases");
      }
      return {
        kind: "set",
        candidacyId: target,
        ...(assets ? { assets } : {}),
        ...(liabilities ? { liabilities } : {}),
        ...(education ? { education } : {}),
        ...(noCasesPage === undefined ? {} : { noCasesPage }),
      };
    }
    case "add-case": {
      const status = values.get("--status");
      if (status !== "pending" && status !== "convicted") {
        return fail("--status must be pending or convicted");
      }
      const description = values.get("--description")?.replace(/\s+/g, " ").trim() ?? "";
      if (description === "") return fail("--description is required, as the affidavit writes it");
      return {
        kind: "add-case",
        candidacyId: target,
        status,
        page: page(values.get("--page"), "--page"),
        description,
      };
    }
    default:
      return fail(
        `unknown command ${command}; use queue, show, set, add-case, clear-cases, verify`,
      );
  }
};

const findAffidavit = (candidacyId: string) =>
  Effect.gen(function* () {
    const db = yield* Database;
    const [row] = yield* db
      .select({
        affidavit: t.affidavit,
        pdfUrl: t.sourceDocument.downloadUrl,
        title: t.sourceDocument.title,
      })
      .from(t.affidavit)
      .innerJoin(t.sourceDocument, eq(t.sourceDocument.id, t.affidavit.sourceDocumentId))
      .where(eq(t.affidavit.candidacyId, candidacyId));
    if (row === undefined) {
      return yield* new ReviewError({
        message: `no affidavit stored for ${candidacyId}; run affidavits:eci first`,
      });
    }
    return row;
  });

const edited = () => ({
  origin: "staff" as const,
  reviewStatus: "unreviewed" as const,
  updatedAt: new Date(),
});

export const runReview = (command: ReviewCommand) =>
  Effect.gen(function* () {
    const db = yield* Database;
    switch (command.kind) {
      case "queue": {
        const rows = yield* db
          .select({
            candidacyId: t.affidavit.candidacyId,
            electionId: t.candidacy.electionId,
            title: t.sourceDocument.title,
            assets: t.affidavit.assetsRupees,
            liabilities: t.affidavit.liabilitiesRupees,
            education: t.affidavit.education,
            cases: t.affidavit.criminalCasesStatus,
          })
          .from(t.affidavit)
          .innerJoin(t.candidacy, eq(t.candidacy.id, t.affidavit.candidacyId))
          .innerJoin(t.sourceDocument, eq(t.sourceDocument.id, t.affidavit.sourceDocumentId))
          .where(
            and(
              ne(t.affidavit.reviewStatus, "verified"),
              command.electionId === null
                ? undefined
                : eq(t.candidacy.electionId, command.electionId),
            ),
          )
          .orderBy(t.candidacy.electionId, t.sourceDocument.title)
          .limit(200);
        for (const row of rows) {
          const missing = [
            row.assets === null ? "assets" : null,
            row.liabilities === null ? "liabilities" : null,
            row.education === null ? "education" : null,
            row.cases === "unread" ? "criminal cases" : null,
          ].filter((field) => field !== null);
          console.log(
            `${row.candidacyId}  ${row.title}  ${missing.length === 0 ? "check" : `missing: ${missing.join(", ")}`}`,
          );
        }
        console.log(`${rows.length} shown (at most 200)`);
        return;
      }
      case "show": {
        const row = yield* findAffidavit(command.candidacyId);
        const cases = yield* db
          .select()
          .from(t.affidavitCriminalCase)
          .where(eq(t.affidavitCriminalCase.affidavitId, row.affidavit.id))
          .orderBy(t.affidavitCriminalCase.page);
        const a = row.affidavit;
        console.log(row.title);
        console.log(`PDF: ${row.pdfUrl}`);
        console.log(`origin ${a.origin}, ${a.reviewStatus}`);
        console.log(`assets: ${a.assetsRupees ?? "not read"} (page ${a.assetsPage ?? "-"})`);
        console.log(
          `liabilities: ${a.liabilitiesRupees ?? "not read"} (page ${a.liabilitiesPage ?? "-"})`,
        );
        console.log(`education: ${a.education ?? "not read"} (page ${a.educationPage ?? "-"})`);
        console.log(
          `criminal cases: ${a.criminalCasesStatus} (page ${a.criminalCasesPage ?? "-"})`,
        );
        for (const c of cases) console.log(`  [${c.status}] page ${c.page}: ${c.description}`);
        return;
      }
      case "set": {
        const row = yield* findAffidavit(command.candidacyId);
        yield* db.transaction((tx) =>
          Effect.gen(function* () {
            if (command.noCasesPage !== undefined) {
              yield* tx
                .delete(t.affidavitCriminalCase)
                .where(eq(t.affidavitCriminalCase.affidavitId, row.affidavit.id));
            }
            yield* tx
              .update(t.affidavit)
              .set({
                ...edited(),
                ...(command.assets
                  ? { assetsRupees: command.assets.rupees, assetsPage: command.assets.page }
                  : {}),
                ...(command.liabilities
                  ? {
                      liabilitiesRupees: command.liabilities.rupees,
                      liabilitiesPage: command.liabilities.page,
                    }
                  : {}),
                ...(command.education
                  ? { education: command.education.text, educationPage: command.education.page }
                  : {}),
                ...(command.noCasesPage === undefined
                  ? {}
                  : {
                      criminalCasesStatus: "none_declared" as const,
                      criminalCasesPage: command.noCasesPage,
                    }),
              })
              .where(eq(t.affidavit.id, row.affidavit.id));
          }),
        );
        console.log("saved; run verify after checking against the PDF");
        return;
      }
      case "add-case": {
        const row = yield* findAffidavit(command.candidacyId);
        yield* db.transaction((tx) =>
          Effect.gen(function* () {
            yield* tx.insert(t.affidavitCriminalCase).values({
              affidavitId: row.affidavit.id,
              description: command.description,
              status: command.status,
              page: command.page,
            });
            yield* tx
              .update(t.affidavit)
              .set({ ...edited(), criminalCasesStatus: "declared", criminalCasesPage: null })
              .where(eq(t.affidavit.id, row.affidavit.id));
          }),
        );
        console.log("case added");
        return;
      }
      case "clear-cases": {
        const row = yield* findAffidavit(command.candidacyId);
        yield* db.transaction((tx) =>
          Effect.gen(function* () {
            yield* tx
              .delete(t.affidavitCriminalCase)
              .where(eq(t.affidavitCriminalCase.affidavitId, row.affidavit.id));
            yield* tx
              .update(t.affidavit)
              .set({ ...edited(), criminalCasesStatus: "unread", criminalCasesPage: null })
              .where(eq(t.affidavit.id, row.affidavit.id));
          }),
        );
        console.log("criminal cases set back to not read");
        return;
      }
      case "verify": {
        const row = yield* findAffidavit(command.candidacyId);
        yield* db
          .update(t.affidavit)
          .set({ reviewStatus: "verified", updatedAt: new Date() })
          .where(eq(t.affidavit.id, row.affidavit.id));
        console.log("verified");
        return;
      }
    }
  });

export const USAGE = `Usage: pnpm --filter @team-republic/api affidavits:review -- <command>

Staff tool for affidavit figures. Any edit marks the row origin = staff (a
re-import never replaces it) and unreviewed again until verify.

Commands:
  queue [election-id]   affidavits not verified yet, with missing fields
  show <candidacy>      stored figures and the PDF link
  set <candidacy> [--assets N --assets-page P] [--liabilities N --liabilities-page P]
                  [--education TEXT --education-page P] [--no-cases --cases-page P]
  add-case <candidacy> --status pending|convicted --page P --description TEXT
  clear-cases <candidacy>   back to "not read"
  verify <candidacy>        mark verified once checked against the PDF
  -h, --help                show this help`;

if (import.meta.main) {
  const command = parseCli(USAGE, parseReviewArgs);
  if (command !== null) {
    runReview(command).pipe(
      Effect.catchTag("ReviewError", (error) =>
        Effect.sync(() => {
          console.error(error.message);
          process.exitCode = 1;
        }),
      ),
      Effect.provide(DatabaseLive),
      NodeRuntime.runMain,
    );
  }
}
