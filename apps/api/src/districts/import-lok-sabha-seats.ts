import { NodeRuntime } from "@effect/platform-node";
import { and, eq, gte } from "drizzle-orm";
import { Effect, Layer } from "effect";
import { parseCli, rejectUnknownFlags } from "../cli.ts";
import { Database, DatabaseLive } from "../db/database.ts";
import * as t from "../db/schema.ts";
import { CONSTITUENCY_COUNT, STATE_CODE } from "../ingest/elections.ts";
import { IngestError } from "../ingest/errors.ts";
import {
  FIRST_LOK_SABHA_ELECTION_ON_2008_BOUNDARIES,
  LOK_SABHA_SEATS,
} from "../lok-sabha/election.ts";
import { ObjectStorageLive } from "../storage/object-storage.ts";
import { archiveCeoPages, fetchCeoPage, storeCeoDocuments, toIngestError } from "./ceo-pages.ts";
import { withSiteSpellings } from "./lok-sabha-seat-spellings.ts";
import {
  combineLokSabhaSeats,
  type LokSabhaSeatEntry,
  parseLokSabhaSeats,
} from "./parse-lok-sabha-seats.ts";
import { tamilSeatName } from "./tamil-seat-name.ts";

const PAGES = {
  en: "https://elections.tn.gov.in/PCWiseElectorate_26032019.aspx",
  ta: "https://elections.tn.gov.in/ta/PCWiseElectorate_26032019.aspx",
} as const;

const ROLL_DATE = "26/03/2019";
const LICENCE_NOTE =
  "PC-wise electors page published by the Chief Electoral Officer, Tamil Nadu on " +
  "elections.tn.gov.in. No explicit open licence. Only each Lok Sabha constituency's number, " +
  "name and reservation are stored. See data-sources.md.";

type Language = keyof typeof PAGES;

const fetchPage = (language: Language, refresh: boolean) =>
  Effect.gen(function* () {
    const url = PAGES[language];
    const { bytes, html } = yield* fetchCeoPage(url, refresh);
    const seats = yield* Effect.try({
      try: () => parseLokSabhaSeats(html),
      catch: (cause) => new IngestError({ message: `${url}: ${toIngestError(cause).message}` }),
    });
    return { language, url, bytes, seats };
  });

const sitePlaces = Effect.gen(function* () {
  const db = yield* Database;
  const rows = yield* db.select().from(t.acDistrict).where(eq(t.acDistrict.stateCode, STATE_CODE));
  if (rows.length === 0) {
    return yield* new IngestError({ message: "no Assembly seat names stored: run districts:tn" });
  }
  return rows.flatMap((row) => [
    { en: tamilSeatName(row.acNameEn), ta: tamilSeatName(row.acNameTa) },
    { en: row.districtEn, ta: row.districtTa },
  ]);
});

const resultMismatches = (entries: ReadonlyArray<LokSabhaSeatEntry>) =>
  Effect.gen(function* () {
    const db = yield* Database;
    const byNumber = new Map(entries.map((entry) => [entry.number, entry]));
    const stored = yield* db
      .select({
        electionId: t.election.id,
        number: t.constituency.number,
        reservation: t.constituency.reservation,
        acNumber: t.assemblySegment.acNumber,
      })
      .from(t.constituency)
      .innerJoin(t.election, eq(t.election.id, t.constituency.electionId))
      .innerJoin(t.assemblySegment, eq(t.assemblySegment.constituencyId, t.constituency.id))
      .where(
        and(
          eq(t.election.stateCode, STATE_CODE),
          eq(t.election.house, "lok_sabha"),
          gte(t.election.year, FIRST_LOK_SABHA_ELECTION_ON_2008_BOUNDARIES),
        ),
      );
    if (stored.length === 0) {
      return yield* new IngestError({
        message: "no Lok Sabha results stored to check against: run ingest:lok-sabha",
      });
    }
    const mismatches = stored
      .filter((row) => {
        const entry = byNumber.get(row.number);
        return (
          entry === undefined ||
          !entry.acNumbers.includes(row.acNumber) ||
          (row.reservation !== null && row.reservation !== entry.reservation)
        );
      })
      .map(
        (row) =>
          `${row.electionId} seat ${row.number} (${row.reservation}), Assembly seat ${row.acNumber}`,
      );
    return { checked: stored.length, mismatches };
  });

export const importLokSabhaSeats = (refresh: boolean) =>
  Effect.gen(function* () {
    const db = yield* Database;
    const english = yield* fetchPage("en", refresh);
    const tamil = yield* fetchPage("ta", refresh);
    const places = yield* sitePlaces;
    const entries = yield* Effect.try({
      try: () =>
        withSiteSpellings(
          combineLokSabhaSeats(english.seats, tamil.seats, {
            seats: LOK_SABHA_SEATS,
            acs: CONSTITUENCY_COUNT,
          }),
          places,
        ),
      catch: toIngestError,
    });

    const { checked, mismatches } = yield* resultMismatches(entries);
    if (mismatches.length > 0) {
      return yield* new IngestError({
        message: `the pages differ from the stored results:\n${mismatches.join("\n")}`,
      });
    }

    const documents = yield* archiveCeoPages(
      [english, tamil].map((page) => ({
        url: page.url,
        bytes: page.bytes,
        title: `PC wise electors as on electoral roll ${ROLL_DATE} (${page.language === "en" ? "English" : "Tamil"})`,
        fileName: `tn-ceo-pc-electors-${ROLL_DATE.replaceAll("/", "")}-${page.language}.html`,
        licenceNote: LICENCE_NOTE,
      })),
    );

    yield* db.transaction((tx) =>
      Effect.gen(function* () {
        const [englishId, tamilId] = (yield* storeCeoDocuments(tx, documents)) as [string, string];
        yield* tx.delete(t.lokSabhaSeatName).where(eq(t.lokSabhaSeatName.stateCode, STATE_CODE));
        yield* tx.insert(t.lokSabhaSeatName).values(
          entries.map((entry) => ({
            stateCode: STATE_CODE,
            number: entry.number,
            fromElectionYear: FIRST_LOK_SABHA_ELECTION_ON_2008_BOUNDARIES,
            nameEn: entry.nameEn,
            nameTa: entry.nameTa,
            reservation: entry.reservation,
            sourceDocumentEnId: englishId,
            sourceDocumentTaId: tamilId,
          })),
        );
      }),
    );

    const summary = { seats: entries.length, storedSegmentsChecked: checked };
    yield* Effect.logInfo("Lok Sabha seat names stored", summary);
    return summary;
  });

export const USAGE = `Usage: pnpm --filter @team-republic/api lok-sabha-names:tn [--refresh]

Stores the Tamil name of each of the ${LOK_SABHA_SEATS} Lok Sabha constituencies, as the Chief
Electoral Officer's PC-wise electors page prints it (electoral roll of ${ROLL_DATE},
English and Tamil). Both pages are archived in object storage. Every count must
add up, the two pages must agree row for row, and the Assembly seats and
reservation of each constituency must match the stored results. Run it after
districts:tn and ingest:lok-sabha. Elections from ${FIRST_LOK_SABHA_ELECTION_ON_2008_BOUNDARIES} on show these names.
Re-running replaces them.

Options:
  --refresh   download the pages again
  -h, --help  show this help`;

if (import.meta.main) {
  const parsed = parseCli(USAGE, (args) => {
    rejectUnknownFlags(args, ["--refresh"]);
    if (args.some((arg) => !arg.startsWith("-")))
      throw new Error("lok-sabha-names:tn takes no arguments");
    return { refresh: args.includes("--refresh") };
  });
  if (parsed !== null) {
    importLokSabhaSeats(parsed.refresh).pipe(
      Effect.provide(Layer.mergeAll(DatabaseLive, ObjectStorageLive)),
      NodeRuntime.runMain,
    );
  }
}
