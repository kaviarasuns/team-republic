import { splitReservationSuffix } from "./constituency-name.ts";
import { ingestFail } from "./errors.ts";
import type { ParsedParty } from "./parse-parties.ts";
import type { ParsedWinner } from "./parse-winners.ts";
import { at, columns, expectNext, type Located, same, single, unrecognised } from "./pdf-report.ts";

const UNNAMED_PARTY = "XXX";

const PARTIES_TITLE = "LIST OF PARTICIPATING POLITICAL PARTIES";
const PARTIES_SKIP =
  /^(?:(?:STATE ELECTIONS - INDIA, \d{4} )?LIST OF PARTICIPATING POLITICAL PARTIES|PARTYTYPE ABBREVIATION PARTY)$/;
const PARTY_GROUP =
  /^(?:(?:NATIONAL|STATE|REGISTERED ?\(Unrecognised ?\)|REGISTERED UNRECOGNISED) PARTIES|INDEPENDENTS)$/;
const PARTY = /^(\d+) \. (\S+) (.+)$/;

export const parseParties = (lines: readonly Located[]): ParsedParty[] => {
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

export interface ListedWinner {
  readonly number: number;
  readonly constituency: string;
  readonly name: string;
  readonly sex: string;
  readonly party: string;
  readonly at: Located;
}

export const parseWinners = (lines: readonly Located[]): ListedWinner[] => {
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

export const toParsedWinner = (winner: ListedWinner): ParsedWinner => ({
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
});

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
const PERFORMANCE_SUBTOTAL = /^(?:Sub - Total )?\d+ \d+ \d+ \d+ [\d.]+%$/;
const PERFORMANCE_PARTY = /^(\d+) \. (\S+) (\d+) (\d+) \d+ (\d+) [\d.]+% [\d.]+%$/;
const PERFORMANCE_TOTAL = /^Grand Total : (\d+) (\d+) \d+ (\d+)$/;

export const parsePerformance = (lines: readonly Located[]) => {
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
  if (total === null) ingestFail("performance table: no Grand Total line");
  return { parties, total };
};

interface CountedCandidate {
  readonly party: string;
  readonly rank: number;
  readonly votes: number;
}

export const checkPerformance = (
  candidates: readonly CountedCandidate[],
  parties: readonly ParsedParty[],
  printed: ReturnType<typeof parsePerformance>,
) => {
  const found = new Map<string, { contested: number; won: number; votes: number }>();
  const total = { contested: 0, won: 0, votes: 0 };
  for (const candidate of candidates) {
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
