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
import { ObjectStorageLive } from "../storage/object-storage.ts";
import { archiveCeoPages, fetchCeoPage, storeCeoDocuments, toIngestError } from "./ceo-pages.ts";
import { type AcDistrictEntry, combineAcLists, parseAcList } from "./parse-ac-list.ts";
import { correctTamilPage } from "./tamil-page-misprints.ts";

const PAGES = {
  en: "https://elections.tn.gov.in/ACwise_Gendercount_06012025.aspx",
  ta: "https://elections.tn.gov.in/ta/ACwise_Gendercount_06012025.aspx",
} as const;

const ROLL_DATE = "06/01/2025";
const LICENCE_NOTE =
  "AC-wise electors page published by the Chief Electoral Officer, Tamil Nadu on " +
  "elections.tn.gov.in. No explicit open licence. Only each AC's number, name, reservation " +
  "and district are stored. See data-sources.md.";

type Language = keyof typeof PAGES;

const fetchPage = (language: Language, refresh: boolean) =>
  Effect.gen(function* () {
    const url = PAGES[language];
    const { bytes, html } = yield* fetchCeoPage(url, refresh);
    const rows = yield* Effect.try({
      try: () => parseAcList(html),
      catch: (cause) => new IngestError({ message: `${url}: ${toIngestError(cause).message}` }),
    });
    return { language, url, bytes, rows };
  });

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

    const documents = yield* archiveCeoPages(
      [english, tamil].map((page) => ({
        url: page.url,
        bytes: page.bytes,
        title: `AC wise electors as on electoral roll ${ROLL_DATE} (${page.language === "en" ? "English" : "Tamil"})`,
        fileName: `tn-ceo-ac-electors-${ROLL_DATE.replaceAll("/", "")}-${page.language}.html`,
        licenceNote: LICENCE_NOTE,
      })),
    );

    yield* db.transaction((tx) =>
      Effect.gen(function* () {
        const [englishId, tamilId] = (yield* storeCeoDocuments(tx, documents)) as [string, string];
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
