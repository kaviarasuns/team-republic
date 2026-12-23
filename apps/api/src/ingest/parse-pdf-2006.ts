import { splitReservationSuffix } from "./constituency-name.ts";
import type { Report2006Misprints } from "./elections.ts";
import { ingestFail } from "./errors.ts";
import type {
  ParsedCandidate,
  ParsedConstituencyResult,
  ParsedDetailedResults,
} from "./parse-detailed-results.ts";
import type { ParsedParty } from "./parse-parties.ts";
import type { ParsedWinner } from "./parse-winners.ts";
import { storedAbbreviation } from "./party-identity.ts";
import {
  at,
  checkMisprint,
  checkPercent,
  columns,
  expectNext,
  type Located,
  same,
  single,
  splitByTitle,
  unrecognised,
} from "./pdf-report.ts";
import {
  checkPerformance,
  parseParties,
  parsePerformance,
  parseWinners,
  toParsedWinner,
} from "./pdf-report-tables.ts";
import type { PdfPage } from "./pdf-text.ts";

const TITLES = {
  parties: "LIST OF PARTICIPATING POLITICAL PARTIES",
  winners: "LIST OF SUCCESSFUL CANDIDATES",
  performance: "PERFORMANCE OF POLITICAL PARTIES",
  summaries: "CONSTITUENCY DATA - SUMMARY",
  detailed: "DETAILED RESULTS",
} as const;

const ALL_TITLES = [
  TITLES.parties,
  "OTHER ABBREVIATIONS AND DESCRIPTION",
  "HIGHLIGHTS",
  TITLES.winners,
  TITLES.performance,
  "CANDIDATES DATA SUMMARY",
  "ELECTORS DATA SUMMARY",
  "FEMALE CANDIDATES",
  TITLES.summaries,
  TITLES.detailed,
] as const;

const RUNNING_TITLE =
  /^Election Commission of India ?[-,] ?State Elections?,? ?2006,? to the Legislative Assembly of Tamil Nadu$/i;
const PRINTED_PAGE_NUMBER = /^\d+$/;

const byPage = (lines: readonly Located[]): ReadonlyMap<number, readonly Located[]> => {
  const pages = new Map<number, Located[]>();
  for (const line of lines) pages.set(line.page, [...(pages.get(line.page) ?? []), line]);
  return pages;
};

const withoutPageFurniture = (lines: readonly Located[]): Located[] =>
  [...byPage(lines).values()].flatMap((page) =>
    page.filter(
      (line, index) =>
        !RUNNING_TITLE.test(line.text) &&
        !(index === page.length - 1 && PRINTED_PAGE_NUMBER.test(line.text)),
    ),
  );

const SUMMARY_HEADING = /^CONSTITUENCY (\d+) ?- ?(.+)$/;
const SUMMARY_GROUP = /^([IV]+(?:\(A\))?)\. [A-Z]/;
const SUMMARY_TURNOUT = /^III\(A\)\. POLLING PERCENTAGE (\S+)$/;
const SUMMARY_ITEM = /^(\d)\. ([A-Z ]+?(?: \(POSTAL\))?)((?: \d+)+)$/;
const PLACED = /^(WINNER|RUNNER-UP) (\S+) (.+) (\d+)$/;
const MARGIN = /^MARGIN (\d+) \( ?\d+\.\d+% of Total Valid Votes\)$/;

interface Placed {
  readonly party: string;
  readonly name: string;
  readonly votes: number;
}

interface SeatSummary {
  readonly number: number;
  readonly name: string;
  readonly page: number;
  readonly contested: number;
  readonly electors: number;
  readonly postalValid: number;
  readonly valid: number;
  readonly winner: Placed;
  readonly runnerUp: Placed;
  readonly margin: number;
}

const once = <K, V>(map: Map<K, V>, key: K, value: V, line: Located) => {
  if (map.has(key)) ingestFail(`${at(line)}: a second ${String(key)} line`);
  map.set(key, value);
};

const parseSummary = (
  heading: RegExpExecArray,
  lines: readonly Located[],
  page: number,
): SeatSummary => {
  const where = `page ${page}`;
  const figures = new Map<string, number>();
  const placed = new Map<string, Placed>();
  let group = "";
  let turnout: string | null = null;
  let margin: number | null = null;
  for (const line of lines) {
    turnout = SUMMARY_TURNOUT.exec(line.text)?.[1] ?? turnout;
    group = SUMMARY_GROUP.exec(line.text)?.[1] ?? group;
    const item = SUMMARY_ITEM.exec(line.text);
    if (item !== null) {
      const value = Number((item[3] ?? "").trim().split(" ").at(-1));
      once(figures, `${group}.${item[1]} ${item[2]}`, value, line);
    }
    const place = PLACED.exec(line.text);
    if (place !== null) {
      once(
        placed,
        place[1] ?? "",
        { party: place[2] ?? "", name: place[3] ?? "", votes: Number(place[4]) },
        line,
      );
    }
    const printedMargin = MARGIN.exec(line.text);
    if (printedMargin !== null) margin = Number(printedMargin[1]);
  }
  const need = <V>(map: ReadonlyMap<string, V>, key: string): V => {
    const value = map.get(key);
    if (value === undefined) ingestFail(`${where}: no ${key} line`);
    return value;
  };
  if (turnout === null) ingestFail(`${where}: no POLLING PERCENTAGE line`);
  if (margin === null) ingestFail(`${where}: no MARGIN line`);

  const electors = need(figures, "II.3 TOTAL");
  const voters = need(figures, "III.4 TOTAL");
  const postal = need(figures, "III.3 POSTAL");
  const rejectedPostal = need(figures, "IV.1 REJECTED VOTES (POSTAL)");
  const valid = need(figures, "IV.3 TOTAL VALID VOTES POLLED");
  const electorsAdded = need(figures, "II.1 GENERAL") + need(figures, "II.2 SERVICE");
  if (electorsAdded !== electors) {
    ingestFail(`${where}: electors add up to ${electorsAdded}, TOTAL prints ${electors}`);
  }
  const votersAdded = need(figures, "III.1 GENERAL") + need(figures, "III.2 PROXY") + postal;
  if (votersAdded !== voters) {
    ingestFail(`${where}: voters add up to ${votersAdded}, TOTAL prints ${voters}`);
  }
  const votes = rejectedPostal + need(figures, "IV.2 VOTES NOT RETREIVED FROM EVM") + valid;
  if (votes !== voters) ingestFail(`${where}: votes add up to ${votes} from ${voters} voters`);
  if (voters > electors) ingestFail(`${where}: ${voters} voters from ${electors} electors`);
  checkPercent(turnout, voters, electors, `${where} polling percentage`);
  return {
    number: Number(heading[1]),
    name: heading[2] ?? "",
    page,
    contested: need(figures, "I.4 CONTESTED"),
    electors,
    postalValid: postal - rejectedPostal,
    valid,
    winner: need(placed, "WINNER"),
    runnerUp: need(placed, "RUNNER-UP"),
    margin,
  };
};

const parseSummaries = (
  lines: readonly Located[],
  listedWithoutHeading: readonly number[],
): ReadonlyMap<number, SeatSummary> => {
  const summaries = new Map<number, SeatSummary>();
  const withoutHeading: number[] = [];
  for (const [page, pageLines] of byPage(lines)) {
    const [heading, second] = pageLines
      .map((line) => SUMMARY_HEADING.exec(line.text))
      .filter((match) => match !== null);
    if (heading === undefined) {
      withoutHeading.push(page);
      continue;
    }
    if (second !== undefined) ingestFail(`page ${page}: two constituency headings`);
    const summary = parseSummary(heading, pageLines, page);
    if (summaries.has(summary.number)) {
      ingestFail(`page ${page}: a second summary for AC ${summary.number}`);
    }
    summaries.set(summary.number, summary);
  }
  if (withoutHeading.join() !== listedWithoutHeading.join()) {
    ingestFail(
      `summary pages without a constituency heading are ${withoutHeading.join(", ") || "none"}, listed as ${listedWithoutHeading.join(", ") || "none"}`,
    );
  }
  return summaries;
};

const DETAILED_SKIP = new Set<string>([
  TITLES.detailed,
  "VALID VOTES POLLED",
  "No. CANDIDATE NAME SEX AGE CATEGORY PARTY GENERAL POSTAL TOTAL",
]);
const CANDIDATE_COLUMNS = [
  "name",
  "sex",
  "age",
  "category",
  "party",
  "general",
  "postal",
  "total",
] as const;
const CANDIDATE_BOUNDS = [236, 260, 284, 345, 400, 445, 485] as const;
const SEAT_HEADING = /^(\d+)\. (.+)$/;
const SEAT_TOTAL = /^TOTAL: (\d+) (\d+) (\d+)$/;
const RANKED_NAME = /^(\d+) \. (.+)$/;
const ROUNDED_POSTAL = /^\dE\+03$/;

type CandidateCells = Record<(typeof CANDIDATE_COLUMNS)[number], string[]>;

interface OpenCandidate {
  readonly at: Located;
  readonly cells: CandidateCells;
  readonly raisedName: readonly string[];
  readonly name: string[];
  readonly party: string[];
  readonly postal: string[];
}

interface Candidate {
  readonly rank: number;
  readonly name: string;
  readonly sex: string;
  readonly age: number;
  readonly category: string;
  readonly party: string;
  readonly general: number;
  readonly postal: number;
  readonly votes: number;
  readonly at: Located;
}

interface Seat {
  readonly number: number;
  readonly name: string;
  readonly heading: Located;
  readonly candidates: readonly Candidate[];
  readonly total: Located;
  readonly general: number;
  readonly postal: number;
  readonly valid: number;
}

const matching = (pattern: RegExp, value: string, what: string, where: string): string => {
  if (!pattern.test(value)) ingestFail(`${where}: ${what} is ${JSON.stringify(value)}`);
  return value;
};

const postalVotes = (printed: string, general: number, total: number, where: string): number => {
  if (!ROUNDED_POSTAL.test(printed)) {
    return Number(matching(/^\d+$/, printed, "postal votes", where));
  }
  const postal = total - general;
  if (Number(postal.toPrecision(1)) !== Number(printed)) {
    ingestFail(`${where}: postal votes print as ${printed}, total less general is ${postal}`);
  }
  return postal;
};

const closeCandidate = (open: OpenCandidate): Candidate => {
  const where = at(open.at);
  const field = (name: "sex" | "age" | "category" | "general" | "total", pattern: RegExp) =>
    matching(pattern, single(open.cells[name], name, where), name, where);
  const [ranked, ...rest] = open.name;
  const first = RANKED_NAME.exec(ranked ?? "");
  if (first === null) ingestFail(`${where}: no candidate name below the votes`);
  const general = Number(field("general", /^\d+$/));
  const votes = Number(field("total", /^\d+$/));
  return {
    rank: Number(first[1]),
    name: [first[2], ...open.raisedName, ...rest].join(" "),
    sex: field("sex", /^[MF]$/),
    age: Number(field("age", /^\d+$/)),
    category: field("category", /^(?:GEN|SC|ST)$/),
    party: open.party.join(""),
    general,
    postal: postalVotes(open.postal.join(""), general, votes, where),
    votes,
    at: open.at,
  };
};

const parseSeat = (lines: readonly Located[], page: number): Seat => {
  const candidates: Candidate[] = [];
  let heading: { number: number; name: string; at: Located } | null = null;
  let open: OpenCandidate | null = null;
  let total: { line: Located; figures: RegExpExecArray } | null = null;
  const close = () => {
    if (open === null) return;
    const candidate = closeCandidate(open);
    expectNext(String(candidate.rank), candidates.length, candidate.at);
    candidates.push(candidate);
    open = null;
  };
  for (const line of lines) {
    if (DETAILED_SKIP.has(line.text)) continue;
    if (total !== null) unrecognised(line);
    if (heading === null) {
      const match = SEAT_HEADING.exec(line.text) ?? unrecognised(line);
      heading = { number: Number(match[1]), name: match[2] ?? "", at: line };
      continue;
    }
    const figures = SEAT_TOTAL.exec(line.text);
    if (figures !== null) {
      close();
      total = { line, figures };
      continue;
    }
    const cells = columns(line, CANDIDATE_COLUMNS, CANDIDATE_BOUNDS);
    if (cells.sex.length > 0) {
      close();
      open = {
        at: line,
        cells,
        raisedName: cells.name,
        name: [],
        party: [...cells.party],
        postal: [...cells.postal],
      };
      continue;
    }
    const known = cells.name.length + cells.party.length + cells.postal.length;
    if (open === null || known !== line.cells.length) return unrecognised(line);
    if (cells.name.length > 0) open.name.push(cells.name.join(" "));
    open.party.push(...cells.party);
    open.postal.push(...cells.postal);
  }
  if (heading === null) ingestFail(`page ${page}: no constituency heading`);
  if (total === null) ingestFail(`page ${page}: no TOTAL line`);
  return {
    number: heading.number,
    name: heading.name,
    heading: heading.at,
    candidates,
    total: total.line,
    general: Number(total.figures[1]),
    postal: Number(total.figures[2]),
    valid: Number(total.figures[3]),
  };
};

const letters = (name: string): string => name.toUpperCase().replace(/[^A-Z]/g, "");

const checkSummary = (
  seat: Seat,
  summary: SeatSummary | undefined,
  misprints: Report2006Misprints,
): SeatSummary => {
  if (summary === undefined) ingestFail(`AC ${seat.number} ${seat.name}: no summary page`);
  const where = `AC ${seat.number} ${seat.name}, summary page ${summary.page}`;
  same(letters(seat.name), letters(summary.name), `${where} name`);
  same(seat.candidates.length, summary.contested, `${where} candidates`);
  checkMisprint(
    summary.valid === seat.valid && summary.postalValid === seat.postal,
    (misprints.summaryVotes ?? []).includes(seat.number),
    where,
    `${summary.valid} valid votes (${summary.postalValid} postal), Detailed Results gives ${seat.valid} (${seat.postal} postal)`,
  );
  const [winner, runnerUp] = seat.candidates;
  if (winner === undefined || runnerUp === undefined) {
    ingestFail(`${where}: ${seat.candidates.length} candidates, expected at least 2`);
  }
  for (const [candidate, placed] of [
    [winner, summary.winner],
    [runnerUp, summary.runnerUp],
  ] as const) {
    const placing = `${where} rank ${candidate.rank}`;
    same(letters(candidate.name), letters(placed.name), `${placing} name`);
    same(
      storedAbbreviation(candidate.party, null),
      storedAbbreviation(placed.party, null),
      `${placing} party`,
    );
    same(candidate.votes, placed.votes, `${placing} votes`);
  }
  const margin = winner.votes - runnerUp.votes;
  checkMisprint(
    summary.margin === margin,
    (misprints.summaryMargin ?? []).includes(seat.number),
    where,
    `margin ${summary.margin}, Detailed Results gives ${margin}`,
  );
  return summary;
};

const checkOrder = (seat: Seat) =>
  seat.candidates.forEach((candidate, index) => {
    const above = seat.candidates[index - 1];
    if (above === undefined) return;
    const where = `AC ${seat.number} ${seat.name} ${at(candidate.at)}`;
    if (candidate.votes > above.votes) ingestFail(`${where}: more votes than rank ${above.rank}`);
    if (index === 1 && candidate.votes === above.votes) {
      ingestFail(`${where}: tie for first place on ${candidate.votes} votes`);
    }
  });

const toCandidate = (candidate: Candidate): ParsedCandidate => ({
  name: candidate.name,
  fileRank: candidate.rank,
  sex: candidate.sex,
  age: candidate.age,
  category: candidate.category,
  partyAbbreviation: candidate.party,
  symbol: null,
  votes: {
    generalVotes: candidate.general,
    postalVotes: candidate.postal,
    totalVotes: candidate.votes,
  },
  sourceSheet: TITLES.detailed,
  sourceRow: candidate.at.line,
  sourcePage: candidate.at.page,
});

const toConstituency = (seat: Seat, electors: number): ParsedConstituencyResult => {
  const { name, reservation } = splitReservationSuffix(seat.name);
  return {
    number: seat.number,
    name,
    reservationSuffix: reservation,
    electors,
    nota: null,
    heading: {
      sourceSheet: TITLES.detailed,
      sourceRow: seat.heading.line,
      sourcePage: seat.heading.page,
    },
    candidates: seat.candidates.map(toCandidate),
    printedTotal: {
      generalVotes: seat.general,
      postalVotes: seat.postal,
      totalVotes: seat.valid,
      sourceSheet: TITLES.detailed,
      sourceRow: seat.total.line,
      sourcePage: seat.total.page,
    },
  };
};

export const parseReport2006 = (
  pages: readonly PdfPage[],
  misprints: Report2006Misprints = {},
): {
  readonly detailed: ParsedDetailedResults;
  readonly parties: readonly ParsedParty[];
  readonly winners: readonly ParsedWinner[];
} => {
  const sections = splitByTitle(pages, ALL_TITLES);
  const linesOf = (title: (typeof ALL_TITLES)[number]) => {
    const lines = withoutPageFurniture(sections.get(title) ?? []);
    if (lines.length === 0) ingestFail(`2006 report: no ${title} section`);
    return lines;
  };
  const parties = parseParties(linesOf(TITLES.parties));
  const winners = parseWinners(linesOf(TITLES.winners));
  const summaries = parseSummaries(
    linesOf(TITLES.summaries),
    misprints.summaryPagesWithoutHeading ?? [],
  );
  const seats = [...byPage(linesOf(TITLES.detailed))].map(([page, lines]) =>
    parseSeat(lines, page),
  );
  checkPerformance(
    seats.flatMap((seat) => seat.candidates),
    parties,
    parsePerformance(linesOf(TITLES.performance)),
  );
  same(seats.length, summaries.size, "summary pages");

  const winnerByNumber = new Map(winners.map((winner) => [winner.number, winner]));
  const constituencies = seats.map((seat) => {
    checkOrder(seat);
    const summary = checkSummary(seat, summaries.get(seat.number), misprints);
    const listed = winnerByNumber.get(seat.number);
    if (listed !== undefined) {
      same(seat.candidates[0]?.sex, listed.sex, `AC ${seat.number} winner's sex, ${at(listed.at)}`);
      same(seat.name, listed.constituency, `AC ${seat.number} name, ${at(listed.at)}`);
    }
    return toConstituency(seat, summary.electors);
  });
  return {
    detailed: { sheet: TITLES.detailed, constituencies, grandTotal: null, adjourned: [] },
    parties,
    winners: winners.map(toParsedWinner),
  };
};
