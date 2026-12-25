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
import { LOK_SABHA_BYE_ELECTIONS } from "./bye-elections.ts";
import { CANDIDATE_SHEET, checkCandidateSheet, ELECTORS_SHEET } from "./check-candidate-sheet.ts";
import {
  LOK_SABHA_ELECTION,
  LOK_SABHA_ELECTION_IDS,
  LOK_SABHA_SEATS,
  OLD_LOK_SABHA_ELECTIONS,
  type OldFile,
  type OldLokSabhaElection,
  VOLUME_LOK_SABHA_ELECTIONS,
  type VolumeLokSabhaElection,
} from "./election.ts";
import { importLokSabhaByeElection } from "./import-bye-elections.ts";
import { read2009Reports } from "./read-2009.ts";
import { read2014To2019Reports } from "./read-2014-2019.ts";
import { read2024Reports } from "./read-2024.ts";
import { addIndexCard, readIndexCard } from "./read-index-card.ts";
import { readVolumes } from "./read-volumes.ts";
import type { LokSabhaReports } from "./report-lines.ts";
import { readNamedSheet, readOnlySheet } from "./spreadsheet.ts";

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
  readonly segments: DownloadedReport | null;
  readonly others: readonly DownloadedReport[];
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
      assembleLokSabha(
        reports,
        LOK_SABHA_SEATS,
        year >= FIRST_ELECTION_WITH_NOTA,
        files.segments !== null,
      ),
    );
    const store = ({ report, bytes }: DownloadedReport) =>
      archive(id, report, bytes, mediaTypeOf(report.fileName));
    const resultsFile = yield* store(files.results);
    const partiesFile = files.parties === files.results ? resultsFile : yield* store(files.parties);
    const segmentsFile = files.segments === null ? null : yield* store(files.segments);
    const otherFiles = yield* Effect.forEach(files.others, store);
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
      files: [
        ...new Set([
          resultsFile,
          partiesFile,
          ...(segmentsFile === null ? [] : [segmentsFile]),
          ...otherFiles,
          ...storedSeatFiles.values(),
        ]),
      ],
      resultsFile,
      partiesFile,
      assembled,
      ...(segmentsFile === null ? {} : { segments: { file: segmentsFile, rows: segments } }),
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
    files: { ...files, others: [files.winners] },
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

const downloadOldFile = (id: string, { listing, fileName }: OldFile) =>
  downloadReports(id, listing, [fileName], "file").pipe(
    Effect.flatMap(({ downloaded }) => parseSync(() => pick(downloaded, fileName))),
  );

const importOld = (election: OldLokSabhaElection) =>
  Effect.gen(function* () {
    const { id, year, landingUrl, nameEn } = election;
    const download = (file: OldFile) => downloadOldFile(id, file);
    const winners = yield* download(election.files.winners);
    const segments = yield* download(election.files.segments);
    const files: LokSabhaFiles = {
      parties: yield* download(election.files.parties),
      results: yield* download(election.files.results),
      segments,
      others: [winners],
    };
    if (election.layout === "2009") {
      const pages = yield* Effect.all({
        parties: pagesOf(files.parties),
        winners: pagesOf(winners),
        results: pagesOf(files.results),
        segments: pagesOf(segments),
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
          winners: rowsOf(winners),
          segments: rowsOf(segments),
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

const importVolumes = (election: VolumeLokSabhaElection) =>
  Effect.gen(function* () {
    const { id, year, landingUrl, nameEn, stateName } = election;
    const volumeOne = yield* downloadOldFile(id, election.files.volumeOne);
    const volumeTwo = yield* downloadOldFile(id, election.files.volumeTwo);
    const candidates =
      election.files.candidates === null
        ? null
        : yield* downloadOldFile(id, election.files.candidates);
    const one = yield* pagesOf(volumeOne);
    const two = yield* pagesOf(volumeTwo);
    const reports = yield* parseSync(() => {
      const read = readVolumes({ one, two }, election);
      if (candidates !== null) {
        const sheet = (name: string) =>
          readNamedSheet(candidates.bytes, candidates.report.fileName, name);
        checkCandidateSheet(
          read,
          { candidates: sheet(CANDIDATE_SHEET), electors: sheet(ELECTORS_SHEET) },
          stateName,
        );
      }
      return read;
    });
    return yield* storeLokSabha({
      id,
      year,
      landingUrl,
      nameEn,
      files: {
        parties: volumeOne,
        results: volumeOne,
        segments: null,
        others: [volumeTwo, ...(candidates === null ? [] : [candidates])],
      },
      seatFiles: new Map(),
      reports,
    });
  });

export const importLokSabha = (electionId: string) =>
  Effect.gen(function* () {
    yield* assertRepoRoot;
    if (electionId === LOK_SABHA_ELECTION.id) return yield* import2024;
    const bye = LOK_SABHA_BYE_ELECTIONS.find((entry) => entry.id === electionId);
    if (bye !== undefined) return yield* importLokSabhaByeElection(bye);
    const volumes = VOLUME_LOK_SABHA_ELECTIONS.find((entry) => entry.id === electionId);
    if (volumes !== undefined) return yield* importVolumes(volumes);
    const election = OLD_LOK_SABHA_ELECTIONS.find((entry) => entry.id === electionId);
    if (election === undefined) {
      return yield* new IngestError({ message: `unknown Lok Sabha election ${electionId}` });
    }
    return yield* importOld(election);
  });

const ALL_BYE_ELECTIONS = "bye-elections";

export const USAGE = `Usage: pnpm --filter @team-republic/api ingest:lok-sabha [election ...]

Stores Lok Sabha results of Tamil Nadu's ${LOK_SABHA_SEATS} constituencies, and how each Assembly
constituency inside them voted (from 2009 on), from ECI's statistical reports.
The reports of an election are checked against each other first; any difference
stores nothing for that election. Re-running replaces it. Without arguments only the current
one (${LOK_SABHA_ELECTION.id}) is stored; run mps:check after that one.

Elections: ${LOK_SABHA_ELECTION_IDS.join(", ")}
Bye-elections (store the general election before them first), all with ${ALL_BYE_ELECTIONS}:
  ${LOK_SABHA_BYE_ELECTIONS.map((election) => election.id).join(", ")}

Options:
  -h, --help  show this help`;

if (import.meta.main) {
  const parsed = parseCli(USAGE, (args) => {
    rejectUnknownFlags(args, []);
    const byeElectionIds = LOK_SABHA_BYE_ELECTIONS.map((election) => election.id);
    const ids = args.flatMap((id) => (id === ALL_BYE_ELECTIONS ? byeElectionIds : [id]));
    const unknown = ids.find(
      (id) => !LOK_SABHA_ELECTION_IDS.includes(id) && !byeElectionIds.includes(id),
    );
    if (unknown !== undefined) throw new Error(`unknown Lok Sabha election ${unknown}`);
    return { ids: ids.length === 0 ? [LOK_SABHA_ELECTION.id] : ids };
  });
  if (parsed !== null) {
    Effect.forEach(parsed.ids, importLokSabha).pipe(
      Effect.provide(Layer.mergeAll(DatabaseLive, ObjectStorageLive)),
      NodeRuntime.runMain,
    );
  }
}
