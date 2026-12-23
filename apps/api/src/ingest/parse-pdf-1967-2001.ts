import { splitReservationSuffix } from "./constituency-name.ts";
import type { ReportMisprints } from "./elections.ts";
import { ingestFail } from "./errors.ts";
import type {
  ParsedCandidate,
  ParsedConstituencyResult,
  ParsedDetailedResults,
} from "./parse-detailed-results.ts";
import type { ParsedParty } from "./parse-parties.ts";
import type { ParsedWinner } from "./parse-winners.ts";
import { at, checkPercent, columns, type Located, single } from "./pdf-report.ts";
import { lineText, type PdfPage } from "./pdf-text.ts";

const REPORTS = {
  parties: "rptListOfParticipatingPoliticalParties",
  winners: "rptListSuccessfulCandidates",
  performance: "rptPerformanceofPoliticalParties",
  summaries: "rptConstituencySummary",
  detailed: "rptDetailedResults",
} as const;

type ReportName = (typeof REPORTS)[keyof typeof REPORTS];

const FOOTER = /^(rpt[A-Za-z]+) - Page (\d+) of (\d+)$/;
const PRINTED_PAGE_NUMBER = /^\d+$/;
const UNNAMED_PARTY = "XXX";

const runningTitle = (year: number) =>
  new RegExp(
    `^Election Commission of India ?[-,] ?State Elections?, ?${[...String(year)].join(" ?")} to the Legislative Assembly of (?:Madras|Tamil Naidu|TAMIL NADU)$`,
  );

const splitReports = (
  pages: readonly PdfPage[],
  year: number,
): ReadonlyMap<string, readonly Located[]> => {
  const title = runningTitle(year);
  const reports = new Map<string, { lines: Located[]; pages: number; of: number }>();
  for (const page of pages) {
    const footers = page.lines.flatMap((line, index) => {
      const match = FOOTER.exec(lineText(line));
      return match === null ? [] : [{ index, match }];
    });
    const [footer] = footers;
    if (footer === undefined) continue;
    if (footers.length !== 1) ingestFail(`page ${page.page}: ${footers.length} report footers`);
    const name = footer.match[1] ?? "";
    const number = Number(footer.match[2]);
    const of = Number(footer.match[3]);
    const report = reports.get(name) ?? { lines: [], pages: 0, of };
    if (number !== report.pages + 1 || of !== report.of) {
      ingestFail(
        `page ${page.page}: ${name} page ${number} of ${of}, expected page ${report.pages + 1} of ${report.of}`,
      );
    }
    report.pages = number;
    page.lines.forEach((line, index) => {
      const text = lineText(line);
      if (index === footer.index || title.test(text)) return;
      if (index > footer.index && PRINTED_PAGE_NUMBER.test(text)) return;
      report.lines.push({ page: page.page, line: index + 1, cells: line.cells, text });
    });
    reports.set(name, report);
  }
  for (const [name, report] of reports) {
    if (report.pages !== report.of) {
      ingestFail(`${name}: found ${report.pages} of ${report.of} pages`);
    }
  }
  return new Map([...reports].map(([name, report]) => [name, report.lines]));
};

const reportLines = (reports: ReadonlyMap<string, readonly Located[]>, name: ReportName) => {
  const lines = reports.get(name);
  if (lines === undefined || lines.length === 0) ingestFail(`no ${name} pages`);
  return lines;
};

const unrecognised = (line: Located): never =>
  ingestFail(`${at(line)}: unrecognised line ${JSON.stringify(line.text)}`);

const expectNext = (printed: string | undefined, count: number, line: Located) => {
  if (Number(printed) !== count + 1) {
    ingestFail(`${at(line)}: serial ${printed}, expected ${count + 1}`);
  }
};

const PARTIES_TITLE = "LIST OF PARTICIPATING POLITICAL PARTIES";
const PARTIES_SKIP =
  /^(?:(?:STATE ELECTIONS - INDIA, \d{4} )?LIST OF PARTICIPATING POLITICAL PARTIES|PARTYTYPE ABBREVIATION PARTY)$/;
const PARTY_GROUP = /^(?:(?:NATIONAL|STATE|REGISTERED ?\(Unrecognised ?\)) PARTIES|INDEPENDENTS)$/;
const PARTY = /^(\d+) \. (\S+) (.+)$/;

const parseParties = (lines: readonly Located[]): ParsedParty[] => {
  const parties: ParsedParty[] = [];
  for (const line of lines) {
    if (PARTIES_SKIP.test(line.text) || PARTY_GROUP.test(line.text)) continue;
    const match = PARTY.exec(line.text) ?? unrecognised(line);
    expectNext(match[1], parties.length, line);
    const name = match[3] ?? "";
    parties.push({
      abbreviation: match[2] ?? "",
      name: name === UNNAMED_PARTY ? null : name,
      sourceSheet: PARTIES_TITLE,
      sourceRow: line.line,
      sourcePage: line.page,
    });
  }
  return parties;
};

const WINNERS_TITLE = "LIST OF SUCCESSFUL CANDIDATES";
const WINNER_COLUMNS = ["serial", "constituency", "winner", "sex", "party"] as const;
const WINNER_HEADER = "CONSTITUENCY WINNER SEX PARTY";
const HEADER_SLACK = 5;

interface ListedWinner {
  readonly number: number;
  readonly constituency: string;
  readonly name: string;
  readonly sex: string;
  readonly party: string;
  readonly at: Located;
}

const parseWinners = (lines: readonly Located[]): ListedWinner[] => {
  const winners: ListedWinner[] = [];
  let bounds: readonly number[] | null = null;
  for (const line of lines) {
    if (line.text === WINNERS_TITLE) continue;
    if (line.text === WINNER_HEADER) {
      bounds = line.cells.map((cell) => cell.x - HEADER_SLACK);
      continue;
    }
    if (bounds === null) ingestFail(`${at(line)}: a winner before the column header`);
    const cells = columns(line, WINNER_COLUMNS, bounds);
    const previous = winners.at(-1);
    if (cells.winner.length === line.cells.length && previous !== undefined) {
      winners[winners.length - 1] = {
        ...previous,
        name: `${previous.name} ${cells.winner.join(" ")}`,
      };
      continue;
    }
    const serial = /^(\d+)\.$/.exec(single(cells.serial, "serial", at(line))) ?? unrecognised(line);
    expectNext(serial[1], winners.length, line);
    winners.push({
      number: Number(serial[1]),
      constituency: cells.constituency.join(" "),
      name: cells.winner.join(" "),
      sex: single(cells.sex, "sex", at(line)),
      party: single(cells.party, "party", at(line)),
      at: line,
    });
  }
  return winners;
};

interface PartyPerformance {
  readonly contested: number;
  readonly won: number;
  readonly votes: number;
}

const PERFORMANCE_SKIP = new Set([
  "PERFORMANCE OF POLITICAL PARTIES",
  "PARTY SEATS VOTES POLLED VOTE % IN",
  "SEATS",
  "CONTESTED WON FD VOTES % CONTESTED",
  "CONTESTED WON FD VOTES %",
  "CONTESTED",
]);
const PERFORMANCE_SUBTOTAL = /^\d+ \d+ \d+ \d+ [\d.]+%$/;
const PERFORMANCE_PARTY = /^(\d+) \. (\S+) (\d+) (\d+) \d+ (\d+) [\d.]+% [\d.]+%$/;
const PERFORMANCE_TOTAL = /^Grand Total : (\d+) (\d+) \d+ (\d+)$/;

const parsePerformance = (lines: readonly Located[]) => {
  const parties = new Map<string, PartyPerformance>();
  let total: PartyPerformance | null = null;
  for (const line of lines) {
    if (
      PERFORMANCE_SKIP.has(line.text) ||
      PARTY_GROUP.test(line.text) ||
      PERFORMANCE_SUBTOTAL.test(line.text)
    ) {
      continue;
    }
    if (total !== null) ingestFail(`${at(line)}: a line after Grand Total`);
    const grand = PERFORMANCE_TOTAL.exec(line.text);
    if (grand !== null) {
      total = { contested: Number(grand[1]), won: Number(grand[2]), votes: Number(grand[3]) };
      continue;
    }
    const match = PERFORMANCE_PARTY.exec(line.text) ?? unrecognised(line);
    expectNext(match[1], parties.size, line);
    parties.set(match[2] ?? "", {
      contested: Number(match[3]),
      won: Number(match[4]),
      votes: Number(match[5]),
    });
  }
  if (total === null) ingestFail(`${REPORTS.performance}: no Grand Total line`);
  return { parties, total };
};

interface Placed {
  readonly party: string;
  readonly name: string;
  readonly votes: number;
}

interface SeatSummary {
  readonly number: number;
  readonly name: string;
  readonly page: number;
  readonly contested: number | null;
  readonly electors: number;
  readonly votersInPerson: number;
  readonly voters: number;
  readonly polled: number;
  readonly valid: number;
  readonly rejected: number;
  readonly missing: number;
  readonly winner: Placed;
  readonly runnerUp: Placed;
  readonly margin: number;
}

const SUMMARY_HEADING = /^(?:Field7: )?CONSTITUENCY : (\d+) - (.+)$/;
const SUMMARY_GROUP = /^([IV]+)\. [A-Z]/;
const PLACED = /^(Winner|Runner up)(?: :)? (\S+) (.+) (\d+)$/;
const MARGIN = /^MARGIN(?: :)? (\d+) /;

const parseSummary = (lines: readonly Located[], page: number): SeatSummary => {
  const where = `page ${page}`;
  const figures = new Map<string, number>();
  const placed = new Map<string, Placed>();
  let heading: RegExpExecArray | null = null;
  let group = "";
  let open: string | null = null;
  let margin: number | null = null;
  for (const line of lines) {
    const found = SUMMARY_HEADING.exec(line.text);
    if (found !== null) {
      if (heading !== null) ingestFail(`${where}: two constituency headings`);
      heading = found;
      continue;
    }
    const started = SUMMARY_GROUP.exec(line.text);
    if (started !== null) {
      group = started[1] ?? "";
      continue;
    }
    const place = PLACED.exec(line.text);
    if (place !== null) {
      open = place[1] ?? "";
      if (placed.has(open)) ingestFail(`${at(line)}: a second ${open} line`);
      placed.set(open, {
        party: place[2] ?? "",
        name: place[3] ?? "",
        votes: Number(place[4]),
      });
      continue;
    }
    const printedMargin = MARGIN.exec(line.text);
    if (printedMargin !== null) {
      margin = Number(printedMargin[1]);
      open = null;
      continue;
    }
    if (open !== null) {
      const above = placed.get(open);
      if (above === undefined) return unrecognised(line);
      placed.set(open, { ...above, name: `${above.name} ${line.text}` });
      continue;
    }
    const item = /^(\d)\. ([A-Z ]+?)((?: \d+)+)(?: |$)/.exec(line.text);
    if (item === null) continue;
    const numbers = (item[3] ?? "").trim().split(" ");
    const value = group === "IV" ? numbers[0] : numbers.at(-1);
    figures.set(`${group}.${item[1]} ${item[2]}`, Number(value));
  }
  const figure = (key: string): number => {
    const value = figures.get(key);
    if (value === undefined) ingestFail(`${where}: no figure for ${key}`);
    return value;
  };
  const place = (label: string): Placed => {
    const value = placed.get(label);
    if (value === undefined) ingestFail(`${where}: no ${label} line`);
    return value;
  };
  if (heading === null) ingestFail(`${where}: no constituency heading`);
  if (margin === null) ingestFail(`${where}: no MARGIN line`);
  return {
    number: Number(heading[1]),
    name: heading[2] ?? "",
    page,
    contested: figures.get("I.4 CONTESTED") ?? null,
    electors: figure("II.3 TOTAL"),
    votersInPerson: figure("III.1 GENERAL"),
    voters: figure("III.3 TOTAL"),
    polled: figure("IV.1 POLLED"),
    valid: figure("IV.2 VALID"),
    rejected: figure("IV.3 REJECTED"),
    missing: figure("IV.4 MISSING"),
    winner: place("Winner"),
    runnerUp: place("Runner up"),
    margin,
  };
};

const parseSummaries = (lines: readonly Located[]): ReadonlyMap<number, SeatSummary> => {
  const byPage = new Map<number, Located[]>();
  for (const line of lines) byPage.set(line.page, [...(byPage.get(line.page) ?? []), line]);
  const summaries = new Map<number, SeatSummary>();
  for (const [page, pageLines] of byPage) {
    const summary = parseSummary(pageLines, page);
    if (summaries.has(summary.number)) {
      ingestFail(`page ${page}: a second summary for AC ${summary.number}`);
    }
    summaries.set(summary.number, summary);
  }
  return summaries;
};

const DETAILED_TITLE = "DETAILED RESULTS";
const DETAILED_HEADER = "No. CANDIDATE SEX PARTY VOTES %";
const CANDIDATE_COLUMNS = ["name", "sex", "party", "votes", "percent"] as const;
const CANDIDATE_BOUNDS = [380, 412, 470, 520] as const;
const SEAT_HEADING = /^Constituency(?: :)? (\d+)(?: \.)? (.+)$/;
const SEAT_FOOTER =
  /^ELECTORS : (\d+) VOTERS : (\d+) POLL PERCENTAGE : (\d+\.\d{2})% VALID VOTES(?: :)? (\d+)$/;
const RANKED_NAME = /^(\d+) \.(?: (.+))?$/;
const PERCENT = /^(\d+\.\d{2})%$/;

interface Candidate {
  readonly rank: number;
  readonly name: string[];
  readonly sex: string;
  readonly party: string;
  readonly votes: number;
  readonly percent: string;
  readonly at: Located;
}

interface Seat {
  readonly number: number;
  readonly name: string;
  readonly heading: Located;
  readonly candidates: readonly Candidate[];
  readonly footer: Located;
  readonly electors: number;
  readonly voters: number;
  readonly poll: string;
  readonly valid: number;
}

const parseCandidate = (line: Located): Candidate => {
  const where = at(line);
  const cells = columns(line, CANDIDATE_COLUMNS, CANDIDATE_BOUNDS);
  const ranked = RANKED_NAME.exec(cells.name.join(" ")) ?? unrecognised(line);
  const votes = single(cells.votes, "votes", where);
  if (!/^\d+$/.test(votes)) ingestFail(`${where}: votes are ${JSON.stringify(votes)}`);
  const sex = single(cells.sex, "sex", where);
  if (!/^[MF]$/.test(sex)) ingestFail(`${where}: sex is ${JSON.stringify(sex)}`);
  const percent = PERCENT.exec(single(cells.percent, "%", where)) ?? unrecognised(line);
  return {
    rank: Number(ranked[1]),
    name: ranked[2] === undefined ? [] : [ranked[2]],
    sex,
    party: single(cells.party, "party", where),
    votes: Number(votes),
    percent: percent[1] ?? "",
    at: line,
  };
};

const parseSeats = (lines: readonly Located[]): Seat[] => {
  const seats: Seat[] = [];
  let open: { number: number; name: string; heading: Located; candidates: Candidate[] } | null =
    null;
  let carriedRank: number | null = null;
  for (const line of lines) {
    if (line.text === DETAILED_TITLE || line.text === DETAILED_HEADER) continue;
    const heading = SEAT_HEADING.exec(line.text);
    if (heading !== null) {
      if (open !== null) ingestFail(`${at(line)}: AC ${open.number} has no ELECTORS line`);
      open = {
        number: Number(heading[1]),
        name: heading[2] ?? "",
        heading: line,
        candidates: [],
      };
      continue;
    }
    if (open === null) return unrecognised(line);
    const footer = SEAT_FOOTER.exec(line.text);
    if (footer !== null) {
      if (carriedRank !== null) ingestFail(`${at(line)}: rank ${carriedRank} has no candidate`);
      seats.push({
        ...open,
        footer: line,
        electors: Number(footer[1]),
        voters: Number(footer[2]),
        poll: footer[3] ?? "",
        valid: Number(footer[4]),
      });
      open = null;
      continue;
    }
    if (/^\d+$/.test(line.text)) {
      if (carriedRank !== null) return unrecognised(line);
      carriedRank = Number(line.text);
      continue;
    }
    const cells = columns(line, CANDIDATE_COLUMNS, CANDIDATE_BOUNDS);
    if (cells.name.length === line.cells.length) {
      const above = open.candidates.at(-1);
      if (above === undefined || carriedRank !== null) return unrecognised(line);
      above.name.push(...cells.name);
      continue;
    }
    const candidate = parseCandidate(line);
    if (carriedRank !== null && candidate.rank !== carriedRank) {
      ingestFail(`${at(line)}: rank ${candidate.rank} follows a page ending in ${carriedRank}`);
    }
    carriedRank = null;
    open.candidates.push(candidate);
  }
  if (open !== null) ingestFail(`AC ${open.number}: the report ends without an ELECTORS line`);
  return seats;
};

const candidateName = (candidate: Candidate): string => {
  const name = candidate.name.join(" ");
  if (name === "") ingestFail(`${at(candidate.at)}: candidate name is blank`);
  return name;
};

const checkSeat = (seat: Seat): readonly Candidate[] => {
  const where = `AC ${seat.number} ${seat.name}`;
  checkPercent(seat.poll, seat.voters, seat.electors, `${where} poll percentage`);
  if (seat.valid > seat.voters) {
    ingestFail(`${where}: ${seat.valid} valid votes from ${seat.voters} voters`);
  }
  const ranked = [...seat.candidates].sort((left, right) => left.rank - right.rank);
  ranked.forEach((candidate, index) => {
    const row = `${where} ${at(candidate.at)}`;
    if (candidate.rank !== index + 1) {
      ingestFail(`${row}: rank ${candidate.rank}, expected ${index + 1}`);
    }
    const above = ranked[index - 1];
    if (above !== undefined && above.votes < candidate.votes) {
      ingestFail(`${row}: more votes than rank ${above.rank}`);
    }
    if (index === 1 && above?.votes === candidate.votes) {
      ingestFail(`${row}: tie for first place on ${candidate.votes} votes`);
    }
    checkPercent(candidate.percent, candidate.votes, seat.valid, row);
  });
  return ranked;
};

const same = (found: unknown, expected: unknown, what: string) => {
  if (found !== expected) {
    ingestFail(
      `${what}: Detailed Results gives ${JSON.stringify(found)}, printed as ${JSON.stringify(expected)}`,
    );
  }
};

const checkMisprint = (agrees: boolean, listed: boolean, where: string, what: string) => {
  if (!agrees && !listed) ingestFail(`${where}: ${what}`);
  if (agrees && listed) ingestFail(`${where}: listed as a misprint, but the figures agree`);
};

const checkSummary = (
  seat: Seat,
  ranked: readonly Candidate[],
  summary: SeatSummary | undefined,
  misprints: ReportMisprints,
) => {
  if (summary === undefined) ingestFail(`AC ${seat.number} ${seat.name}: no summary page`);
  const where = `AC ${seat.number} ${seat.name}, summary page ${summary.page}`;
  same(seat.name, summary.name, `${where} name`);
  same(seat.electors, summary.electors, `${where} electors`);
  if (summary.contested !== null) {
    same(ranked.length, summary.contested, `${where} candidates`);
  }
  same(summary.polled, summary.voters, `${where} votes polled`);
  const explainedVoters = [
    summary.voters,
    summary.voters - summary.missing,
    summary.votersInPerson,
  ];
  if (!explainedVoters.includes(seat.voters)) {
    ingestFail(
      `${where}: ${seat.voters} voters in Detailed Results, ${summary.voters} on the summary page`,
    );
  }
  checkMisprint(
    summary.voters === seat.valid + summary.rejected + summary.missing,
    (misprints.votesDoNotBalance ?? []).includes(seat.number),
    where,
    `${summary.voters} voters, but ${seat.valid} valid + ${summary.rejected} rejected + ${summary.missing} missing`,
  );
  if (misprints.summaryValidVotes !== true) {
    same(seat.valid, summary.valid, `${where} valid votes`);
  }
  const [winner, runnerUp] = ranked;
  if (winner === undefined || runnerUp === undefined) {
    ingestFail(`${where}: ${ranked.length} candidates, expected at least 2`);
  }
  for (const [candidate, placed] of [
    [winner, summary.winner],
    [runnerUp, summary.runnerUp],
  ] as const) {
    same(candidateName(candidate), placed.name, `${where} rank ${candidate.rank} name`);
    same(candidate.party, placed.party, `${where} rank ${candidate.rank} party`);
    same(candidate.votes, placed.votes, `${where} rank ${candidate.rank} votes`);
  }
  same(winner.votes - runnerUp.votes, summary.margin, `${where} margin`);
};

const checkPerformance = (
  seats: readonly Seat[],
  parties: readonly ParsedParty[],
  printed: ReturnType<typeof parsePerformance>,
) => {
  const found = new Map<string, { contested: number; won: number; votes: number }>();
  const total = { contested: 0, won: 0, votes: 0 };
  for (const candidate of seats.flatMap((seat) => seat.candidates)) {
    const party = found.get(candidate.party) ?? { contested: 0, won: 0, votes: 0 };
    found.set(candidate.party, party);
    for (const sum of [party, total]) {
      sum.contested += 1;
      sum.won += candidate.rank === 1 ? 1 : 0;
      sum.votes += candidate.votes;
    }
  }
  const listed = parties.map((party) => party.abbreviation);
  for (const name of new Set([...found.keys(), ...printed.parties.keys(), ...listed])) {
    if (!listed.includes(name)) ingestFail(`party ${name} is not in the parties list`);
    const counted = found.get(name);
    const row = printed.parties.get(name);
    if (counted === undefined && row === undefined) continue;
    for (const key of ["contested", "won", "votes"] as const) {
      same(counted?.[key], row?.[key], `party ${name} ${key}, performance table`);
    }
  }
  for (const key of ["contested", "won", "votes"] as const) {
    same(total[key], printed.total[key], `all parties ${key}, performance table`);
  }
};

const toCandidate = (candidate: Candidate): ParsedCandidate => ({
  name: candidateName(candidate),
  fileRank: candidate.rank,
  sex: candidate.sex,
  age: null,
  category: null,
  partyAbbreviation: candidate.party,
  symbol: null,
  votes: { generalVotes: null, postalVotes: null, totalVotes: candidate.votes },
  sourceSheet: DETAILED_TITLE,
  sourceRow: candidate.at.line,
  sourcePage: candidate.at.page,
});

const toConstituency = (
  seat: Seat,
  ranked: readonly Candidate[],
  misprints: ReportMisprints,
): ParsedConstituencyResult => {
  const electorsMisprinted = (misprints.electorsBelowVoters ?? []).includes(seat.number);
  checkMisprint(
    seat.voters <= seat.electors,
    electorsMisprinted,
    `AC ${seat.number} ${seat.name}`,
    `${seat.voters} voters from ${seat.electors} electors`,
  );
  const { name, reservation } = splitReservationSuffix(seat.name);
  return {
    number: seat.number,
    name,
    reservationSuffix: reservation,
    electors: electorsMisprinted ? null : seat.electors,
    nota: null,
    heading: {
      sourceSheet: DETAILED_TITLE,
      sourceRow: seat.heading.line,
      sourcePage: seat.heading.page,
    },
    candidates: ranked.map(toCandidate),
    printedTotal: {
      generalVotes: null,
      postalVotes: null,
      totalVotes: seat.valid,
      sourceSheet: DETAILED_TITLE,
      sourceRow: seat.footer.line,
      sourcePage: seat.footer.page,
    },
  };
};

export const parseReport1967To2001 = (
  pages: readonly PdfPage[],
  year: number,
  misprints: ReportMisprints = {},
): {
  readonly detailed: ParsedDetailedResults;
  readonly parties: readonly ParsedParty[];
  readonly winners: readonly ParsedWinner[];
} => {
  const reports = splitReports(pages, year);
  const parties = parseParties(reportLines(reports, REPORTS.parties));
  const winners = parseWinners(reportLines(reports, REPORTS.winners));
  const summaries = parseSummaries(reportLines(reports, REPORTS.summaries));
  const seats = parseSeats(reportLines(reports, REPORTS.detailed));
  checkPerformance(seats, parties, parsePerformance(reportLines(reports, REPORTS.performance)));
  same(seats.length, summaries.size, "summary pages");
  if (
    misprints.summaryValidVotes === true &&
    seats.every((seat) => summaries.get(seat.number)?.valid === seat.valid)
  ) {
    ingestFail("summary valid votes are listed as misprinted, but every seat agrees");
  }

  const winnerByNumber = new Map(winners.map((winner) => [winner.number, winner]));
  const constituencies = seats.map((seat) => {
    const ranked = checkSeat(seat);
    checkSummary(seat, ranked, summaries.get(seat.number), misprints);
    const listed = winnerByNumber.get(seat.number);
    if (listed !== undefined) {
      same(ranked[0]?.sex, listed.sex, `AC ${seat.number} winner's sex, ${at(listed.at)}`);
      same(seat.name, listed.constituency, `AC ${seat.number} name, ${at(listed.at)}`);
    }
    return toConstituency(seat, ranked, misprints);
  });
  return {
    detailed: { sheet: DETAILED_TITLE, constituencies, grandTotal: null, adjourned: [] },
    parties,
    winners: winners.map((winner) => ({
      constituencyNumber: winner.number,
      constituencyName: splitReservationSuffix(winner.constituency).name,
      candidateName: winner.name,
      partyAbbreviation: winner.party,
      totalVotes: null,
      runnerUp: null,
      margin: null,
      ignoreCase: false,
      sourceSheet: WINNERS_TITLE,
      sourceRow: winner.at.line,
    })),
  };
};
