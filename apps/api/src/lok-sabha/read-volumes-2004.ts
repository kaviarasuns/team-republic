import { ingestFail } from "../ingest/errors.ts";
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
import type { Agree } from "./seat-misprints.ts";
import {
  figureOf,
  type SeatSummary,
  type VolumeCandidate,
  type VolumeSeat,
} from "./volume-tables.ts";

const HEADERS = new Set([
  "VALID VOTES POLLED",
  "No. CANDIDATES SEX AGE CATEGORY PARTY GENERAL POSTAL TOTAL",
]);
const COLUMNS = [
  "serial",
  "name",
  "sex",
  "age",
  "category",
  "party",
  "general",
  "postal",
  "total",
] as const;
const BOUNDS = [50, 230, 262, 305, 365, 430, 480, 528] as const;
const SEAT_HEADING = /^Constituency : (\d+) \. (.+)$/;
const TOTAL = /^TOTAL: (\d+) (\d+) (\d+)$/;
const COUNT = /^\d+$/;

interface OpenCandidate extends Omit<VolumeCandidate, "name" | "general" | "postal"> {
  readonly serial: number;
  readonly nameParts: string[];
  readonly general: number;
  readonly postal: number;
}

interface Total {
  readonly general: number;
  readonly postal: number;
  readonly votes: number;
}

interface OpenSeat {
  readonly heading: Located;
  readonly number: number;
  readonly name: string;
  readonly candidates: OpenCandidate[];
  total: Total | null;
}

const readCandidate = (line: Located): OpenCandidate => {
  const where = at(line);
  const cells = columns(line, COLUMNS, BOUNDS);
  const matching = (column: (typeof COLUMNS)[number], pattern: RegExp) => {
    const value = single(cells[column], column, where);
    return pattern.test(value) ? value : unrecognised(line);
  };
  const [, serial] = /^(\d+) \.$/.exec(cells.serial.join(" ")) ?? unrecognised(line);
  return {
    at: line,
    serial: Number(serial),
    nameParts: [single(cells.name, "name", where)],
    sex: matching("sex", /^[MF]$/),
    age: Number(matching("age", COUNT)),
    category: matching("category", /^(?:GEN|SC|ST)$/),
    party: single(cells.party, "party", where),
    general: Number(matching("general", COUNT)),
    postal: Number(matching("postal", COUNT)),
    votes: Number(matching("total", COUNT)),
  };
};

const toCandidate = (open: OpenCandidate): VolumeCandidate => {
  const { at, sex, age, category, party, general, postal, votes } = open;
  return {
    at,
    name: open.nameParts.join(" "),
    sex,
    age,
    category,
    party,
    general,
    postal,
    votes,
  };
};

const readSeats = (lines: readonly Located[]): readonly OpenSeat[] => {
  const seats: OpenSeat[] = [];
  for (const line of lines) {
    if (HEADERS.has(line.text) || COUNT.test(line.text)) continue;
    const open = seats.at(-1);
    const heading = SEAT_HEADING.exec(line.text);
    if (heading !== null) {
      if (open?.total === null) ingestFail(`${at(line)}: PC ${open.number} has no TOTAL line`);
      expectNext(heading[1], seats.length, line);
      seats.push({
        heading: line,
        number: Number(heading[1]),
        name: heading[2] ?? "",
        candidates: [],
        total: null,
      });
      continue;
    }
    if (open === undefined || open.total !== null) return unrecognised(line);
    const total = TOTAL.exec(line.text);
    if (total !== null) {
      open.total = {
        general: Number(total[1]),
        postal: Number(total[2]),
        votes: Number(total[3]),
      };
      continue;
    }
    const cells = columns(line, COLUMNS, BOUNDS);
    const above = open.candidates.at(-1);
    if (cells.name.length === line.cells.length && above !== undefined) {
      above.nameParts.push(...cells.name);
      continue;
    }
    open.candidates.push(readCandidate(line));
  }
  return seats;
};

const checkCandidates = ({ number, candidates }: OpenSeat, total: Total) => {
  const where = `PC ${number}`;
  for (const column of ["general", "postal", "votes"] as const) {
    same(
      candidates.reduce((sum, candidate) => sum + candidate[column], 0),
      total[column],
      `${where} ${column} total`,
    );
  }
  const serials = candidates.map(({ serial }) => serial).sort((a, b) => a - b);
  if (serials.some((serial, index) => serial !== index + 1)) {
    ingestFail(`${where}: candidate numbers are ${serials.join(", ")}`);
  }
  candidates.forEach(({ votes }, index) => {
    const above = candidates[index - 1];
    if (above !== undefined && above.votes < votes) {
      ingestFail(`${where}: line ${index + 1} has more votes than the one above`);
    }
  });
};

const checkTurnout = (number: number, total: Total, summary: SeatSummary, agree: Agree) => {
  const figure = (key: string) => figureOf(summary, key);
  const electors = figure("II TOTAL");
  const voters = figure("III TOTAL");
  const rejected = figure("IV REJECTED VOTES (Postal)");
  const postal = figure("III POSTAL");
  const electorsAdded = figure("II GENERAL") + figure("II SERVICE");
  const votesAdded = total.votes + rejected + figure("IV VOTES NOT RETREIVED FROM EVM");
  if (summary.turnout === null) ingestFail(`PC ${number}: no polling percentage`);
  checkPercent(summary.turnout, voters, electors, `PC ${number} polling percentage`);
  agree(number, "summary electors added up", electors, electorsAdded);
  agree(
    number,
    "summary voters added up",
    voters,
    figure("III GENERAL") + figure("III PROXY") + postal,
  );
  agree(number, "summary votes added up", voters, votesAdded);
  agree(number, "summary valid votes", total.votes, figure("IV TOTAL VALID VOTES POLLED"));
  agree(number, "summary postal votes", total.postal, postal - rejected);
  return { electors, voters };
};

export const readSeats2004 = (
  lines: readonly Located[],
  summaryOf: (seat: number) => SeatSummary,
  agree: Agree,
): readonly VolumeSeat[] =>
  readSeats(lines).map((seat) => {
    const { heading, number, name, total } = seat;
    if (total === null) ingestFail(`PC ${number}: no TOTAL line`);
    checkCandidates(seat, total);
    return {
      heading,
      number,
      name,
      ...checkTurnout(number, total, summaryOf(number), agree),
      valid: total.votes,
      candidates: seat.candidates.map(toCandidate),
    };
  });
