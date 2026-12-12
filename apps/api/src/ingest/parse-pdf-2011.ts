import { parseCount } from "./cell-value.ts";
import { splitReservationSuffix } from "./constituency-name.ts";
import { ingestFail } from "./errors.ts";
import type {
  ParsedCandidate,
  ParsedConstituencyResult,
  ParsedDetailedResults,
  ParsedTotal,
} from "./parse-detailed-results.ts";
import type { ParsedParty } from "./parse-parties.ts";
import type { ParsedWinner } from "./parse-winners.ts";
import { lineText, type PdfCell, type PdfLine, type PdfPage } from "./pdf-text.ts";

/**
 * The 2011 Tamil Nadu Assembly statistical report: one text PDF ("2011.pdf",
 * 354 pages, inspected 2026-11-30) holding every report that later years
 * publish as separate XLSX files. Three sections are read:
 *
 * - LIST OF PARTICIPATING POLITICAL PARTIES: "n ." | abbreviation | name,
 *   under section labels such as "NATIONAL PARTIES".
 * - LIST OF SUCCESSFUL CANDIDATES: serial | constituency | winner | sex |
 *   party, in no AC order and without AC numbers, in title case. A PARTY WISE
 *   SUMMARY block ends it.
 * - DETAILED RESULTS: per constituency a heading "Constituency <n>. <name>
 *   TOTAL ELECTORS : <n>", one line per candidate (rank | name | sex | age |
 *   category | party | general | postal | total | % of valid votes), and a
 *   "TURNOUT TOTAL:" line with the general, postal and total sums and the
 *   turnout as a % of electors. A name too long for its cell continues on
 *   the next line. The section ends with "GRAND TOTAL:".
 *
 * Every page repeats a running title, the section title, the column header
 * and "Page <n> of <m>"; those lines are skipped by exact text. Any other
 * line that is not one of the shapes above is an error.
 *
 * Checks made here, beyond what assembleResults checks: every candidate's %
 * equals total / turnout total, every turnout % equals turnout total /
 * electors (both to 2 decimals), ranks run 1, 2, 3, … with votes not
 * increasing, and serial numbers in the two lists run 1, 2, 3, ….
 *
 * There was no NOTA in 2011. Each figure cites its 1-based page in the file
 * and its line on that page.
 */

const TITLES = {
  parties: "LIST OF PARTICIPATING POLITICAL PARTIES",
  winners: "LIST OF SUCCESSFUL CANDIDATES",
  detailed: "DETAILED RESULTS",
} as const;

/** Every section title in the report, so a page is attributed to the right one. */
const ALL_TITLES = [
  TITLES.parties,
  "OTHER ABBREVIATIONS AND DESCRIPTIONS",
  "HIGHLIGHTS",
  TITLES.winners,
  "PERFORMANCE OF POLITICAL PARTIES",
  "CANDIDATE DATA SUMMARY",
  "ELECTORS DATA SUMMARY",
  "WOMEN CANDIDATES",
  "CONSTITUENCY DATA - SUMMARY",
  TITLES.detailed,
] as const;

type Section = (typeof ALL_TITLES)[number];

const RUNNING_TITLE =
  /^Election Commission of India- State Election, 2011 to the Legislative Assembly Of Tamil Nadu$/;
const PAGE_FOOTER = /^Page \d+ of \d+$/;

interface Located {
  readonly page: number;
  /** 1-based line on the page. */
  readonly line: number;
  readonly cells: readonly PdfCell[];
  readonly text: string;
}

/** The section a page starts, or null when it continues the previous one. */
const sectionOf = (page: PdfPage): Section | null => {
  const found = new Set<Section>();
  for (const line of page.lines) {
    const text = lineText(line).toUpperCase();
    for (const title of ALL_TITLES) if (text.endsWith(title)) found.add(title);
  }
  if (found.size > 1) {
    ingestFail(`page ${page.page}: more than one section title (${[...found].join(", ")})`);
  }
  return [...found][0] ?? null;
};

/** The lines of each section, in page order, with their location. */
export const splitSections = (pages: readonly PdfPage[]): ReadonlyMap<Section, Located[]> => {
  const sections = new Map<Section, Located[]>();
  let current: Section | null = null;
  for (const page of pages) {
    const started = sectionOf(page);
    if (started !== null) {
      if (sections.has(started) && started !== current) {
        ingestFail(`page ${page.page}: section ${started} starts a second time`);
      }
      current = started;
    }
    if (current === null) continue;
    const lines = sections.get(current) ?? [];
    page.lines.forEach((line: PdfLine, index) =>
      lines.push({ page: page.page, line: index + 1, cells: line.cells, text: lineText(line) }),
    );
    sections.set(current, lines);
  }
  return sections;
};

const sectionLines = (sections: ReadonlyMap<Section, Located[]>, title: Section) => {
  const lines = sections.get(title);
  if (lines === undefined || lines.length === 0) ingestFail(`2011 report: no ${title} section`);
  return lines;
};

const at = (line: Located) => `page ${line.page} line ${line.line}`;

/** Splits a line's cells into named columns by left edge. `bounds` are the left edges of columns 2…n. */
const columns = <K extends string>(
  line: Located,
  names: readonly K[],
  bounds: readonly number[],
): Record<K, string[]> => {
  const result = Object.fromEntries(names.map((name) => [name, [] as string[]])) as Record<
    K,
    string[]
  >;
  for (const cell of line.cells) {
    let index = 0;
    while (index < bounds.length && cell.x >= (bounds[index] ?? Number.POSITIVE_INFINITY)) index++;
    const name = names[index];
    if (name === undefined) ingestFail(`${at(line)}: a cell beyond the last column`);
    result[name].push(cell.text);
  }
  return result;
};

const single = (values: readonly string[], what: string, where: string): string => {
  const [value] = values;
  if (value === undefined || values.length !== 1) {
    ingestFail(
      `${where}: expected one ${what} cell, found ${values.length} (${values.join(" | ")})`,
    );
  }
  return value;
};

const optional = (values: readonly string[], what: string, where: string): string =>
  values.length === 0 ? "" : single(values, what, where);

/** A percentage printed with two decimals equals part / whole. */
const checkPercent = (printed: string, part: number, whole: number, where: string) => {
  if (!/^\d+\.\d{2}$/.test(printed))
    ingestFail(`${where}: ${JSON.stringify(printed)} is not a percentage`);
  if (whole === 0) ingestFail(`${where}: a percentage of zero`);
  const computed = (part / whole) * 100;
  if (Math.abs(computed - Number(printed)) > 0.005 + 1e-9) {
    ingestFail(`${where}: prints ${printed}%, ${part} / ${whole} is ${computed.toFixed(4)}%`);
  }
};

const PARTY_COLUMNS = ["serial", "abbreviation", "name"] as const;
const PARTY_BOUNDS = [120, 200] as const;
const PARTY_SECTION_LABEL = /^(?:[A-Z][A-Za-z() ]*PARTIES(?: - OTHER STATES)?|INDEPENDENTS)$/;
const PARTY_SERIAL = /^(\d+) \.$/;

/** LIST OF PARTICIPATING POLITICAL PARTIES. */
export const parseParties2011 = (lines: readonly Located[]): ParsedParty[] => {
  const parties: { abbreviation: string; name: string[]; page: number; line: number }[] = [];
  for (const line of lines) {
    const text = line.text;
    if (
      RUNNING_TITLE.test(text) ||
      PAGE_FOOTER.test(text) ||
      text.toUpperCase().endsWith(TITLES.parties) ||
      text === "PARTY TYPE ABBREVIATION PARTY" ||
      PARTY_SECTION_LABEL.test(text)
    ) {
      continue;
    }
    const where = at(line);
    const cells = columns(line, PARTY_COLUMNS, PARTY_BOUNDS);
    if (cells.serial.length === 0 && cells.abbreviation.length === 0 && cells.name.length > 0) {
      const previous = parties.at(-1);
      if (previous === undefined) ingestFail(`${where}: a name continuation before any party`);
      previous.name.push(...cells.name);
      continue;
    }
    const serial = PARTY_SERIAL.exec(single(cells.serial, "serial", where));
    if (serial === null) ingestFail(`${where}: unrecognised line ${JSON.stringify(text)}`);
    if (Number(serial[1]) !== parties.length + 1) {
      ingestFail(`${where}: serial ${serial[1]}, expected ${parties.length + 1}`);
    }
    if (cells.name.length === 0) ingestFail(`${where}: party name is blank`);
    parties.push({
      abbreviation: single(cells.abbreviation, "abbreviation", where),
      name: [...cells.name],
      page: line.page,
      line: line.line,
    });
  }
  if (parties.length === 0) ingestFail("2011 parties list: no party rows");
  const seen = new Set<string>();
  return parties.map((party) => {
    if (seen.has(party.abbreviation))
      ingestFail(`duplicate party abbreviation ${party.abbreviation}`);
    seen.add(party.abbreviation);
    return {
      abbreviation: party.abbreviation,
      name: party.name.join(" "),
      sourceSheet: TITLES.parties,
      sourceRow: party.line,
      sourcePage: party.page,
    };
  });
};

const WINNER_COLUMNS = ["serial", "constituency", "winner", "sex", "party"] as const;
const WINNER_BOUNDS = [110, 250, 430, 470] as const;

/** LIST OF SUCCESSFUL CANDIDATES, up to the PARTY WISE SUMMARY. */
export const parseWinners2011 = (lines: readonly Located[]): ParsedWinner[] => {
  const winners: ParsedWinner[] = [];
  for (const line of lines) {
    const text = line.text;
    if (text === "PARTY WISE SUMMARY") break;
    if (
      RUNNING_TITLE.test(text) ||
      PAGE_FOOTER.test(text) ||
      text === TITLES.winners ||
      text === "CONSTITUENCY WINNER SEX PARTY"
    ) {
      continue;
    }
    const where = at(line);
    const cells = columns(line, WINNER_COLUMNS, WINNER_BOUNDS);
    const serial = parseCount(single(cells.serial, "serial", where), `${where} serial`);
    if (serial !== winners.length + 1) {
      ingestFail(`${where}: serial ${serial}, expected ${winners.length + 1}`);
    }
    single(cells.sex, "sex", where);
    winners.push({
      constituencyNumber: null,
      constituencyName: splitReservationSuffix(cells.constituency.join(" ")).name,
      candidateName: cells.winner.join(" "),
      partyAbbreviation: single(cells.party, "party", where),
      totalVotes: null,
      runnerUp: null,
      margin: null,
      ignoreCase: true,
      sourceSheet: TITLES.winners,
      sourceRow: line.line,
    });
    if (cells.constituency.length === 0 || cells.winner.length === 0) {
      ingestFail(`${where}: constituency or winner is blank`);
    }
  }
  if (winners.length === 0) ingestFail("2011 successful candidates: no rows");
  return winners;
};

const CANDIDATE_COLUMNS = [
  "rank",
  "name",
  "sex",
  "age",
  "category",
  "party",
  "general",
  "postal",
  "total",
  "percent",
] as const;
const CANDIDATE_BOUNDS = [58, 200, 230, 258, 310, 385, 445, 490, 540] as const;

const HEADING = /^Constituency (\d+)\. (.+) TOTAL ELECTORS : (\d+)$/;
const TURNOUT = /^TURNOUT TOTAL: (\d+) (\d+) (\d+) (\d+\.\d{2})$/;
const GRAND_TOTAL = /^GRAND TOTAL: (\d+) (\d+) (\d+)$/;
const DETAILED_SKIP = new Set([
  TITLES.detailed,
  "VALID VOTES POLLED",
  "% VOTES",
  "CANDIDATE NAME SEX AGE CATEGORY PARTY GENERAL POSTAL TOTAL POLLED",
]);

interface OpenConstituency {
  readonly number: number;
  readonly printedName: string;
  readonly electors: number;
  readonly heading: Located;
  readonly candidates: (Omit<ParsedCandidate, "name"> & { name: string[]; percent: string })[];
}

/** DETAILED RESULTS. */
export const parseDetailed2011 = (lines: readonly Located[]): ParsedDetailedResults => {
  const constituencies: ParsedConstituencyResult[] = [];
  let open: OpenConstituency | null = null;
  let grandTotal: ParsedTotal | null = null;
  let lastWasCandidate = false;

  const close = (turnout: Located, match: RegExpExecArray) => {
    if (open === null) ingestFail(`${at(turnout)}: TURNOUT line outside a constituency`);
    const where = `AC ${open.number}`;
    if (open.candidates.length === 0) ingestFail(`${where}: no candidate lines`);
    const printedTotal: ParsedTotal = {
      generalVotes: Number(match[1]),
      postalVotes: Number(match[2]),
      totalVotes: Number(match[3]),
      sourceSheet: TITLES.detailed,
      sourceRow: turnout.line,
      sourcePage: turnout.page,
    };
    checkPercent(match[4] ?? "", printedTotal.totalVotes, open.electors, `${where} turnout`);
    open.candidates.forEach((candidate, index) => {
      const row = `${where} page ${candidate.sourcePage} line ${candidate.sourceRow}`;
      if (candidate.fileRank !== index + 1) {
        ingestFail(`${row}: rank ${candidate.fileRank}, expected ${index + 1}`);
      }
      const previous = open?.candidates[index - 1];
      if (previous !== undefined && previous.votes.totalVotes < candidate.votes.totalVotes) {
        ingestFail(`${row}: more votes than rank ${previous.fileRank}`);
      }
      checkPercent(candidate.percent, candidate.votes.totalVotes, printedTotal.totalVotes, row);
    });
    const { name, reservation } = splitReservationSuffix(open.printedName);
    constituencies.push({
      number: open.number,
      name,
      reservationSuffix: reservation,
      electors: open.electors,
      nota: null,
      heading: {
        sourceSheet: TITLES.detailed,
        sourceRow: open.heading.line,
        sourcePage: open.heading.page,
      },
      candidates: open.candidates.map(({ percent: _percent, name: parts, ...candidate }) => ({
        ...candidate,
        name: parts.join(" "),
      })),
      printedTotal,
    });
    open = null;
  };

  for (const line of lines) {
    const text = line.text;
    const where = at(line);
    if (RUNNING_TITLE.test(text) || PAGE_FOOTER.test(text) || DETAILED_SKIP.has(text)) continue;
    if (grandTotal !== null) ingestFail(`${where}: a line after GRAND TOTAL`);

    const heading = HEADING.exec(text);
    if (heading !== null) {
      if (open !== null) ingestFail(`${where}: AC ${open.number} has no TURNOUT line`);
      open = {
        number: Number(heading[1]),
        printedName: heading[2] ?? "",
        electors: Number(heading[3]),
        heading: line,
        candidates: [],
      };
      lastWasCandidate = false;
      continue;
    }
    const turnout = TURNOUT.exec(text);
    if (turnout !== null) {
      close(line, turnout);
      lastWasCandidate = false;
      continue;
    }
    const grand = GRAND_TOTAL.exec(text);
    if (grand !== null) {
      if (open !== null) ingestFail(`${where}: GRAND TOTAL inside AC ${open.number}`);
      grandTotal = {
        generalVotes: Number(grand[1]),
        postalVotes: Number(grand[2]),
        totalVotes: Number(grand[3]),
        sourceSheet: TITLES.detailed,
        sourceRow: line.line,
        sourcePage: line.page,
      };
      continue;
    }
    if (open === null) ingestFail(`${where}: unrecognised line ${JSON.stringify(text)}`);

    const cells = columns(line, CANDIDATE_COLUMNS, CANDIDATE_BOUNDS);
    const onlyName = CANDIDATE_COLUMNS.every(
      (column) => column === "name" || cells[column].length === 0,
    );
    if (onlyName) {
      const previous = open.candidates.at(-1);
      if (!lastWasCandidate || previous === undefined) {
        ingestFail(`${where}: name continuation ${JSON.stringify(text)} without a candidate above`);
      }
      previous.name.push(...cells.name);
      continue;
    }
    if (cells.name.length === 0) ingestFail(`${where}: candidate name is blank`);
    const general = parseCount(single(cells.general, "general votes", where), `${where} general`);
    const postal = parseCount(single(cells.postal, "postal votes", where), `${where} postal`);
    const total = parseCount(single(cells.total, "total votes", where), `${where} total`);
    const age = optional(cells.age, "age", where);
    const category = single(cells.category, "category", where);
    if (!/^(GEN|SC|ST)$/.test(category))
      ingestFail(`${where}: category ${JSON.stringify(category)}`);
    open.candidates.push({
      name: [...cells.name],
      fileRank: parseCount(single(cells.rank, "rank", where), `${where} rank`),
      sex: single(cells.sex, "sex", where),
      age: age === "" ? null : parseCount(age, `${where} age`),
      category,
      partyAbbreviation: single(cells.party, "party", where),
      // The 2011 report prints no symbol.
      symbol: null,
      votes: { generalVotes: general, postalVotes: postal, totalVotes: total },
      percent: single(cells.percent, "% votes", where),
      sourceSheet: TITLES.detailed,
      sourceRow: line.line,
      sourcePage: line.page,
    });
    lastWasCandidate = true;
  }
  if (open !== null)
    ingestFail(`AC ${(open as OpenConstituency).number}: section ended without a TURNOUT line`);
  if (grandTotal === null) ingestFail("2011 Detailed Results: no GRAND TOTAL line");
  return { sheet: TITLES.detailed, constituencies, grandTotal, adjourned: [] };
};

/** The three reports the importer reads from the 2011 PDF. */
export const parseReport2011 = (pages: readonly PdfPage[]) => {
  const sections = splitSections(pages);
  return {
    detailed: parseDetailed2011(sectionLines(sections, TITLES.detailed)),
    parties: parseParties2011(sectionLines(sections, TITLES.parties)),
    winners: parseWinners2011(sectionLines(sections, TITLES.winners)),
  };
};
