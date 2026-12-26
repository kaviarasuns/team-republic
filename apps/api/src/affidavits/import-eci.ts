import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { NodeRuntime } from "@effect/platform-node";
import { and, count, eq, gt, inArray, isNotNull, sql } from "drizzle-orm";
import { Data, Effect, Layer } from "effect";
import { parseCli, pickElections, rejectUnknownFlags } from "../cli.ts";
import { Database, DatabaseLive } from "../db/database.ts";
import * as t from "../db/schema.ts";
import { ECI_AFFIDAVIT_ELECTIONS } from "../photos/import-eci.ts";
import { cachedFetch, repoRoot } from "../photos/fetch.ts";
import { sha256Of } from "../photos/store-photo.ts";
import { ObjectStorage, ObjectStorageLive } from "../storage/object-storage.ts";
import { latestAffidavit, parseProfilePage, type ProfileAffidavit } from "./eci-profile.ts";
import { type Form26Reading, readAffidavitPdf } from "./form26.ts";
import {
  checkPoppler,
  looksLikePdf,
  type PdfKind,
  pdfPageTexts,
  pdfScannedPageCount,
} from "./pdf-text.ts";
import { isAnotherPersonsForm } from "./wrong-forms.ts";

export class AffidavitImportError extends Data.TaggedError("AffidavitImportError")<{
  readonly message: string;
}> {}

export const affidavitCacheRoot = path.join(repoRoot, ".cache", "affidavits");

const USER_AGENT = "TeamRepublicAffidavitImport/0.1";
const PUBLISHER = "Election Commission of India";
const LICENCE_NOTE =
  "Form 26 affidavit filed by the candidate with the Returning Officer and published by ECI " +
  "on affidavit.eci.gov.in for any citizen to view and download. No open licence. The app " +
  "shows only assets, liabilities, education and criminal cases from it, never the address, " +
  "phone number, PAN or signature.";

const CONCURRENCY = 2;
const PAUSE = "1500 millis";

export interface ImportOptions {
  readonly refresh: boolean;
  readonly reparse: boolean;
  readonly limit: number | null;
  readonly sample: number | null;
  readonly winners: boolean;
  readonly candidacyIds: ReadonlyArray<string>;
}

export interface ReportEntry {
  readonly candidacyId: string;
  readonly constituency: string;
  readonly listedName: string;
  readonly outcome: "stored" | "no_affidavit" | "wrong_form" | "failed";
  readonly portalAffidavitId?: string;
  readonly affidavitsOnProfile?: number;
  readonly counterAffidavits?: number;
  readonly pages?: number;
  readonly pdfKind?: PdfKind;
  readonly scannedPages?: number;
  readonly textLayer?: Form26Reading["textLayer"];
  readonly read?: ReadonlyArray<string>;
  readonly problems: ReadonlyArray<string>;
}

const toImportError = (error: { readonly message: string }) =>
  new AffidavitImportError({ message: error.message });

const fetchFromEci = (
  namespace: string,
  url: string,
  options: {
    readonly extension: string;
    readonly refresh: boolean;
    readonly accept: string;
    readonly cacheKey?: string;
  },
) =>
  cachedFetch(namespace, url, {
    ...options,
    cacheRoot: affidavitCacheRoot,
    userAgent: USER_AGENT,
  }).pipe(
    Effect.tap(({ fromCache }) => (fromCache ? Effect.void : Effect.sleep(PAUSE))),
    Effect.mapError(toImportError),
  );

const fieldsRead = (reading: Form26Reading): string[] => [
  ...(reading.assets === null ? [] : ["assets"]),
  ...(reading.liabilities === null ? [] : ["liabilities"]),
  ...(reading.education === null ? [] : ["education"]),
  ...(reading.criminalCases.status === "none_declared" ? ["criminal_cases"] : []),
];

const archivePdf = (bytes: Uint8Array) =>
  Effect.gen(function* () {
    const storage = yield* ObjectStorage;
    const sha256 = sha256Of(bytes);
    const storageKey = `affidavits/eci/${sha256}.pdf`;
    if (!(yield* storage.exists(storageKey))) {
      yield* storage.put({ key: storageKey, body: bytes, contentType: "application/pdf", sha256 });
    }
    return { sha256, storageKey };
  }).pipe(
    Effect.mapError(
      (error) =>
        new AffidavitImportError({
          message: `archive ${error.key} failed: ${String(error.cause)}`,
        }),
    ),
  );

interface Target {
  readonly candidacyId: string;
  readonly profileUrl: string;
  readonly listedName: string;
  readonly listedConstituency: string;
  readonly existingSha256: string | null;
  readonly existingAffidavitId: string | null;
}

const isWrongForm = (target: Target): boolean =>
  target.existingSha256 !== null &&
  isAnotherPersonsForm(target.existingSha256, target.existingAffidavitId);

const readProfile = (
  election: (typeof ECI_AFFIDAVIT_ELECTIONS)[number],
  profileUrl: string,
  refresh: boolean,
) =>
  fetchFromEci(`profiles/${election.eciElection}`, profileUrl, {
    extension: ".html",
    refresh,
    accept: "text/html",
  }).pipe(Effect.map(({ bytes }) => parseProfilePage(new TextDecoder().decode(bytes))));

const documentIdentity = (
  election: (typeof ECI_AFFIDAVIT_ELECTIONS)[number],
  target: Pick<Target, "listedName" | "listedConstituency" | "profileUrl">,
  affidavit: ProfileAffidavit,
) => ({
  title: `Form 26 affidavit of ${target.listedName}, ${target.listedConstituency} (${election.electionId})`,
  landingUrl: target.profileUrl,
  downloadUrl: affidavit.pdfUrl,
  fileName: `eci-affidavit-${election.eciElection}-${affidavit.affidavitId}.pdf`,
});

const removeWrongForm = (
  election: (typeof ECI_AFFIDAVIT_ELECTIONS)[number],
  candidacyId: string,
  sha256: string,
) =>
  Effect.gen(function* () {
    const db = yield* Database;
    yield* db
      .delete(t.affidavit)
      .where(
        and(
          eq(t.affidavit.candidacyId, candidacyId),
          inArray(
            t.affidavit.sourceDocumentId,
            db
              .select({ id: t.sourceDocument.id })
              .from(t.sourceDocument)
              .where(eq(t.sourceDocument.sha256, sha256)),
          ),
        ),
      );
    const [owner] = yield* db
      .select({
        documentId: t.affidavit.sourceDocumentId,
        affidavitId: t.affidavit.portalAffidavitId,
        profileUrl: t.eciAffidavitEntry.profileUrl,
        listedName: t.eciAffidavitEntry.listedName,
        listedConstituency: t.eciAffidavitEntry.listedConstituency,
      })
      .from(t.affidavit)
      .innerJoin(t.sourceDocument, eq(t.sourceDocument.id, t.affidavit.sourceDocumentId))
      .innerJoin(t.eciAffidavitEntry, eq(t.eciAffidavitEntry.candidacyId, t.affidavit.candidacyId))
      .where(eq(t.sourceDocument.sha256, sha256));
    if (owner === undefined || isAnotherPersonsForm(sha256, owner.affidavitId)) return;
    const profile = yield* readProfile(election, owner.profileUrl, false);
    const affidavit = profile.affidavits.find(
      ({ affidavitId }) => affidavitId === owner.affidavitId,
    );
    if (affidavit === undefined) {
      return yield* new AffidavitImportError({
        message: `the profile of ${owner.listedName} no longer links affidavit ${owner.affidavitId}`,
      });
    }
    yield* db
      .update(t.sourceDocument)
      .set(documentIdentity(election, owner, affidavit))
      .where(eq(t.sourceDocument.id, owner.documentId));
  });

const importOne = (
  election: (typeof ECI_AFFIDAVIT_ELECTIONS)[number],
  target: Target,
  options: ImportOptions,
) =>
  Effect.gen(function* () {
    const db = yield* Database;
    const base = {
      candidacyId: target.candidacyId,
      constituency: target.listedConstituency,
      listedName: target.listedName,
    };
    if (target.existingSha256 !== null && isWrongForm(target)) {
      yield* removeWrongForm(election, target.candidacyId, target.existingSha256);
    }
    const page = yield* readProfile(election, target.profileUrl, options.refresh);
    const chosen = latestAffidavit(page.affidavits);
    if (chosen === null) {
      return {
        ...base,
        outcome: "no_affidavit",
        counterAffidavits: page.counterAffidavits,
        problems: ["the profile page links no affidavit PDF"],
      } satisfies ReportEntry;
    }
    const pdf = yield* fetchFromEci(`pdf/${election.eciElection}`, chosen.pdfUrl, {
      extension: ".pdf",
      refresh: options.refresh,
      accept: "application/pdf",
      cacheKey: `${election.eciElection}/${chosen.affidavitId}`,
    });
    if (!looksLikePdf(pdf.bytes)) {
      return yield* new AffidavitImportError({
        message: `affidavit ${chosen.affidavitId} is not a PDF (rerun with --refresh)`,
      });
    }
    const sha256 = sha256Of(pdf.bytes);
    if (isAnotherPersonsForm(sha256, chosen.affidavitId)) {
      yield* removeWrongForm(election, target.candidacyId, sha256);
      return {
        ...base,
        outcome: "wrong_form",
        portalAffidavitId: chosen.affidavitId,
        problems: ["the portal serves another person's form for this candidate"],
      } satisfies ReportEntry;
    }
    const archived = yield* archivePdf(pdf.bytes);
    const pages = yield* pdfPageTexts(pdf.bytes).pipe(Effect.mapError(toImportError));
    const scannedPages = yield* pdfScannedPageCount(pdf.bytes).pipe(Effect.mapError(toImportError));
    const reading = readAffidavitPdf(pages, scannedPages);
    const retrievedAt = new Date();

    yield* db.transaction((tx) =>
      Effect.gen(function* () {
        const documentFields = {
          publisher: PUBLISHER,
          ...documentIdentity(election, target, chosen),
          mediaType: "application/pdf",
          byteSize: pdf.bytes.byteLength,
          storageKey: archived.storageKey,
          licenceNote: LICENCE_NOTE,
          retrievedAt,
        };
        const [document] = yield* tx
          .insert(t.sourceDocument)
          .values({ ...documentFields, sha256: archived.sha256 })
          .onConflictDoUpdate({ target: t.sourceDocument.sha256, set: documentFields })
          .returning({ id: t.sourceDocument.id });
        if (document === undefined) {
          return yield* new AffidavitImportError({
            message: "source document upsert returned no row",
          });
        }
        yield* tx
          .delete(t.affidavit)
          .where(
            and(eq(t.affidavit.candidacyId, target.candidacyId), eq(t.affidavit.origin, "parser")),
          );
        yield* tx.insert(t.affidavit).values({
          candidacyId: target.candidacyId,
          sourceDocumentId: document.id,
          portalAffidavitId: chosen.affidavitId,
          assetsRupees: reading.assets?.rupees ?? null,
          assetsPage: reading.assets?.page ?? null,
          liabilitiesRupees: reading.liabilities?.rupees ?? null,
          liabilitiesPage: reading.liabilities?.page ?? null,
          education: reading.education?.text ?? null,
          educationPage: reading.education?.page ?? null,
          criminalCasesStatus: reading.criminalCases.status,
          criminalCasesPage:
            reading.criminalCases.status === "none_declared" ? reading.criminalCases.page : null,
          origin: "parser",
          reviewStatus: "unreviewed",
          updatedAt: retrievedAt,
        });
      }),
    );

    return {
      ...base,
      outcome: "stored",
      portalAffidavitId: chosen.affidavitId,
      affidavitsOnProfile: page.affidavits.length,
      counterAffidavits: page.counterAffidavits,
      pages: reading.pageCount,
      pdfKind: reading.pdfKind,
      scannedPages,
      textLayer: reading.textLayer,
      read: fieldsRead(reading),
      problems: reading.problems,
    } satisfies ReportEntry;
  });

const loadTargets = (electionId: string) =>
  Effect.gen(function* () {
    const db = yield* Database;
    const rows = yield* db
      .select({
        candidacyId: t.eciAffidavitEntry.candidacyId,
        profileUrl: t.eciAffidavitEntry.profileUrl,
        listedName: t.eciAffidavitEntry.listedName,
        listedConstituency: t.eciAffidavitEntry.listedConstituency,
        isWinner: t.candidacy.isWinner,
        existingOrigin: t.affidavit.origin,
        existingReview: t.affidavit.reviewStatus,
        existingAffidavitId: t.affidavit.portalAffidavitId,
        existingSha256: t.sourceDocument.sha256,
      })
      .from(t.eciAffidavitEntry)
      .innerJoin(t.candidacy, eq(t.candidacy.id, t.eciAffidavitEntry.candidacyId))
      .leftJoin(t.affidavit, eq(t.affidavit.candidacyId, t.candidacy.id))
      .leftJoin(t.sourceDocument, eq(t.sourceDocument.id, t.affidavit.sourceDocumentId))
      .where(eq(t.candidacy.electionId, electionId))
      .orderBy(t.eciAffidavitEntry.listedConstituency, t.eciAffidavitEntry.listedName);
    return rows;
  });

export const coverage = (electionId: string) =>
  Effect.gen(function* () {
    const db = yield* Database;
    const inElection = inArray(
      t.affidavit.candidacyId,
      db
        .select({ id: t.candidacy.id })
        .from(t.candidacy)
        .where(eq(t.candidacy.electionId, electionId)),
    );
    const countWhere = (condition: ReturnType<typeof and>) =>
      db
        .select({ n: count() })
        .from(t.affidavit)
        .where(and(inElection, condition))
        .pipe(Effect.map((rows) => rows[0]?.n ?? 0));
    return {
      affidavits: yield* countWhere(undefined),
      assets: yield* countWhere(isNotNull(t.affidavit.assetsRupees)),
      liabilities: yield* countWhere(isNotNull(t.affidavit.liabilitiesRupees)),
      education: yield* countWhere(isNotNull(t.affidavit.education)),
      criminalCasesNoneDeclared: yield* countWhere(
        eq(t.affidavit.criminalCasesStatus, "none_declared"),
      ),
      criminalCasesDeclared: yield* countWhere(eq(t.affidavit.criminalCasesStatus, "declared")),
      verified: yield* countWhere(eq(t.affidavit.reviewStatus, "verified")),
    };
  });

const sharedForms = (electionId: string) =>
  Effect.gen(function* () {
    const db = yield* Database;
    const rows = yield* db
      .select({
        affidavitIds: sql<string>`string_agg(${t.affidavit.portalAffidavitId}, ' and ' order by ${t.affidavit.portalAffidavitId})`,
      })
      .from(t.affidavit)
      .innerJoin(t.candidacy, eq(t.candidacy.id, t.affidavit.candidacyId))
      .where(eq(t.candidacy.electionId, electionId))
      .groupBy(t.affidavit.sourceDocumentId)
      .having(gt(count(), 1));
    return rows.map((row) => row.affidavitIds);
  });

const readPreviousReport = (file: string) =>
  Effect.tryPromise({
    try: async () => {
      const previous = JSON.parse(await readFile(file, "utf8")) as { entries?: ReportEntry[] };
      return previous.entries ?? [];
    },
    catch: () => null,
  }).pipe(Effect.orElseSucceed(() => [] as ReportEntry[]));

const sampleOrder = (candidacyId: string): string =>
  createHash("sha256").update(candidacyId).digest("hex");

export const importElection = (
  election: (typeof ECI_AFFIDAVIT_ELECTIONS)[number],
  options: ImportOptions,
) =>
  Effect.gen(function* () {
    const linked = yield* loadTargets(election.electionId);
    if (linked.length === 0) {
      return yield* new AffidavitImportError({
        message: `${election.electionId} has no ECI profile links; run photos:eci ${election.electionId} first`,
      });
    }
    const all = options.winners ? linked.filter((row) => row.isWinner) : linked;
    const isKept = (row: (typeof all)[number]) =>
      !isWrongForm(row) &&
      (row.existingOrigin === "staff" ||
        row.existingOrigin === "model" ||
        row.existingReview === "verified");
    const filledRowsKept = all.filter(isKept).length;
    const sampled =
      options.sample === null
        ? null
        : new Set(
            [...all]
              .sort((a, b) => sampleOrder(a.candidacyId).localeCompare(sampleOrder(b.candidacyId)))
              .slice(0, options.sample)
              .map((row) => row.candidacyId),
          );
    const todo = all.filter((row) => {
      if (sampled !== null && !sampled.has(row.candidacyId)) return false;
      if (options.candidacyIds.length > 0 && !options.candidacyIds.includes(row.candidacyId)) {
        return false;
      }
      if (row.existingOrigin === null || isWrongForm(row)) return true;
      if (isKept(row)) return false;
      return options.reparse;
    });
    const batch = options.limit === null ? todo : todo.slice(0, options.limit);
    yield* Effect.logInfo("ECI affidavit import", {
      electionId: election.electionId,
      profiles: all.length,
      toImport: todo.length,
      thisRun: batch.length,
      keptFilledRows: filledRowsKept,
    });

    let done = 0;
    const entries = yield* Effect.forEach(
      batch,
      (target) =>
        importOne(election, target, options).pipe(
          Effect.catchTag("AffidavitImportError", (error) =>
            Effect.succeed({
              candidacyId: target.candidacyId,
              constituency: target.listedConstituency,
              listedName: target.listedName,
              outcome: "failed",
              problems: [error.message],
            } satisfies ReportEntry),
          ),
          Effect.tap(() => {
            done += 1;
            return done % 25 === 0
              ? Effect.logInfo("ECI affidavits progress", { done, of: batch.length })
              : Effect.void;
          }),
        ),
      { concurrency: CONCURRENCY },
    );

    const reportFile = path.join(affidavitCacheRoot, `report-${election.electionId}.json`);
    const merged = new Map<string, ReportEntry>();
    for (const entry of yield* readPreviousReport(reportFile)) merged.set(entry.candidacyId, entry);
    for (const entry of entries) merged.set(entry.candidacyId, entry);
    const reported = [...merged.values()];
    const tally = (pick: (entry: ReportEntry) => string | undefined) => {
      const counts: Record<string, number> = {};
      for (const entry of reported) {
        const key = pick(entry);
        if (key !== undefined) counts[key] = (counts[key] ?? 0) + 1;
      }
      return counts;
    };
    const summary = {
      electionId: election.electionId,
      profiles: all.length,
      thisRun: entries.length,
      reported: reported.length,
      outcomes: tally((entry) => entry.outcome),
      pdfKinds: tally((entry) => entry.pdfKind),
      textLayers: tally((entry) => entry.textLayer),
      storedInDatabase: yield* coverage(election.electionId),
      sameFileForTwoCandidates: yield* sharedForms(election.electionId),
    };
    yield* Effect.tryPromise({
      try: async () => {
        await mkdir(affidavitCacheRoot, { recursive: true });
        await writeFile(reportFile, `${JSON.stringify({ summary, entries: reported }, null, 2)}\n`);
      },
      catch: (cause) =>
        new AffidavitImportError({ message: `could not write ${reportFile}: ${String(cause)}` }),
    });
    yield* Effect.logInfo("ECI affidavit import finished", { ...summary, reportFile });
    return summary;
  });

export const parseImportArgs = (args: ReadonlyArray<string>) => {
  const valueIndexes = new Set<number>();
  const valuesOf = (flag: string) =>
    args.flatMap((arg, index) => {
      if (arg !== flag) return [];
      const value = args[index + 1];
      if (value === undefined || value.startsWith("--")) throw new Error(`${flag} needs a value`);
      valueIndexes.add(index + 1);
      return [value];
    });
  const positive = (flag: string) => {
    const values = valuesOf(flag);
    const value = values.length === 0 ? null : Number(values[values.length - 1]);
    if (value !== null && (!Number.isInteger(value) || value < 1)) {
      throw new Error(`${flag} needs a positive whole number`);
    }
    return value;
  };
  const limitValue = positive("--limit");
  const sampleValue = positive("--sample");
  const candidacyIds = valuesOf("--candidacy");
  for (const id of candidacyIds) {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      throw new Error(`--candidacy needs a candidacy uuid, got ${id}`);
    }
  }
  const rest = args.filter((_, index) => !valueIndexes.has(index));
  rejectUnknownFlags(rest, [
    "--limit",
    "--sample",
    "--candidacy",
    "--winners",
    "--reparse",
    "--refresh",
  ]);
  const elections = pickElections(
    rest.filter((arg) => !arg.startsWith("-")),
    ECI_AFFIDAVIT_ELECTIONS,
  );
  return {
    elections,
    options: {
      refresh: args.includes("--refresh"),
      reparse: args.includes("--reparse"),
      limit: limitValue,
      sample: sampleValue,
      winners: args.includes("--winners"),
      candidacyIds,
    } satisfies ImportOptions,
  };
};

const main = ({ elections, options }: ReturnType<typeof parseImportArgs>) =>
  Effect.gen(function* () {
    yield* checkPoppler.pipe(Effect.mapError(toImportError));
    return yield* Effect.forEach(elections, (election) => importElection(election, options));
  });

export const USAGE = `Usage: pnpm --filter @team-republic/api affidavits:eci [election-id ...] [options]

Imports Form 26 affidavits from the ECI affidavit portal for the candidacies
that photos:eci matched to a portal profile. Each PDF is archived in object
storage and read locally with pdftotext. A figure that cannot be read reliably
stays null, with the reason in .cache/affidavits/report-<election>.json.
Re-runs skip candidacies already imported, so a long run can be resumed.

Options:
  --limit N           stop after N candidacies
  --sample N          import a fixed spread of N candidacies (ordered by a hash
                      of their id, so a rerun picks the same ones)
  --winners           import only the candidates who won
  --candidacy <uuid>  import only this candidacy (repeatable)
  --reparse           read the cached PDFs again (staff, model and verified rows are kept)
  --refresh           download the PDFs again
  -h, --help          show this help`;

if (import.meta.main) {
  const parsed = parseCli(USAGE, parseImportArgs);
  if (parsed !== null) {
    main(parsed).pipe(
      Effect.provide(Layer.mergeAll(DatabaseLive, ObjectStorageLive)),
      NodeRuntime.runMain,
    );
  }
}
