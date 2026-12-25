import { parseCount } from "../ingest/cell-value.ts";
import { ingestFail } from "../ingest/errors.ts";
import type { ParsedParty } from "../ingest/parse-parties.ts";
import { normalisePartyName } from "../ingest/party-identity.ts";
import {
  at,
  checkPercent,
  columns,
  expectNext,
  type Located,
  same,
  single,
  unrecognised,
} from "../ingest/pdf-report.ts";
import { lineText, type PdfPage } from "../ingest/pdf-text.ts";

export interface VolumeCandidate {
  readonly at: Located;
  readonly name: string;
  readonly party: string;
  readonly sex: string;
  readonly age: number | null;
  readonly category: string | null;
  readonly general: number | null;
  readonly postal: number | null;
  readonly votes: number;
}

export interface VolumeSeat {
  readonly heading: Located;
  readonly number: number;
  readonly name: string;
  readonly electors: number;
  readonly voters: number;
  readonly valid: number;
  readonly candidates: readonly VolumeCandidate[];
}

const FOOTER = /^\(?rpt[A-Za-z]+/;

const pagesOf = (pages: readonly PdfPage[], title: string): readonly Located[] => {
  const lines = pages.flatMap(({ page, lines }) => {
    const located = lines.map((line, index) => ({
      page,
      line: index + 1,
      cells: line.cells,
      text: lineText(line),
    }));
    return located.some((line) => line.text.endsWith(title)) ? located : [];
  });
  if (lines.length === 0) ingestFail(`no pages titled ${title}`);
  return lines;
};

const SEAT_TYPES = /^\d+(?: \.)? (.+?) (\d+) (\d+) (\d+) (\d+)(?: \d+)?$/;

interface SeatTypes {
  readonly states: ReadonlySet<string>;
  readonly general: number;
  readonly sc: number;
  readonly st: number;
}

export const readSeatTypes = (pages: readonly PdfPage[], state: string): SeatTypes => {
  const rows = pagesOf(pages, "NUMBER AND TYPES OF CONSTITUENCIES").flatMap((line) => {
    const match = SEAT_TYPES.exec(line.text);
    return match === null ? [] : [match];
  });
  const own = rows.filter((row) => row[1] === state);
  const [row] = own;
  if (row === undefined || own.length !== 1) {
    ingestFail(`${state} is ${own.length} times in the table of constituency types`);
  }
  const [general = 0, sc = 0, st = 0, total = 0] = row.slice(2).map(Number);
  same(general + sc + st, total, `${state} constituencies by type`);
  return { states: new Set(rows.map((entry) => entry[1] ?? "")), general, sc, st };
};

export const linesOfState = (
  pages: readonly PdfPage[],
  title: string,
  state: string,
  states: ReadonlySet<string>,
): readonly Located[] => {
  const lines: Located[] = [];
  let inState = false;
  let found = false;
  for (const line of pagesOf(pages, title)) {
    if (line.text.endsWith(title) || FOOTER.test(line.text)) continue;
    if (line.cells.length === 1 && states.has(line.text)) {
      inState = line.text === state;
      found ||= inState;
    } else if (inState) {
      lines.push(line);
    }
  }
  if (!found) ingestFail(`${title}: no heading ${state}`);
  return lines;
};

const PARTIES = "LIST OF PARTICIPATING POLITICAL PARTIES";
const PARTY_COLUMNS = ["serial", "abbreviation", "name"] as const;
const PARTY_BOUNDS = [160, 250] as const;

export const readVolumeParties = (pages: readonly PdfPage[]): readonly ParsedParty[] => {
  const parties: { abbreviation: string; name: string[]; at: Located }[] = [];
  for (const line of pagesOf(pages, PARTIES)) {
    const cells = columns(line, PARTY_COLUMNS, PARTY_BOUNDS);
    const serial = /^(\d+) \.$/.exec(cells.serial.join(" "));
    if (serial !== null) {
      expectNext(serial[1], parties.length, line);
      parties.push({
        abbreviation: single(cells.abbreviation, "abbreviation", at(line)),
        name: [single(cells.name, "party name", at(line))],
        at: line,
      });
    } else if (cells.name.length === line.cells.length) {
      const above = parties.at(-1);
      if (above?.at.page === line.page && !/^\d+$/.test(line.text)) above.name.push(...cells.name);
    }
  }
  const listed = new Map<string, ParsedParty>();
  for (const party of parties) {
    const name = party.name.join(" ");
    const key = `${party.abbreviation}\n${normalisePartyName(name)}`;
    if (listed.has(key)) continue;
    listed.set(key, {
      abbreviation: party.abbreviation,
      name,
      sourceSheet: PARTIES,
      sourceRow: party.at.line,
      sourcePage: party.at.page,
    });
  }
  return [...listed.values()];
};

const WINNERS = "LIST OF SUCCESSFUL CANDIDATES";
const WINNER_COLUMNS = ["seat", "winner", "party"] as const;
const WINNER_BOUNDS = [265, 470] as const;

export interface ListedWinner {
  readonly number: number;
  readonly seat: string;
  readonly winner: string;
  readonly party: string;
}

export const readVolumeWinners = (
  pages: readonly PdfPage[],
  state: string,
  states: ReadonlySet<string>,
): readonly ListedWinner[] => {
  const winners: ListedWinner[] = [];
  for (const line of linesOfState(pages, WINNERS, state, states)) {
    if (line.text === "CONSTITUENCY WINNER PARTY") continue;
    const cells = columns(line, WINNER_COLUMNS, WINNER_BOUNDS);
    const above = winners.at(-1);
    if (cells.winner.length === line.cells.length && above !== undefined) {
      winners[winners.length - 1] = {
        ...above,
        winner: `${above.winner} ${cells.winner.join(" ")}`,
      };
      continue;
    }
    const seat = /^(\d+)\. (.+)$/.exec(cells.seat.join(" ")) ?? unrecognised(line);
    expectNext(seat[1], winners.length, line);
    winners.push({
      number: Number(seat[1]),
      seat: seat[2] ?? "",
      winner: cells.winner.join(" "),
      party: single(cells.party, "party", at(line)),
    });
  }
  return winners;
};

const PARTY_VOTES = "VOTES POLLED IN STATES BY PARTIES";
const PARTY_ROW = /^[NSUZ] (\S.*?) (\d+) (\d+) \d+ (\d+) (\d+\.\d{2})%$/;
const PARTY_TOTAL =
  /^State\/UT total \(Contestants, Seats Won, FD in Seats, Valid Votes\) : (\d+) (\d+) \d+ (\d+)$/;

export const checkPartyVotes = (
  pages: readonly PdfPage[],
  state: string,
  seats: readonly (readonly VolumeCandidate[])[],
) => {
  const counted = new Map<string, { contested: number; won: number; votes: number }>();
  const all = { contested: 0, won: 0, votes: 0 };
  for (const candidates of seats) {
    const most = Math.max(...candidates.map(({ votes }) => votes));
    for (const candidate of candidates) {
      const own = counted.get(candidate.party) ?? { contested: 0, won: 0, votes: 0 };
      counted.set(candidate.party, own);
      for (const sum of [own, all]) {
        sum.contested += 1;
        sum.won += candidate.votes === most ? 1 : 0;
        sum.votes += candidate.votes;
      }
    }
  }
  const printed = new Set<string>();
  let inState = false;
  for (const line of pagesOf(pages, PARTY_VOTES)) {
    if (line.text === `${state} ${seats.length}`) {
      inState = true;
      continue;
    }
    if (FOOTER.test(line.text)) inState = false;
    if (!inState) continue;
    const where = `votes by party, ${at(line)}`;
    const total = PARTY_TOTAL.exec(line.text);
    const row = total ?? PARTY_ROW.exec(line.text) ?? unrecognised(line);
    const [contested, won, votes] = row.slice(total === null ? 2 : 1).map(Number);
    const party = row[1] ?? "";
    const expected = total === null ? counted.get(party) : all;
    if (expected === undefined) ingestFail(`${where}: no candidate of ${party}`);
    same(expected.contested, contested, `${where} seats contested`);
    same(expected.won, won, `${where} seats won`);
    same(expected.votes, votes, `${where} votes`);
    if (total !== null) {
      same(printed.size, counted.size, `${where} parties`);
      return;
    }
    checkPercent(row[5] ?? "", expected.votes, all.votes, where);
    printed.add(party);
  }
  ingestFail(`votes by party: no total for ${state}`);
};

const SUMMARY_GROUP = /^([IV]+(?:\(A\))?)\. [A-Z]/;
const SUMMARY_ITEM = /^\d\. ([A-Z ]+?(?: \(Postal\))?)((?: \d+)+)(?: |$)/;
const PLACED = /^(Winner|Runner up)(?: :)? (.+) (\d+)$/;
const MARGIN = /^MARGIN(?: :)? (\d+) (?:\( )?(\d+\.\d{2})% of Total Valid Votes(?: ?\))?$/;
const SEAT_LINE_COLUMNS = ["label", "name", "numberLabel", "number"] as const;
const SEAT_LINE_BOUNDS = [160, 400, 430] as const;
const PLACED_COLUMNS = ["label", "party", "name", "votes"] as const;
const PLACED_BOUNDS = [150, 260, 470] as const;

interface Placed {
  readonly party: string;
  readonly name: string;
  readonly votes: number;
}

export interface SeatSummary {
  readonly number: number;
  readonly name: string;
  readonly page: number;
  readonly figures: ReadonlyMap<string, number>;
  readonly turnout: string | null;
  readonly winner: Placed;
  readonly runnerUp: Placed;
  readonly margin: number;
}

const readSummary = (lines: readonly Located[], page: number): SeatSummary => {
  const where = `summary page ${page}`;
  const figures = new Map<string, number>();
  const placed = new Map<string, { party: string; name: string[]; votes: number }>();
  const names: string[] = [];
  const numbers: string[] = [];
  let group = "";
  let turnout: string | null = null;
  let margin: RegExpExecArray | null = null;
  let open: { name: string[] } | null = null;
  for (const line of lines) {
    if (/^(?:CONSTITUENCY :|NO :)/.test(line.text)) {
      const cells = columns(line, SEAT_LINE_COLUMNS, SEAT_LINE_BOUNDS);
      names.push(...cells.name);
      numbers.push(...cells.number);
      continue;
    }
    group = SUMMARY_GROUP.exec(line.text)?.[1] ?? group;
    turnout = /^\d+\.\d{2} \d+\.\d{2} (\d+\.\d{2})$/.exec(line.text)?.[1] ?? turnout;
    const item = SUMMARY_ITEM.exec(line.text);
    if (item !== null) {
      const key = `${group} ${item[1]}`;
      if (figures.has(key)) ingestFail(`${where}: two lines ${key}`);
      const counts = (item[2] ?? "").trim().split(" ");
      figures.set(key, Number(group === "IV" ? counts[0] : counts.at(-1)));
      continue;
    }
    if (PLACED.test(line.text)) {
      const cells = columns(line, PLACED_COLUMNS, PLACED_BOUNDS);
      const label = (cells.label[0] ?? "").replace(/ ?:$/, "");
      if (placed.has(label)) ingestFail(`${where}: two ${label} lines`);
      const place = {
        party: single(cells.party, "party", at(line)),
        name: cells.name,
        votes: parseCount(single(cells.votes, "votes", at(line)), at(line)),
      };
      placed.set(label, place);
      open = place;
      continue;
    }
    if (line.text.startsWith("MARGIN")) {
      margin = MARGIN.exec(line.text) ?? unrecognised(line);
      open = null;
      continue;
    }
    if (open !== null) open.name.push(line.text);
  }
  const place = (label: string): Placed => {
    const found = placed.get(label);
    if (found === undefined) ingestFail(`${where}: no ${label} line`);
    return { party: found.party, name: found.name.join(" "), votes: found.votes };
  };
  if (margin === null) ingestFail(`${where}: no MARGIN line`);
  const valid = figures.get("IV VALID") ?? figures.get("IV TOTAL VALID VOTES POLLED") ?? 0;
  checkPercent(margin[2] ?? "", Number(margin[1]), valid, `${where} margin`);
  return {
    number: parseCount(single(numbers, "constituency number", where), where),
    name: single(names, "constituency name", where),
    page,
    figures,
    turnout,
    winner: place("Winner"),
    runnerUp: place("Runner up"),
    margin: Number(margin[1]),
  };
};

export const readSeatSummaries = (
  pages: readonly PdfPage[],
  state: string,
): ReadonlyMap<number, SeatSummary> => {
  const byPage = new Map<number, Located[]>();
  for (const line of pagesOf(pages, "CONSTITUENCY DATA - SUMMARY")) {
    byPage.set(line.page, [...(byPage.get(line.page) ?? []), line]);
  }
  const summaries = new Map<number, SeatSummary>();
  for (const [page, lines] of byPage) {
    if (!lines.some((line) => line.text.startsWith(`STATE/UT : ${state} CODE : `))) continue;
    const summary = readSummary(lines, page);
    if (summaries.has(summary.number)) {
      ingestFail(`summary page ${page}: a second page for PC ${summary.number}`);
    }
    summaries.set(summary.number, summary);
  }
  return summaries;
};

export const figureOf = ({ figures, page }: SeatSummary, key: string): number => {
  const value = figures.get(key);
  if (value === undefined) ingestFail(`summary page ${page}: no figure for ${key}`);
  return value;
};
