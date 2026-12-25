import { parseCount } from "../ingest/cell-value.ts";
import { splitReservationSuffix } from "../ingest/constituency-name.ts";
import { ingestFail } from "../ingest/errors.ts";
import type { ParsedParty } from "../ingest/parse-parties.ts";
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
import type { LokSabhaReports, ResultLine, SeatLine, SegmentLine } from "./report-lines.ts";

const STATE_HEADING_RIGHT_OF_LEFT_MARGIN = 19;
const CAPITALISED = /^[A-Z][A-Za-z&(). ]+$/;

const locate = (pages: readonly PdfPage[]): readonly Located[] =>
  pages.flatMap(({ page, lines }) =>
    lines.map((line, index) => ({
      page,
      line: index + 1,
      cells: line.cells,
      text: lineText(line),
    })),
  );

const cited = (line: Located) => ({ sheet: null, row: line.line, page: line.page });

const PARTY_COLUMNS = ["serial", "abbreviation", "name"] as const;
const PARTY_BOUNDS = [120, 200] as const;

const readParties = (lines: readonly Located[]): readonly ParsedParty[] => {
  const parties: { abbreviation: string; name: string[]; at: Located }[] = [];
  for (const line of lines) {
    const cells = columns(line, PARTY_COLUMNS, PARTY_BOUNDS);
    const serial = /^(\d+) ?\.$/.exec(cells.serial.join(" "));
    if (serial !== null && cells.abbreviation.length === 1 && cells.name.length > 0) {
      expectNext(serial[1], parties.length, line);
      parties.push({
        abbreviation: single(cells.abbreviation, "abbreviation", at(line)),
        name: [...cells.name],
        at: line,
      });
    } else if (cells.serial.length + cells.abbreviation.length === 0) {
      const previous = parties.at(-1);
      if (previous !== undefined && previous.at.page === line.page) {
        previous.name.push(...cells.name);
      }
    } else if (serial !== null) {
      unrecognised(line);
    }
  }
  return parties.map((party) => ({
    abbreviation: party.abbreviation,
    name: party.name.join(" "),
    sourceSheet: "",
    sourceRow: party.at.line,
    sourcePage: party.at.page,
  }));
};

const linesOfState = (
  lines: readonly Located[],
  state: string,
  isHeading: (l: Located) => boolean,
) => {
  const start = lines.findIndex((line) => isHeading(line) && line.text === state);
  if (start === -1) ingestFail(`no heading ${state}`);
  const length = lines.slice(start + 1).findIndex(isHeading);
  return lines.slice(start + 1, length === -1 ? undefined : start + 1 + length);
};

const RESULT_COLUMNS = [
  "serial",
  "name",
  "sex",
  "age",
  "category",
  "party",
  "general",
  "postal",
  "total",
  "ofElectors",
  "ofVotes",
] as const;
const RESULT_BOUNDS = [48, 180, 205, 235, 270, 325, 370, 415, 470, 530] as const;
const SEAT_HEADING = /^CONSTITUENCY : (\d+) \. (.+?) \( Total Electors (\d+) \)$/;
const RESULT_TOTAL = /^TOTAL: (\d+) (\d+) (\d+) \d+\.\d+ \d+\.\d+$/;

interface Wrapped {
  readonly nameParts: string[];
  readonly partyParts: string[];
}

const unwrap = ({ nameParts, partyParts }: Wrapped) => ({
  name: nameParts.join(" "),
  party: partyParts.join(""),
});

type SplitResultLine = ResultLine & { readonly general: number; readonly postal: number };

interface SeatResult {
  readonly heading: Located;
  readonly number: number;
  readonly name: string;
  readonly electors: number;
  readonly candidates: (SplitResultLine & Wrapped)[];
  total: number | null;
}

const RUNNING_TITLES = new Set([
  "GENERAL ELECTIONS,INDIA 2009 LIST OF SUCCESSFUL CANDIDATE",
  "CONSTITUENCY WINNER PARTY",
  "GENERAL ELECTIONS - INDIA, 2009",
  "% of votes secured",
  "Over total Over total",
  "elctors in votes polled in",
  "SL NO CANDIDATE NAME SEX AGE CATEGORY PARTY Votes Secured",
  "constituency constituency",
  "GENERAL POSTAL TOTAL",
]);

const isRunningTitle = (line: Located) => RUNNING_TITLES.has(line.text);

const readResults = (lines: readonly Located[], state: string): readonly SeatResult[] => {
  const isStateHeading = (line: Located) =>
    line.cells.length === 1 &&
    (line.cells[0]?.x ?? 0) < STATE_HEADING_RIGHT_OF_LEFT_MARGIN &&
    CAPITALISED.test(line.text);
  const seats: SeatResult[] = [];
  for (const line of linesOfState(lines, state, isStateHeading)) {
    const where = at(line);
    const heading = SEAT_HEADING.exec(line.text);
    if (heading !== null) {
      seats.push({
        heading: line,
        number: parseCount(heading[1] ?? "", where),
        name: heading[2] ?? "",
        electors: parseCount(heading[3] ?? "", where),
        candidates: [],
        total: null,
      });
      continue;
    }
    const seat = seats.at(-1);
    if (isRunningTitle(line)) continue;
    if (seat === undefined) {
      unrecognised(line);
      continue;
    }
    const total = RESULT_TOTAL.exec(line.text);
    if (total !== null) {
      const [general, postal, all] = total.slice(1).map((text) => parseCount(text, where));
      const sum = (pick: (row: SplitResultLine) => number) =>
        seat.candidates.reduce((votes, row) => votes + pick(row), 0);
      same(
        sum((row) => row.general),
        general,
        `${where} general votes`,
      );
      same(
        sum((row) => row.postal),
        postal,
        `${where} postal votes`,
      );
      same(
        sum((row) => row.total),
        all,
        `${where} total votes`,
      );
      seat.total = all ?? null;
      continue;
    }
    if (seat.total !== null) unrecognised(line);
    const cells = columns(line, RESULT_COLUMNS, RESULT_BOUNDS);
    if (cells.serial.length === 0 && line.cells.length === cells.name.length + cells.party.length) {
      const previous = seat.candidates.at(-1);
      if (previous === undefined) ingestFail(`${where}: a name continues before any candidate`);
      previous.nameParts.push(...cells.name);
      previous.partyParts.push(...cells.party);
      continue;
    }
    expectNext(cells.serial.join(" "), seat.candidates.length, line);
    const count = (column: "general" | "postal" | "total" | "age") =>
      parseCount(single(cells[column], column, where), where);
    checkPercent(
      single(cells.ofElectors, "% of electors", where),
      count("total"),
      seat.electors,
      where,
    );
    seat.candidates.push({
      ...cited(line),
      seat: seat.name,
      name: "",
      nameParts: [...cells.name],
      party: "",
      partyParts: [single(cells.party, "party", where)],
      symbol: null,
      sex: single(cells.sex, "sex", where),
      age: count("age"),
      category: single(cells.category, "category", where),
      general: count("general"),
      postal: count("postal"),
      total: count("total"),
    });
  }
  for (const seat of seats) {
    if (seat.total === null) ingestFail(`${at(seat.heading)}: ${seat.name} has no TOTAL line`);
  }
  return seats;
};

const WINNER_COLUMNS = ["serial", "seat", "winner", "party"] as const;
const WINNER_BOUNDS = [130, 240, 400] as const;

const readWinners = (lines: readonly Located[], state: string) => {
  const isStateHeading = (line: Located) =>
    line.cells.length === 1 && (line.cells[0]?.x ?? 0) < 104 && CAPITALISED.test(line.text);
  const winners: { seat: string; winner: string[]; party: string }[] = [];
  for (const line of linesOfState(lines, state, isStateHeading)) {
    if (line.text === "PARTY WISE SUMMARY") break;
    if (line.cells.length === 1 && /^\d+$/.test(line.text)) continue;
    const cells = columns(line, WINNER_COLUMNS, WINNER_BOUNDS);
    if (cells.serial.length === 0 && cells.winner.length === line.cells.length) {
      winners.at(-1)?.winner.push(...cells.winner);
    } else if (/^\d+$/.test(cells.serial.join(" ")) && line.cells.length >= 4) {
      winners.push({
        seat: cells.seat.join(" "),
        winner: [...cells.winner],
        party: single(cells.party, "party", at(line)),
      });
    } else if (!isRunningTitle(line)) {
      unrecognised(line);
    }
  }
  return winners.map(({ seat, winner, party }) => ({
    seat,
    winner: winner.join(" "),
    party,
    votes: null,
    runnerUpVotes: null,
    margin: null,
  }));
};

const STATE_LINE = /^State-UT Code & Name : \S+ - (.+)$/;
const SEAT_LINE = /^PC No\. & Name : (\d+) - (.+)$/;
const AC_LINE = /^AC Number and AC Name : (\d+) - (.+)$/;
const SEGMENT_COLUMNS = ["serial", "name", "party", "votes"] as const;
const SEGMENT_BOUNDS = [86, 300, 380] as const;
const SEGMENT_TOTAL = /^Total Valid Votes for the AC ?: (\d+)$/;
const SEGMENT_NOTHING =
  /^(?:GENERAL ELECTIONS - INDIA, 2009|Candidate No & Name|Total Valid Votes for the (?:PC|State)|Total Valid Postal Ballots for the PC|\d+$)/;
const POSTAL_LIST = "Valid Postal Ballots for each candidate in the PC";

const readSegments = (lines: readonly Located[], state: string) => {
  const segments: (SegmentLine & Wrapped)[] = [];
  const seats = new Map<number, string>();
  let inState = false;
  let inPostalList = false;
  let seat: { number: number } | null = null;
  let ac: { number: number; name: string; heading: Located; count: number } | null = null;
  const leaveAc = () => {
    if (ac !== null) ingestFail(`${at(ac.heading)}: AC ${ac.number} has no total of valid votes`);
  };
  for (const line of lines) {
    const where = at(line);
    const stateLine = STATE_LINE.exec(line.text);
    if (stateLine !== null) {
      leaveAc();
      inState = stateLine[1] === state;
      seat = null;
      ac = null;
      continue;
    }
    if (!inState || SEGMENT_NOTHING.test(line.text)) continue;
    const seatLine = SEAT_LINE.exec(line.text);
    if (seatLine !== null) {
      leaveAc();
      seat = { number: parseCount(seatLine[1] ?? "", where) };
      const name = seatLine[2] ?? "";
      if ((seats.get(seat.number) ?? name) !== name) ingestFail(`${where}: PC has two names`);
      seats.set(seat.number, name);
      ac = null;
      continue;
    }
    const acLine = AC_LINE.exec(line.text);
    if (acLine !== null) {
      leaveAc();
      inPostalList = false;
      ac = {
        number: parseCount(acLine[1] ?? "", where),
        name: acLine[2] ?? "",
        heading: line,
        count: 0,
      };
      continue;
    }
    if (line.text === POSTAL_LIST) {
      leaveAc();
      inPostalList = true;
      ac = null;
      continue;
    }
    if (inPostalList) continue;
    if (seat === null || ac === null) {
      unrecognised(line);
      continue;
    }
    const total = SEGMENT_TOTAL.exec(line.text);
    if (total !== null) {
      const votes = segments.slice(-ac.count).reduce((sum, row) => sum + row.votes, 0);
      same(votes, parseCount(total[1] ?? "", where), `${where} votes in AC ${ac.number}`);
      ac = null;
      continue;
    }
    const cells = columns(line, SEGMENT_COLUMNS, SEGMENT_BOUNDS);
    if (line.cells.length === cells.name.length + cells.party.length) {
      segments.at(-1)?.nameParts.push(...cells.name);
      segments.at(-1)?.partyParts.push(...cells.party);
      continue;
    }
    expectNext(cells.serial.join(" "), ac.count, line);
    ac.count += 1;
    segments.push({
      sheet: null,
      row: ac.count,
      page: ac.heading.page,
      seatNumber: seat.number,
      acNumber: ac.number,
      acName: ac.name,
      electors: null,
      nota: null,
      candidate: "",
      nameParts: [...cells.name],
      party: "",
      partyParts: [single(cells.party, "party", where)],
      votes: parseCount(single(cells.votes, "votes", where), where),
    });
  }
  leaveAc();
  return {
    seats,
    lines: segments.map(({ nameParts, partyParts, ...line }) => {
      const { name, party } = unwrap({ nameParts, partyParts });
      return { ...line, candidate: name, party };
    }),
  };
};

export const read2009Reports = (
  pages: {
    readonly results: readonly PdfPage[];
    readonly winners: readonly PdfPage[];
    readonly segments: readonly PdfPage[];
    readonly parties: readonly PdfPage[];
  },
  state: string,
): LokSabhaReports => {
  const results = readResults(locate(pages.results), state);
  const segments = readSegments(locate(pages.segments), state);
  return {
    unlistedParties: [],
    seatsWithoutWinnerLine: [],
    parties: readParties(locate(pages.parties)),
    winners: readWinners(locate(pages.winners), state),
    segments: segments.lines,
    results: results.flatMap((seat) =>
      seat.candidates.map(({ nameParts, partyParts, ...line }) => ({
        ...line,
        ...unwrap({ nameParts, partyParts }),
      })),
    ),
    seats: results.map((seat): SeatLine => {
      const printed = splitReservationSuffix(segments.seats.get(seat.number) ?? "");
      same(seat.name, printed.name, `PC ${seat.number} name`);
      return {
        ...cited(seat.heading),
        number: seat.number,
        name: seat.name,
        reservation: printed.reservation ?? "GEN",
        electors: seat.electors,
        validVotes: seat.total,
        polledVotes: null,
      };
    }),
  };
};
