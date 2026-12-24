import path from "node:path";
import { NodeRuntime } from "@effect/platform-node";
import { and, eq, gte, isNotNull } from "drizzle-orm";
import { Effect, Layer } from "effect";
import { parseCli, rejectUnknownFlags } from "../cli.ts";
import { Database, DatabaseLive } from "../db/database.ts";
import * as t from "../db/schema.ts";
import {
  CONSTITUENCY_COUNT,
  FIRST_ELECTION_ON_2008_BOUNDARIES,
  STATE_CODE,
} from "../ingest/elections.ts";
import { IngestError } from "../ingest/errors.ts";
import { cachedFetch, repoRoot } from "../photos/fetch.ts";
import { sha256Of } from "../photos/store-photo.ts";
import { ObjectStorage, ObjectStorageLive } from "../storage/object-storage.ts";
import { type AcDistrictEntry, combineAcLists, parseAcList } from "./parse-ac-list.ts";
import { correctTamilPage } from "./tamil-page-misprints.ts";

const PAGES = {
  en: "https://elections.tn.gov.in/ACwise_Gendercount_06012025.aspx",
  ta: "https://elections.tn.gov.in/ta/ACwise_Gendercount_06012025.aspx",
} as const;

const ROLL_DATE = "06/01/2025";
const PUBLISHER = "Chief Electoral Officer, Tamil Nadu";
const LICENCE_NOTE =
  "AC-wise electors page published by the Chief Electoral Officer, Tamil Nadu on " +
  "elections.tn.gov.in. No explicit open licence. Only each AC's number, name, reservation " +
  "and district are stored. See data-sources.md.";
const USER_AGENT = "TeamRepublicDistrictImport/0.1";
const cacheRoot = path.join(repoRoot, ".cache", "districts");

type Language = keyof typeof PAGES;

const toIngestError = (cause: unknown) =>
  cause instanceof IngestError
    ? cause
    : new IngestError({ message: cause instanceof Error ? cause.message : String(cause) });

const fetchPage = (language: Language, refresh: boolean) =>
  Effect.gen(function* () {
    const url = PAGES[language];
    const { bytes, fromCache } = yield* cachedFetch("ceo", url, {
      extension: ".html",
      refresh,
      accept: "text/html",
      cacheRoot,
      userAgent: USER_AGENT,
    }).pipe(Effect.mapError(toIngestError));
    yield* Effect.logInfo(fromCache ? "Using cached CEO page" : "Downloaded CEO page", { url });
    const rows = yield* Effect.try({
      try: () => parseAcList(new TextDecoder("utf-8", { fatal: true }).decode(bytes)),
      catch: (cause) => new IngestError({ message: `${url}: ${toIngestError(cause).message}` }),
    });
    return { language, url, bytes, rows };
  });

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

const reservationMismatches = (entries: ReadonlyArray<AcDistrictEntry>) =>
  Effect.gen(function* () {
    const db = yield* Database;
    const byNumber = new Map(entries.map((entry) => [entry.acNumber, entry]));
    const stored = yield* db
      .select({
        electionId: t.election.id,
        number: t.constituency.number,
        reservation: t.constituency.reservation,
      })
      .from(t.constituency)
      .innerJoin(t.election, eq(t.election.id, t.constituency.electionId))
      .where(
        and(
          eq(t.election.stateCode, STATE_CODE),
          eq(t.election.house, "assembly"),
          gte(t.election.year, FIRST_ELECTION_ON_2008_BOUNDARIES),
          isNotNull(t.constituency.reservation),
        ),
      );
    const mismatches = stored
      .filter((row) => byNumber.get(row.number)?.reservation !== row.reservation)
      .map(
        (row) =>
          `${row.electionId} AC ${row.number}: results say ${row.reservation}, CEO says ${byNumber.get(row.number)?.reservation ?? "nothing"}`,
      );
    return { checked: stored.length, mismatches };
  });

export const importDistricts = (refresh: boolean) =>
  Effect.gen(function* () {
    const db = yield* Database;
    const english = yield* fetchPage("en", refresh);
    const tamil = yield* fetchPage("ta", refresh);
    const entries = yield* Effect.try({
      try: () => combineAcLists(english.rows, correctTamilPage(tamil.rows), CONSTITUENCY_COUNT),
      catch: toIngestError,
    });

    const { checked, mismatches } = yield* reservationMismatches(entries);
    if (mismatches.length > 0) {
      return yield* new IngestError({
        message: `reservation differs from stored results:\n${mismatches.join("\n")}`,
      });
    }

    const pages = [english, tamil];
    const archived = yield* Effect.forEach(pages, (page) => archive(page.bytes));
    const retrievedAt = new Date();

    yield* db.transaction((tx) =>
      Effect.gen(function* () {
        const documentIds: string[] = [];
        for (const [index, page] of pages.entries()) {
          const file = archived[index];
          if (file === undefined) {
            return yield* new IngestError({ message: `${page.url} was not archived` });
          }
          const fields = {
            publisher: PUBLISHER,
            title: `AC wise electors as on electoral roll ${ROLL_DATE} (${page.language === "en" ? "English" : "Tamil"})`,
            landingUrl: page.url,
            downloadUrl: page.url,
            fileName: `tn-ceo-ac-electors-${ROLL_DATE.replaceAll("/", "")}-${page.language}.html`,
            mediaType: "text/html",
            byteSize: page.bytes.byteLength,
            storageKey: file.storageKey,
            licenceNote: LICENCE_NOTE,
            retrievedAt,
          };
          const [document] = yield* tx
            .insert(t.sourceDocument)
            .values({ ...fields, sha256: file.sha256 })
            .onConflictDoUpdate({ target: t.sourceDocument.sha256, set: fields })
            .returning({ id: t.sourceDocument.id });
          if (document === undefined) {
            return yield* new IngestError({ message: "source document upsert returned no row" });
          }
          documentIds.push(document.id);
        }
        const [englishId, tamilId] = documentIds as [string, string];
        yield* tx.delete(t.acDistrict).where(eq(t.acDistrict.stateCode, STATE_CODE));
        yield* tx.insert(t.acDistrict).values(
          entries.map((entry) => ({
            stateCode: STATE_CODE,
            acNumber: entry.acNumber,
            fromElectionYear: FIRST_ELECTION_ON_2008_BOUNDARIES,
            acNameEn: entry.acNameEn,
            acNameTa: entry.acNameTa,
            reservation: entry.reservation,
            districtNumber: entry.districtNumber,
            districtEn: entry.districtEn,
            districtTa: entry.districtTa,
            sourceDocumentEnId: englishId,
            sourceDocumentTaId: tamilId,
            sourceRow: entry.serial,
          })),
        );
      }),
    );

    const summary = {
      acs: entries.length,
      districts: new Set(entries.map((entry) => entry.districtNumber)).size,
      storedConstituenciesChecked: checked,
    };
    yield* Effect.logInfo("Districts stored", summary);
    return summary;
  });

export const USAGE = `Usage: pnpm --filter @team-republic/api districts:tn [--refresh]

Stores the district of each of the 234 Tamil Nadu Assembly constituencies, as
the Chief Electoral Officer's AC-wise electors page lists them (electoral roll
of ${ROLL_DATE}, English and Tamil). Both pages are archived in object storage.
Every row's elector counts must add up, each district's total row must equal
its rows, the two pages must agree row for row, and every reservation stored
from the results reports (2011 on) must match. Elections from
${FIRST_ELECTION_ON_2008_BOUNDARIES} on show these districts. Re-running replaces them.

Options:
  --refresh   download the pages again
  -h, --help  show this help`;

if (import.meta.main) {
  const parsed = parseCli(USAGE, (args) => {
    rejectUnknownFlags(args, ["--refresh"]);
    if (args.some((arg) => !arg.startsWith("-")))
      throw new Error("districts:tn takes no arguments");
    return { refresh: args.includes("--refresh") };
  });
  if (parsed !== null) {
    importDistricts(parsed.refresh).pipe(
      Effect.provide(Layer.mergeAll(DatabaseLive, ObjectStorageLive)),
      NodeRuntime.runMain,
    );
  }
}
