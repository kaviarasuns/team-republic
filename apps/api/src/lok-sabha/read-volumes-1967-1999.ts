import { ingestFail } from "../ingest/errors.ts";
import {
  at,
  checkMisprint,
  checkPercent,
  expectNext,
  type Located,
  same,
  unrecognised,
} from "../ingest/pdf-report.ts";
import type { Agree } from "./seat-misprints.ts";
import {
  figureOf,
  type SeatSummary,
  type VolumeCandidate,
  type VolumeSeat,
} from "./volume-tables.ts";

const HEADER = "No. CANDIDATE SEX PARTY VOTES %";
const SEAT_HEADING = /^Constituency(?: :)? (\d+)(?: \.)? (.+)$/;
const SEAT_FOOTER =
  /^ELECTORS : (\d+) VOTERS : (\d+) POLL PERCENTAGE : (\d+\.\d{2})% VALID VOTES(?: :)? (\d+)$/;

interface OpenCandidate extends Omit<VolumeCandidate, "name"> {
  readonly serial: number;
  readonly nameParts: string[];
  readonly percent: string;
}

interface Footer {
  readonly electors: number;
  readonly voters: number;
  readonly poll: string;
  readonly valid: number;
}

interface OpenSeat {
  readonly heading: Located;
  readonly number: number;
  readonly name: string;
  readonly candidates: OpenCandidate[];
  footer: Footer | null;
}

const readCandidate = (line: Located): OpenCandidate => {
  const texts = line.cells.map((cell) => cell.text);
  const [sex = "", party = "", votes = "", percent = ""] = texts.slice(-4);
  const numbered = /^(\d+) \. (.+)$/.exec(texts.slice(0, -4).join(" "));
  if (
    numbered === null ||
    !/^[MF]$/.test(sex) ||
    !/^\d+$/.test(votes) ||
    !/^\d+\.\d{2}%$/.test(percent)
  ) {
    return unrecognised(line);
  }
  return {
    at: line,
    serial: Number(numbered[1]),
    nameParts: [numbered[2] ?? ""],
    sex,
    age: null,
    category: null,
    party,
    general: null,
    postal: null,
    votes: Number(votes),
    percent: percent.slice(0, -1),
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
    if (line.text === HEADER || /^\d+$/.test(line.text)) continue;
    const open = seats.at(-1);
    const heading = SEAT_HEADING.exec(line.text);
    if (heading !== null) {
      if (open?.footer === null) ingestFail(`${at(line)}: PC ${open.number} has no ELECTORS line`);
      expectNext(heading[1], seats.length, line);
      seats.push({
        heading: line,
        number: Number(heading[1]),
        name: heading[2] ?? "",
        candidates: [],
        footer: null,
      });
      continue;
    }
    if (open === undefined || open.footer !== null) return unrecognised(line);
    const footer = SEAT_FOOTER.exec(line.text);
    if (footer !== null) {
      open.footer = {
        electors: Number(footer[1]),
        voters: Number(footer[2]),
        poll: footer[3] ?? "",
        valid: Number(footer[4]),
      };
      continue;
    }
    const above = open.candidates.at(-1);
    if (line.cells.length === 1 && above !== undefined) {
      above.nameParts.push(line.text);
      continue;
    }
    open.candidates.push(readCandidate(line));
  }
  return seats;
};

const checkCandidates = (
  { number, candidates }: OpenSeat,
  footer: Footer,
  numberedOutOfOrder: readonly number[],
) => {
  const where = `PC ${number}`;
  same(
    candidates.reduce((sum, { votes }) => sum + votes, 0),
    footer.valid,
    `${where} valid votes`,
  );
  const serials = candidates.map(({ serial }) => serial);
  checkMisprint(
    serials.every((serial, index) => serial === index + 1),
    numberedOutOfOrder.includes(number),
    where,
    `candidates are numbered ${serials.join(", ")}`,
  );
  candidates.forEach(({ votes, percent }, index) => {
    const above = candidates[index - 1];
    if (above !== undefined && above.votes < votes) {
      ingestFail(`${where}: line ${index + 1} has more votes than the one above`);
    }
    checkPercent(percent, votes, footer.valid, `${where} line ${index + 1}`);
  });
};

const checkTurnout = (number: number, footer: Footer, summary: SeatSummary, agree: Agree) => {
  checkPercent(footer.poll, footer.voters, footer.electors, `PC ${number} poll percentage`);
  if (footer.voters > footer.electors) {
    ingestFail(`PC ${number}: ${footer.voters} voters from ${footer.electors} electors`);
  }
  const figure = (key: string) => figureOf(summary, key);
  const electorsAdded = figure("II GENERAL") + figure("II SERVICE");
  const votersAdded = figure("III GENERAL") + figure("III POSTAL");
  const votesAdded =
    footer.valid +
    figure("IV REJECTED") +
    figure("IV MISSING") +
    (summary.figures.get("IV BALLOT PAPER SET APART") ?? 0);
  agree(number, "summary electors", footer.electors, figure("II TOTAL"));
  agree(number, "summary electors added up", footer.electors, electorsAdded);
  agree(number, "summary voters", footer.voters, figure("III TOTAL"));
  agree(number, "summary voters added up", footer.voters, votersAdded);
  agree(number, "summary votes polled", footer.voters, figure("IV POLLED"));
  agree(number, "summary valid votes", footer.valid, figure("IV VALID"));
  agree(number, "summary votes added up", footer.voters, votesAdded);
};

export const readSeats1967To1999 = (
  lines: readonly Located[],
  summaryOf: (seat: number) => SeatSummary,
  numberedOutOfOrder: readonly number[],
  agree: Agree,
): readonly VolumeSeat[] =>
  readSeats(lines).map((seat) => {
    const { heading, number, name, footer } = seat;
    if (footer === null) ingestFail(`PC ${number}: no ELECTORS line`);
    checkCandidates(seat, footer, numberedOutOfOrder);
    checkTurnout(number, footer, summaryOf(number), agree);
    return {
      heading,
      number,
      name,
      electors: footer.electors,
      voters: footer.voters,
      valid: footer.valid,
      candidates: seat.candidates.map(toCandidate),
    };
  });
