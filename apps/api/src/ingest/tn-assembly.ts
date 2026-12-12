import { createHash } from "node:crypto";
import { mkdir, readFile, rename, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { NodeRuntime } from "@effect/platform-node";
import { Effect, Layer } from "effect";
import { DatabaseLive } from "../db/database.ts";
import {
  ObjectStorage,
  ObjectStorageLive,
  type ObjectStorageError,
} from "../storage/object-storage.ts";
import {
  assembleByeElection,
  type PartyList,
  resolvePartyAbbreviation,
} from "./assemble-bye-election.ts";
import { type AssembledElection, assembleResults } from "./assemble.ts";
import { parseListing, type ListedReport } from "./eci-listing.ts";
import {
  byeElectionId,
  findTnAssemblyByeElection,
  findTnAssemblyElection,
  type ListingSource,
  TN_ASSEMBLY_BYE_ELECTIONS,
  TN_ASSEMBLY_ELECTIONS,
  type TnAssemblyByeElection,
  type TnAssemblyElection,
  PDF_MIME,
  type ReportTitles,
  USER_AGENT,
  XLSX_MIME,
} from "./elections.ts";
import { IngestError } from "./errors.ts";
import { loadWorkbook } from "./excel.ts";
import { parseByeElection } from "./parse-bye-election.ts";
import { parseReport2011 } from "./parse-pdf-2011.ts";
import { readPdfLines } from "./pdf-text.ts";
import { parseConstituencySummaries } from "./parse-constituency-summary.ts";
import { parseDetailedResults } from "./parse-detailed-results.ts";
import { parseParties } from "./parse-parties.ts";
import { parseWinners } from "./parse-winners.ts";
import { storeElection, type ArchivedSourceFile } from "./store.ts";

const repoRoot = fileURLToPath(new URL("../../../..", import.meta.url));
const cacheRoot = path.join(repoRoot, ".cache", "sources");

/** Per-election download index, so two elections may publish files with the same name. */
const cacheIndexPath = (electionId: string) => path.join(cacheRoot, `${electionId}.index.json`);

interface CacheIndex {
  readonly [fileName: string]: { readonly sha256: string; readonly byteSize: number };
}

const sha256Of = (bytes: Uint8Array): string => createHash("sha256").update(bytes).digest("hex");

const storageKeyFor = (electionId: string, sha256: string, fileName: string): string =>
  `eci/${electionId}/${sha256}/${fileName}`;

const errorText = (cause: unknown): string =>
  cause instanceof Error ? cause.message : String(cause);

const readCacheIndex = async (electionId: string): Promise<CacheIndex> => {
  try {
    const parsed: unknown = JSON.parse(await readFile(cacheIndexPath(electionId), "utf8"));
    if (typeof parsed !== "object" || parsed === null) return {};
    return parsed as CacheIndex;
  } catch {
    return {};
  }
};

const cachedBytes = async (fileName: string, index: CacheIndex): Promise<Uint8Array | null> => {
  const entry = index[fileName];
  if (entry === undefined || typeof entry.sha256 !== "string") return null;
  const filePath = path.join(cacheRoot, entry.sha256, fileName);
  try {
    const bytes = new Uint8Array(await readFile(filePath));
    if (sha256Of(bytes) === entry.sha256 && bytes.byteLength === entry.byteSize) return bytes;
  } catch {
    return null;
  }
  return null;
};

const writeCache = async (
  electionId: string,
  fileName: string,
  bytes: Uint8Array,
  index: CacheIndex,
): Promise<CacheIndex> => {
  const sha256 = sha256Of(bytes);
  const dest = path.join(cacheRoot, sha256, fileName);
  await mkdir(path.dirname(dest), { recursive: true });
  const partial = `${dest}.partial`;
  await writeFile(partial, bytes);
  await rename(partial, dest);
  const next: CacheIndex = { ...index, [fileName]: { sha256, byteSize: bytes.byteLength } };
  await writeFile(cacheIndexPath(electionId), `${JSON.stringify(next, null, 2)}\n`);
  return next;
};

const fetchJson = (url: string) =>
  Effect.tryPromise({
    try: async () => {
      const response = await fetch(url, {
        headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return (await response.json()) as unknown;
    },
    catch: (cause) =>
      new IngestError({ message: `ECI listing request failed: ${errorText(cause)}` }),
  });

const downloadFile = (electionId: string, report: ListedReport, index: CacheIndex) =>
  Effect.gen(function* () {
    const cached = yield* Effect.tryPromise({
      try: () => cachedBytes(report.fileName, index),
      catch: (cause) =>
        new IngestError({ message: `Cache read failed for ${report.fileName}: ${String(cause)}` }),
    });
    if (cached !== null) {
      yield* Effect.logInfo("Using cached ECI file", {
        file: report.fileName,
        bytes: cached.byteLength,
      });
      return { bytes: cached, index };
    }
    yield* Effect.logInfo("Downloading ECI file", { file: report.fileName });
    const bytes = yield* Effect.tryPromise({
      try: async () => {
        const response = await fetch(report.downloadUrl, {
          headers: { "User-Agent": USER_AGENT, Accept: "*/*" },
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return new Uint8Array(await response.arrayBuffer());
      },
      catch: (cause) =>
        new IngestError({
          message: `Download failed for ${report.fileName}: ${errorText(cause)}`,
        }),
    });
    const next = yield* Effect.tryPromise({
      try: async () => {
        await mkdir(cacheRoot, { recursive: true });
        return writeCache(electionId, report.fileName, bytes, index);
      },
      catch: (cause) =>
        new IngestError({ message: `Cache write failed for ${report.fileName}: ${String(cause)}` }),
    });
    return { bytes, index: next };
  });

const archive = (
  electionId: string,
  report: ListedReport,
  bytes: Uint8Array,
  mediaType: string = XLSX_MIME,
): Effect.Effect<ArchivedSourceFile, IngestError | ObjectStorageError, ObjectStorage> =>
  Effect.gen(function* () {
    const storage = yield* ObjectStorage;
    const sha256 = sha256Of(bytes);
    const storageKey = storageKeyFor(electionId, sha256, report.fileName);
    const exists = yield* storage.exists(storageKey);
    if (!exists) {
      yield* storage.put({ key: storageKey, body: bytes, contentType: mediaType, sha256 });
      yield* Effect.logInfo("Uploaded source file", { key: storageKey, bytes: bytes.byteLength });
    } else {
      yield* Effect.logInfo("Source file already in object storage", { key: storageKey });
    }
    return {
      title: report.title,
      fileName: report.fileName,
      downloadUrl: report.downloadUrl,
      mediaType,
      sha256,
      byteSize: bytes.byteLength,
      storageKey,
    };
  });

const parseSync = <A>(run: () => A) =>
  Effect.try({
    try: run,
    catch: (cause) =>
      cause instanceof IngestError ? cause : new IngestError({ message: errorText(cause) }),
  });

const assertRepoRoot = Effect.gen(function* () {
  const marker = path.join(repoRoot, "pnpm-workspace.yaml");
  const rootReady = yield* Effect.tryPromise({
    try: () => stat(marker),
    catch: () => new IngestError({ message: `Repo root not found at ${repoRoot}` }),
  });
  if (!rootReady.isFile())
    return yield* new IngestError({ message: `Repo root not found at ${repoRoot}` });
});

interface DownloadedReport {
  readonly report: ListedReport;
  readonly bytes: Uint8Array;
}

/**
 * Reads one ECI listing and downloads the XLSX reports with these titles, or
 * with `by: "file"` the files with these names (or reuses the local cache).
 * One the listing does not have is an error.
 */
const downloadReports = (
  electionId: string,
  listingSource: ListingSource,
  titles: readonly string[],
  by: "title" | "file" = "title",
) =>
  Effect.gen(function* () {
    const listingBody = yield* fetchJson(listingSource.url);
    const listing = yield* parseSync(() => parseListing(listingSource.kind, listingBody));
    let index = yield* Effect.tryPromise({
      try: () => readCacheIndex(electionId),
      catch: (cause) =>
        new IngestError({ message: `Could not read the download cache: ${String(cause)}` }),
    });
    const downloaded = new Map<string, DownloadedReport>();
    const listed = by === "title" ? listing.reports : listing.files;
    for (const title of titles) {
      if (by === "file" && listing.repeatedFileNames.has(title)) {
        return yield* new IngestError({
          message: `${electionId}: ECI listing has more than one file named ${JSON.stringify(title)}`,
        });
      }
      const report = listed.get(title);
      if (report === undefined) {
        return yield* new IngestError({
          message: `${electionId}: ECI listing has no ${by === "title" ? "XLSX report titled" : "file named"} ${JSON.stringify(title)} (found: ${[...listed.keys()].join(", ")})`,
        });
      }
      const result = yield* downloadFile(electionId, report, index);
      index = result.index;
      downloaded.set(title, { report, bytes: result.bytes });
    }
    return { electionName: listing.electionName, downloaded };
  });

const pick = (downloaded: ReadonlyMap<string, DownloadedReport>, title: string) => {
  const found = downloaded.get(title);
  if (found === undefined) throw new IngestError({ message: `report ${title} was not downloaded` });
  return found;
};

/**
 * Downloads one general election's ECI reports (or reuses the local cache),
 * validates them against each other, archives them in object storage, and
 * replaces that election's rows in the database.
 */
export const ingestTnAssemblyElection = (election: TnAssemblyElection) =>
  Effect.gen(function* () {
    yield* assertRepoRoot;
    const read =
      election.source.format === "xlsx"
        ? yield* readXlsxElection(election, election.source.reports)
        : yield* readPdfElection(election, election.source.fileName);
    yield* Effect.logInfo("Source files validated", {
      electionId: election.id,
      constituencies: read.assembled.constituencies.length,
      candidates: countCandidates(read.assembled),
      parties: read.assembled.parties.length,
    });
    const stored = yield* storeElection({
      election: {
        id: election.id,
        kind: "general",
        year: election.year,
        termElectionId: null,
        landingUrl: election.landingUrl,
        nameEn: read.electionName,
      },
      files: read.files,
      resultsFile: read.resultsFile,
      partiesFile: read.partiesFile,
      assembled: read.assembled,
    });
    yield* Effect.logInfo("Results stored", stored);
    return stored;
  });

/** The four XLSX reports (three when the summary is PDF only), checked against each other. */
const readXlsxElection = (election: TnAssemblyElection, titles: ReportTitles) =>
  Effect.gen(function* () {
    const { electionName, downloaded } = yield* downloadReports(
      election.id,
      election.listing,
      [titles.detailed, titles.parties, titles.winners, titles.summary].filter(
        (title): title is string => title !== null,
      ),
    );
    const detailed = yield* parseSync(() => pick(downloaded, titles.detailed));
    const parties = yield* parseSync(() => pick(downloaded, titles.parties));
    const winners = yield* parseSync(() => pick(downloaded, titles.winners));
    const summaryTitle = titles.summary;
    const summary =
      summaryTitle === null ? null : yield* parseSync(() => pick(downloaded, summaryTitle));

    const detailedBook = yield* loadWorkbook(detailed.bytes, detailed.report.fileName);
    const partiesBook = yield* loadWorkbook(parties.bytes, parties.report.fileName);
    const winnersBook = yield* loadWorkbook(winners.bytes, winners.report.fileName);
    const summaryBook =
      summary === null ? null : yield* loadWorkbook(summary.bytes, summary.report.fileName);
    const assembled = yield* parseSync(() =>
      assembleResults(
        {
          detailed: parseDetailedResults(detailedBook),
          parties: parseParties(partiesBook),
          winners: parseWinners(winnersBook),
          summaries: summaryBook === null ? null : parseConstituencySummaries(summaryBook),
        },
        election.knownGaps,
      ),
    );

    const resultsFile = yield* archive(election.id, detailed.report, detailed.bytes);
    const partiesFile = yield* archive(election.id, parties.report, parties.bytes);
    const files = [
      resultsFile,
      partiesFile,
      yield* archive(election.id, winners.report, winners.bytes),
    ];
    if (summary !== null) files.push(yield* archive(election.id, summary.report, summary.bytes));
    return { electionName, assembled, files, resultsFile, partiesFile };
  });

/**
 * The whole statistical report as one text PDF (2011): its Detailed Results,
 * successful candidates and parties sections, checked against each other.
 */
const readPdfElection = (election: TnAssemblyElection, fileName: string) =>
  Effect.gen(function* () {
    const { electionName, downloaded } = yield* downloadReports(
      election.id,
      election.listing,
      [fileName],
      "file",
    );
    const pdf = yield* parseSync(() => pick(downloaded, fileName));
    const pages = yield* readPdfLines(pdf.bytes, fileName);
    const assembled = yield* parseSync(() => {
      const report = parseReport2011(pages);
      return assembleResults({ ...report, summaries: null }, election.knownGaps);
    });
    const file = yield* archive(election.id, pdf.report, pdf.bytes, PDF_MIME);
    return { electionName, assembled, files: [file], resultsFile: file, partiesFile: file };
  });

const countCandidates = (assembled: AssembledElection) =>
  assembled.constituencies.reduce((sum, constituency) => sum + constituency.candidates.length, 0);

/**
 * The parties lists a bye-election's full party names are matched against:
 * the term election's list first, then the other configured general
 * elections, newest first. A later list is downloaded only while some party
 * name on the card is still unresolved, so a card the term list covers does
 * not depend on the other years' listings.
 */
const partyListsFor = (termElectionId: string, partyNames: readonly string[]) =>
  Effect.gen(function* () {
    const ordered = TN_ASSEMBLY_ELECTIONS.filter(
      (election) => election.source.format === "xlsx",
    ).sort(
      (left, right) =>
        Number(right.id === termElectionId) - Number(left.id === termElectionId) ||
        right.year - left.year,
    );
    if (ordered[0]?.id !== termElectionId) {
      return yield* new IngestError({
        message: `term election ${termElectionId} is not a configured general election`,
      });
    }
    const lists: PartyList[] = [];
    const unresolved = () =>
      partyNames.some((name) => resolvePartyAbbreviation(name, lists) === null);
    for (const election of ordered) {
      if (election.source.format !== "xlsx") continue;
      if (lists.length > 0 && !(yield* parseSync(unresolved))) break;
      const title = election.source.reports.parties;
      const { downloaded } = yield* downloadReports(election.id, election.listing, [title]);
      const parties = yield* parseSync(() => pick(downloaded, title));
      const book = yield* loadWorkbook(parties.bytes, parties.report.fileName);
      lists.push({ electionId: election.id, parties: yield* parseSync(() => parseParties(book)) });
    }
    return lists;
  });

/**
 * Downloads one bye-election index card, checks it, and replaces that
 * bye-election's rows. Its term election must be stored first.
 */
export const ingestTnAssemblyByeElection = (bye: TnAssemblyByeElection) =>
  Effect.gen(function* () {
    yield* assertRepoRoot;
    if (byeElectionId(bye.year, bye.month, bye.constituencyNumber) !== bye.id) {
      return yield* new IngestError({
        message: `${bye.id}: id must be ${byeElectionId(bye.year, bye.month, bye.constituencyNumber)}`,
      });
    }
    const { electionName, downloaded } = yield* downloadReports(bye.id, bye.listing, [bye.report]);
    const card = yield* parseSync(() => pick(downloaded, bye.report));
    const book = yield* loadWorkbook(card.bytes, card.report.fileName);
    const parsed = yield* parseSync(() => parseByeElection(book));
    const lists = yield* partyListsFor(
      bye.termElectionId,
      parsed.candidates.flatMap((candidate) =>
        candidate.partyName === null ? [] : [candidate.partyName],
      ),
    );
    const assembled = yield* parseSync(() => assembleByeElection(parsed, bye, lists));
    yield* Effect.logInfo("Index card validated", {
      electionId: bye.id,
      candidates: countCandidates(assembled),
      partiesByNameOnly: assembled.parties
        .filter((party) => party.abbreviation === null)
        .map((party) => party.nameEn),
    });

    const file = yield* archive(bye.id, card.report, card.bytes);
    const stored = yield* storeElection({
      election: {
        id: bye.id,
        kind: "bye",
        year: bye.year,
        termElectionId: bye.termElectionId,
        landingUrl: bye.landingUrl,
        nameEn: `${electionName}: ${parsed.number}-${parsed.name}`,
      },
      files: [file],
      resultsFile: file,
      partiesFile: file,
      assembled,
    });
    yield* Effect.logInfo("Results stored", stored);
    return stored;
  });

/**
 * Ingests the elections named by id (general `tn-ae-…` or bye `tn-be-…`), in
 * the order given. With no ids, ingests every configured general election
 * from oldest to newest, so the newest one ends up as the latest general
 * election, then every bye-election in poll order.
 */
export const ingestTnAssembly = (electionIds: readonly string[]) =>
  Effect.gen(function* () {
    type Job =
      | { readonly kind: "general"; readonly election: TnAssemblyElection }
      | { readonly kind: "bye"; readonly election: TnAssemblyByeElection };
    const jobs: Job[] = [];
    if (electionIds.length === 0) {
      for (const election of [...TN_ASSEMBLY_ELECTIONS].sort(
        (left, right) => left.year - right.year,
      )) {
        jobs.push({ kind: "general", election });
      }
      for (const election of [...TN_ASSEMBLY_BYE_ELECTIONS].sort((left, right) =>
        left.id.localeCompare(right.id),
      )) {
        jobs.push({ kind: "bye", election });
      }
    } else {
      for (const id of electionIds) {
        const general = findTnAssemblyElection(id);
        const bye = findTnAssemblyByeElection(id);
        if (general !== null) jobs.push({ kind: "general", election: general });
        else if (bye !== null) jobs.push({ kind: "bye", election: bye });
        else {
          return yield* new IngestError({
            message: `Unknown election ${JSON.stringify(id)}. Known: ${[...TN_ASSEMBLY_ELECTIONS, ...TN_ASSEMBLY_BYE_ELECTIONS].map((known) => known.id).join(", ")}`,
          });
        }
      }
    }
    return yield* Effect.forEach(jobs, (job) =>
      job.kind === "general"
        ? ingestTnAssemblyElection(job.election)
        : ingestTnAssemblyByeElection(job.election),
    );
  });

if (import.meta.main) {
  ingestTnAssembly(process.argv.slice(2)).pipe(
    Effect.provide(Layer.mergeAll(DatabaseLive, ObjectStorageLive)),
    NodeRuntime.runMain,
  );
}
