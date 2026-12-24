import { NodeRuntime } from "@effect/platform-node";
import { Effect, Layer } from "effect";
import { parseCli, rejectUnknownFlags } from "../cli.ts";
import { DatabaseLive } from "../db/database.ts";
import { archive, assertRepoRoot, downloadReports, parseSync, pick } from "../ingest/eci-files.ts";
import { STATE_NAME, XLSX_MIME } from "../ingest/elections.ts";
import { storeElection } from "../ingest/store.ts";
import { ObjectStorageLive } from "../storage/object-storage.ts";
import { assembleLokSabha } from "./assemble.ts";
import { LOK_SABHA_ELECTION, LOK_SABHA_SEATS } from "./election.ts";
import {
  parsePartyLines,
  parseResultLines,
  parseSegmentLines,
  parseWinnerLines,
} from "./parse-reports.ts";
import { readOnlySheet } from "./spreadsheet.ts";

const XLS_MIME = "application/vnd.ms-excel";

export const importLokSabha = Effect.gen(function* () {
  yield* assertRepoRoot;
  const { id, year, landingUrl, listing, reports } = LOK_SABHA_ELECTION;
  const { electionName, downloaded } = yield* downloadReports(id, listing, Object.values(reports));
  const files = yield* parseSync(() => ({
    parties: pick(downloaded, reports.parties),
    winners: pick(downloaded, reports.winners),
    results: pick(downloaded, reports.results),
    segments: pick(downloaded, reports.segments),
  }));
  const { assembled, segments } = yield* parseSync(() => {
    const rowsOf = (file: (typeof files)["results"]) =>
      readOnlySheet(file.bytes, file.report.fileName);
    return assembleLokSabha(
      {
        results: parseResultLines(rowsOf(files.results), STATE_NAME),
        winners: parseWinnerLines(rowsOf(files.winners), STATE_NAME),
        segments: parseSegmentLines(rowsOf(files.segments), STATE_NAME),
        parties: parsePartyLines(rowsOf(files.parties)),
      },
      LOK_SABHA_SEATS,
    );
  });
  const store = ({ report, bytes }: (typeof files)["results"]) =>
    archive(id, report, bytes, report.fileName.endsWith(".xls") ? XLS_MIME : XLSX_MIME);
  const resultsFile = yield* store(files.results);
  const partiesFile = yield* store(files.parties);
  const segmentsFile = yield* store(files.segments);
  const winnersFile = yield* store(files.winners);
  const stored = yield* storeElection({
    election: {
      id,
      house: "lok_sabha",
      kind: "general",
      year,
      termElectionId: null,
      landingUrl,
      nameEn: electionName.replace(/\s*-\s*Statistical Reports$/, ""),
    },
    files: [resultsFile, partiesFile, segmentsFile, winnersFile],
    resultsFile,
    partiesFile,
    assembled,
    segments: { file: segmentsFile, rows: segments },
  });
  yield* Effect.logInfo("Lok Sabha results stored", {
    ...stored,
    assemblySegments: segments.length,
  });
  return stored;
});

export const USAGE = `Usage: pnpm --filter @team-republic/api ingest:lok-sabha

Stores the 2024 Lok Sabha results of Tamil Nadu's ${LOK_SABHA_SEATS} constituencies, and how each
Assembly constituency inside them voted, from ECI's statistical reports. The
four reports are checked against each other first; any difference stores
nothing. Re-running replaces the election. Run mps:check afterwards.

Options:
  -h, --help  show this help`;

if (import.meta.main) {
  const parsed = parseCli(USAGE, (args) => {
    rejectUnknownFlags(args, []);
    if (args.length > 0) throw new Error("ingest:lok-sabha takes no arguments");
    return {};
  });
  if (parsed !== null) {
    importLokSabha.pipe(
      Effect.provide(Layer.mergeAll(DatabaseLive, ObjectStorageLive)),
      NodeRuntime.runMain,
    );
  }
}
