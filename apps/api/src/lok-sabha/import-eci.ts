import { NodeRuntime } from "@effect/platform-node";
import { Effect, Layer } from "effect";
import { parseCli, rejectUnknownFlags } from "../cli.ts";
import { DatabaseLive } from "../db/database.ts";
import {
  archive,
  assertRepoRoot,
  type DownloadedReport,
  downloadReports,
  parseSync,
  pick,
} from "../ingest/eci-files.ts";
import { PDF_MIME, STATE_NAME, XLSX_MIME } from "../ingest/elections.ts";
import { IngestError } from "../ingest/errors.ts";
import { nameKey } from "../ingest/party-identity.ts";
import { readPdfLines } from "../ingest/pdf-text.ts";
import { storeElection } from "../ingest/store.ts";
import { ObjectStorageLive } from "../storage/object-storage.ts";
import { assembleLokSabha } from "./assemble.ts";
import {
  LOK_SABHA_ELECTION,
  LOK_SABHA_ELECTION_IDS,
  LOK_SABHA_SEATS,
  OLD_LOK_SABHA_ELECTIONS,
  type OldFile,
  type OldLokSabhaElection,
} from "./election.ts";
import { read2009Reports } from "./read-2009.ts";
import { read2014To2019Reports } from "./read-2014-2019.ts";
import { read2024Reports } from "./read-2024.ts";
import { addIndexCard, readIndexCard } from "./read-index-card.ts";
import type { LokSabhaReports } from "./report-lines.ts";
import { readOnlySheet } from "./spreadsheet.ts";

const FIRST_ELECTION_WITH_NOTA = 2014;

const mediaTypeOf = (fileName: string): string => {
  if (/\.pdf$/i.test(fileName)) return PDF_MIME;
  return /\.xls$/i.test(fileName) ? "application/vnd.ms-excel" : XLSX_MIME;
};

const rowsOf = ({ report, bytes }: DownloadedReport) => readOnlySheet(bytes, report.fileName);

const pagesOf = ({ report, bytes }: DownloadedReport) => readPdfLines(bytes, report.fileName);

interface LokSabhaFiles {
  readonly parties: DownloadedReport;
  readonly results: DownloadedReport;
  readonly segments: DownloadedReport;
  readonly winners: DownloadedReport;
}

const storeLokSabha = (input: {
  readonly id: string;
  readonly year: number;
  readonly landingUrl: string;
  readonly nameEn: string;
  readonly files: LokSabhaFiles;
  readonly seatFiles: ReadonlyMap<number, DownloadedReport>;
  readonly reports: LokSabhaReports;
}) =>
  Effect.gen(function* () {
    const { id, year, landingUrl, nameEn, files, seatFiles, reports } = input;
    const { assembled, segments } = yield* parseSync(() =>
      assembleLokSabha(reports, LOK_SABHA_SEATS, year >= FIRST_ELECTION_WITH_NOTA),
    );
    const store = ({ report, bytes }: DownloadedReport) =>
      archive(id, report, bytes, mediaTypeOf(report.fileName));
    const resultsFile = yield* store(files.results);
    const partiesFile = yield* store(files.parties);
    const segmentsFile = yield* store(files.segments);
    const winnersFile = yield* store(files.winners);
    const storedSeatFiles = new Map(
      yield* Effect.forEach([...seatFiles], ([number, file]) =>
        store(file).pipe(Effect.map((stored) => [number, stored] as const)),
      ),
    );
    const stored = yield* storeElection({
      election: {
        id,
        house: "lok_sabha",
        kind: "general",
        year,
        termElectionId: null,
        landingUrl,
        nameEn,
      },
      files: [resultsFile, partiesFile, segmentsFile, winnersFile, ...storedSeatFiles.values()],
      resultsFile,
      partiesFile,
      assembled,
      segments: { file: segmentsFile, rows: segments },
      seatFiles: storedSeatFiles,
      partyFiles: new Map(
        reports.unlistedParties.flatMap(({ name }) =>
          [...storedSeatFiles.values()].map((file) => [nameKey(name), file] as const),
        ),
      ),
    });
    yield* Effect.logInfo("Lok Sabha results stored", {
      ...stored,
      assemblySegments: segments.length,
    });
    return stored;
  });

const import2024 = Effect.gen(function* () {
  const { id, year, landingUrl, listing, reports } = LOK_SABHA_ELECTION;
  const { electionName, downloaded } = yield* downloadReports(id, listing, Object.values(reports));
  const files = yield* parseSync(() => ({
    parties: pick(downloaded, reports.parties),
    winners: pick(downloaded, reports.winners),
    results: pick(downloaded, reports.results),
    segments: pick(downloaded, reports.segments),
  }));
  return yield* storeLokSabha({
    id,
    year,
    landingUrl,
    nameEn: electionName.replace(/\s*-\s*Statistical Reports$/, ""),
    files,
    seatFiles: new Map(),
    reports: yield* parseSync(() =>
      read2024Reports(
        {
          results: rowsOf(files.results),
          winners: rowsOf(files.winners),
          segments: rowsOf(files.segments),
          parties: rowsOf(files.parties),
        },
        STATE_NAME,
      ),
    ),
  });
});

const importOld = (election: OldLokSabhaElection) =>
  Effect.gen(function* () {
    const { id, year, landingUrl, nameEn } = election;
    const download = ({ listing, fileName }: OldFile) =>
      downloadReports(id, listing, [fileName], "file").pipe(
        Effect.flatMap(({ downloaded }) => parseSync(() => pick(downloaded, fileName))),
      );
    const files: LokSabhaFiles = {
      parties: yield* download(election.files.parties),
      winners: yield* download(election.files.winners),
      results: yield* download(election.files.results),
      segments: yield* download(election.files.segments),
    };
    if (election.layout === "2009") {
      const pages = yield* Effect.all({
        parties: pagesOf(files.parties),
        winners: pagesOf(files.winners),
        results: pagesOf(files.results),
        segments: pagesOf(files.segments),
      });
      return yield* storeLokSabha({
        id,
        year,
        landingUrl,
        nameEn,
        files,
        seatFiles: new Map(),
        reports: yield* parseSync(() => read2009Reports(pages, STATE_NAME)),
      });
    }

    const reports = yield* parseSync(() =>
      read2014To2019Reports(
        {
          results: rowsOf(files.results),
          winners: rowsOf(files.winners),
          segments: rowsOf(files.segments),
          parties: rowsOf(files.parties),
        },
        election,
        STATE_NAME,
      ),
    );
    if (election.files.indexCard === undefined) {
      return yield* storeLokSabha({
        id,
        year,
        landingUrl,
        nameEn,
        files,
        seatFiles: new Map(),
        reports,
      });
    }
    const cardFile = yield* download(election.files.indexCard);
    const cardPages = yield* pagesOf(cardFile);
    const card = yield* parseSync(() => readIndexCard(cardPages, STATE_NAME));
    return yield* storeLokSabha({
      id,
      year,
      landingUrl,
      nameEn,
      files,
      seatFiles: new Map([[card.seat.number, cardFile]]),
      reports: yield* parseSync(() => addIndexCard(reports, card)),
    });
  });

export const importLokSabha = (electionId: string) =>
  Effect.gen(function* () {
    yield* assertRepoRoot;
    if (electionId === LOK_SABHA_ELECTION.id) return yield* import2024;
    const election = OLD_LOK_SABHA_ELECTIONS.find((entry) => entry.id === electionId);
    if (election === undefined) {
      return yield* new IngestError({ message: `unknown Lok Sabha election ${electionId}` });
    }
    return yield* importOld(election);
  });

export const USAGE = `Usage: pnpm --filter @team-republic/api ingest:lok-sabha [election ...]

Stores Lok Sabha results of Tamil Nadu's ${LOK_SABHA_SEATS} constituencies, and how each Assembly
constituency inside them voted, from ECI's statistical reports. The reports of
an election are checked against each other first; any difference stores nothing
for that election. Re-running replaces it. Without arguments only the current
one (${LOK_SABHA_ELECTION.id}) is stored; run mps:check after that one.

Elections: ${LOK_SABHA_ELECTION_IDS.join(", ")}

Options:
  -h, --help  show this help`;

if (import.meta.main) {
  const parsed = parseCli(USAGE, (args) => {
    rejectUnknownFlags(args, []);
    const unknown = args.find((id) => !LOK_SABHA_ELECTION_IDS.includes(id));
    if (unknown !== undefined) throw new Error(`unknown Lok Sabha election ${unknown}`);
    return { ids: args.length === 0 ? [LOK_SABHA_ELECTION.id] : args };
  });
  if (parsed !== null) {
    Effect.forEach(parsed.ids, importLokSabha).pipe(
      Effect.provide(Layer.mergeAll(DatabaseLive, ObjectStorageLive)),
      NodeRuntime.runMain,
    );
  }
}
