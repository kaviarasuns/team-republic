import { and, eq } from "drizzle-orm";
import { Effect, Schema } from "effect";
import { Database } from "../db/database.ts";
import * as t from "../db/schema.ts";
import { ObjectStorage } from "../storage/object-storage.ts";
import { trimPdfPadding } from "./pdf-text.ts";
import { ReviewError } from "./review-cli.ts";

const Page = Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 2000 }));
const Rupees = Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 1e12 }));
const Text = Schema.String.check(Schema.isPattern(/\S/), Schema.isMaxLength(2000));
const Figure = Schema.NullOr(Schema.Struct({ rupees: Rupees, page: Page }));

export const DeskEntry = Schema.Struct({
  assets: Figure,
  liabilities: Figure,
  education: Schema.NullOr(Schema.Struct({ text: Text, page: Page })),
  criminalCases: Schema.Union([
    Schema.Struct({ status: Schema.Literal("unread") }),
    Schema.Struct({ status: Schema.Literal("none_declared"), page: Page }),
    Schema.Struct({
      status: Schema.Literal("declared"),
      cases: Schema.NonEmptyArray(
        Schema.Struct({
          status: Schema.Literals(["pending", "convicted"]),
          page: Page,
          description: Text,
        }),
      ),
    }),
  ]),
});
export type DeskEntry = typeof DeskEntry.Type;

export const DeskCheck = Schema.Struct({
  version: Schema.String,
  assets: Rupees,
  liabilities: Rupees,
});

type AffidavitRow = typeof t.affidavit.$inferSelect;
type Stored = Pick<
  AffidavitRow,
  "assetsRupees" | "liabilitiesRupees" | "education" | "criminalCasesStatus" | "reviewStatus"
>;

export const deskState = (row: Stored): "fill" | "check" | "done" => {
  if (row.reviewStatus === "verified") return "done";
  const complete =
    row.assetsRupees !== null &&
    row.liabilitiesRupees !== null &&
    row.education !== null &&
    row.criminalCasesStatus !== "unread";
  return complete ? "check" : "fill";
};

const tidy = (text: string) => text.replace(/\s+/g, " ").trim();

export const listDesk = Effect.gen(function* () {
  const db = yield* Database;
  const rows = yield* db
    .select({
      candidacyId: t.affidavit.candidacyId,
      electionId: t.candidacy.electionId,
      number: t.constituency.number,
      seat: t.constituency.nameEn,
      name: t.candidate.nameEn,
      assetsRupees: t.affidavit.assetsRupees,
      liabilitiesRupees: t.affidavit.liabilitiesRupees,
      education: t.affidavit.education,
      criminalCasesStatus: t.affidavit.criminalCasesStatus,
      reviewStatus: t.affidavit.reviewStatus,
    })
    .from(t.affidavit)
    .innerJoin(t.candidacy, eq(t.candidacy.id, t.affidavit.candidacyId))
    .innerJoin(t.candidate, eq(t.candidate.id, t.candidacy.candidateId))
    .innerJoin(t.constituency, eq(t.constituency.id, t.candidacy.constituencyId))
    .orderBy(t.candidacy.electionId, t.constituency.number, t.candidate.nameEn);
  return rows.map((row) => ({
    candidacyId: row.candidacyId,
    electionId: row.electionId,
    number: row.number,
    seat: row.seat,
    name: row.name,
    state: deskState(row),
  }));
});

const findRow = (candidacyId: string) =>
  Effect.gen(function* () {
    const db = yield* Database;
    const [row] = yield* db
      .select({
        affidavit: t.affidavit,
        portalUrl: t.sourceDocument.landingUrl,
        storageKey: t.sourceDocument.storageKey,
      })
      .from(t.affidavit)
      .innerJoin(t.sourceDocument, eq(t.sourceDocument.id, t.affidavit.sourceDocumentId))
      .where(eq(t.affidavit.candidacyId, candidacyId));
    if (row === undefined) return yield* new ReviewError({ message: "no affidavit stored here" });
    return row;
  });

export const loadDesk = (candidacyId: string) =>
  Effect.gen(function* () {
    const db = yield* Database;
    const { affidavit: a, portalUrl } = yield* findRow(candidacyId);
    const cases = yield* db
      .select({
        status: t.affidavitCriminalCase.status,
        page: t.affidavitCriminalCase.page,
        description: t.affidavitCriminalCase.description,
      })
      .from(t.affidavitCriminalCase)
      .where(eq(t.affidavitCriminalCase.affidavitId, a.id))
      .orderBy(t.affidavitCriminalCase.page, t.affidavitCriminalCase.createdAt);
    return {
      state: deskState(a),
      version: a.updatedAt.toISOString(),
      portalUrl,
      assets: a.assetsRupees === null ? null : { rupees: a.assetsRupees, page: a.assetsPage },
      liabilities:
        a.liabilitiesRupees === null
          ? null
          : { rupees: a.liabilitiesRupees, page: a.liabilitiesPage },
      education: a.education === null ? null : { text: a.education, page: a.educationPage },
      criminalCases:
        a.criminalCasesStatus === "declared"
          ? { status: a.criminalCasesStatus, cases }
          : { status: a.criminalCasesStatus, page: a.criminalCasesPage },
    };
  });

export const readDeskPdf = (candidacyId: string) =>
  Effect.gen(function* () {
    const storage = yield* ObjectStorage;
    const { storageKey } = yield* findRow(candidacyId);
    const bytes = yield* storage.get(storageKey);
    if (bytes === null) return yield* new ReviewError({ message: "the archived PDF is missing" });
    return trimPdfPadding(bytes);
  });

type Transaction = Parameters<Parameters<Database["Service"]["transaction"]>[0]>[0];

export const writeEntry = (
  tx: Transaction,
  affidavitId: string,
  entry: DeskEntry,
  origin: "staff" | "model",
) =>
  Effect.gen(function* () {
    const cases = entry.criminalCases;
    yield* tx
      .delete(t.affidavitCriminalCase)
      .where(eq(t.affidavitCriminalCase.affidavitId, affidavitId));
    if (cases.status === "declared") {
      yield* tx.insert(t.affidavitCriminalCase).values(
        cases.cases.map((item) => ({
          affidavitId,
          status: item.status,
          page: item.page,
          description: tidy(item.description),
        })),
      );
    }
    yield* tx
      .update(t.affidavit)
      .set({
        assetsRupees: entry.assets?.rupees ?? null,
        assetsPage: entry.assets?.page ?? null,
        liabilitiesRupees: entry.liabilities?.rupees ?? null,
        liabilitiesPage: entry.liabilities?.page ?? null,
        education: entry.education === null ? null : tidy(entry.education.text),
        educationPage: entry.education?.page ?? null,
        criminalCasesStatus: cases.status,
        criminalCasesPage: cases.status === "none_declared" ? cases.page : null,
        origin,
        reviewStatus: "unreviewed",
        updatedAt: new Date(),
      })
      .where(eq(t.affidavit.id, affidavitId));
  });

export const saveDesk = (candidacyId: string, entry: DeskEntry) =>
  Effect.gen(function* () {
    const db = yield* Database;
    const { affidavit: row } = yield* findRow(candidacyId);
    yield* db.transaction((tx) => writeEntry(tx, row.id, entry, "staff"));
  });

export const checkDesk = (candidacyId: string, typed: typeof DeskCheck.Type) =>
  Effect.gen(function* () {
    const db = yield* Database;
    const { affidavit: row } = yield* findRow(candidacyId);
    const changed = new ReviewError({ message: "this affidavit changed meanwhile; reload it" });
    if (row.updatedAt.toISOString() !== typed.version) return yield* changed;
    if (deskState(row) === "fill") {
      return yield* new ReviewError({ message: "fill in all four parts before the second check" });
    }
    const differs = [
      ...(row.assetsRupees === typed.assets ? [] : ["assets"]),
      ...(row.liabilitiesRupees === typed.liabilities ? [] : ["liabilities"]),
    ];
    if (differs.length > 0) return { verified: false, differs };
    const updated = yield* db
      .update(t.affidavit)
      .set({ reviewStatus: "verified", updatedAt: new Date() })
      .where(and(eq(t.affidavit.id, row.id), eq(t.affidavit.updatedAt, row.updatedAt)))
      .returning({ id: t.affidavit.id });
    if (updated.length === 0) return yield* changed;
    return { verified: true, differs };
  });
