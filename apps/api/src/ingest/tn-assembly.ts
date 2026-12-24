import { NodeRuntime } from "@effect/platform-node";
import { Effect, Layer } from "effect";
import { DatabaseLive } from "../db/database.ts";
import { ObjectStorageLive } from "../storage/object-storage.ts";
import {
  assembleByeElection,
  type PartyList,
  resolvePartyAbbreviation,
} from "./assemble-bye-election.ts";
import { type AssembledElection, assembleResults } from "./assemble.ts";
import { archive, assertRepoRoot, downloadReports, parseSync, pick } from "./eci-files.ts";
import {
  byeElectionId,
  findTnAssemblyByeElection,
  findTnAssemblyElection,
  TN_ASSEMBLY_BYE_ELECTIONS,
  TN_ASSEMBLY_ELECTIONS,
  type TnAssemblyByeElection,
  type TnAssemblyElection,
  PDF_MIME,
  type PdfSource,
  type ReportTitles,
} from "./elections.ts";
import { IngestError } from "./errors.ts";
import { loadWorkbook } from "./excel.ts";
import { parseByeElection } from "./parse-bye-election.ts";
import { parseReport1967To2001 } from "./parse-pdf-1967-2001.ts";
import { parseReport2006 } from "./parse-pdf-2006.ts";
import { parseReport2011 } from "./parse-pdf-2011.ts";
import { type PdfPage, readPdfLines } from "./pdf-text.ts";
import { parseConstituencySummaries } from "./parse-constituency-summary.ts";
import { parseDetailedResults } from "./parse-detailed-results.ts";
import { parseParties } from "./parse-parties.ts";
import { parseWinners } from "./parse-winners.ts";
import { storeElection } from "./store.ts";

export const ingestTnAssemblyElection = (election: TnAssemblyElection) =>
  Effect.gen(function* () {
    yield* assertRepoRoot;
    const read =
      election.source.format === "xlsx"
        ? yield* readXlsxElection(election, election.source.reports)
        : yield* readPdfElection(election, election.source);
    yield* Effect.logInfo("Source files validated", {
      electionId: election.id,
      constituencies: read.assembled.constituencies.length,
      candidates: countCandidates(read.assembled),
      parties: read.assembled.parties.length,
    });
    const stored = yield* storeElection({
      election: {
        id: election.id,
        house: "assembly",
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

const readReport = (pages: readonly PdfPage[], year: number, source: PdfSource) => {
  switch (source.layout) {
    case "1967-2001":
      return parseReport1967To2001(pages, year, source.misprints);
    case "2006":
      return parseReport2006(pages, source.misprints);
    case "2011":
      return parseReport2011(pages);
  }
};

const readPdfElection = (election: TnAssemblyElection, source: PdfSource) =>
  Effect.gen(function* () {
    const { fileName } = source;
    const { electionName, downloaded } = yield* downloadReports(
      election.id,
      election.listing,
      [fileName],
      "file",
    );
    const pdf = yield* parseSync(() => pick(downloaded, fileName));
    const pages = yield* readPdfLines(pdf.bytes, fileName);
    const assembled = yield* parseSync(() => {
      const report = readReport(pages, election.year, source);
      return assembleResults({ ...report, summaries: null }, election.knownGaps);
    });
    const file = yield* archive(election.id, pdf.report, pdf.bytes, PDF_MIME);
    return { electionName, assembled, files: [file], resultsFile: file, partiesFile: file };
  });

const countCandidates = (assembled: AssembledElection) =>
  assembled.constituencies.reduce((sum, constituency) => sum + constituency.candidates.length, 0);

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
        house: "assembly",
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
