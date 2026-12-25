import { parseCount } from "../ingest/cell-value.ts";
import { isReservation } from "../ingest/constituency-name.ts";
import { ingestFail } from "../ingest/errors.ts";
import { lineText, type PdfCell, type PdfLine, type PdfPage } from "../ingest/pdf-text.ts";
import {
  INDEPENDENT,
  type LokSabhaReports,
  nameKey,
  NOTA,
  type ResultLine,
  type SeatLine,
  type SegmentLine,
} from "./report-lines.ts";

const SEAT =
  /^Number & Name of Parliamentary Constituency: (\d+) : (.+?) Type of Constituency: (\S+)$/;
const SERIAL = /^(\d+)\.$/;
const TABLE_HEADING = /\(in Block letters\)|^Votes Votes$/;
const TOTAL_LINE = /^Total \d/;
const NAME_RIGHT = 135;
const PARTY = { left: 226, right: 269 };
const SYMBOL = { left: 269, right: 306 };
const VOTES_LEFT = 306;
const AC_LEFT = 300;

export interface IndexCard {
  readonly seat: SeatLine;
  readonly results: readonly (ResultLine & { readonly partyName: string | null })[];
  readonly segments: readonly (SegmentLine & { readonly partyName: string | null })[];
}

interface Block {
  readonly page: number;
  readonly row: number;
  readonly line: PdfLine;
  readonly near: readonly PdfLine[];
}

const figure = (pages: readonly PdfPage[], label: string): number => {
  const found = pages.flatMap(({ lines }) =>
    lines.filter((line) => line.cells.some((cell) => cell.text === label)),
  );
  const [line] = found;
  const value = line?.cells.at(-1)?.text;
  if (found.length !== 1 || value === undefined) {
    ingestFail(`index card: ${JSON.stringify(label)} is printed ${found.length} times`);
  }
  return parseCount(value, label);
};

const serialOf = (line: PdfLine) => SERIAL.exec(line.cells[0]?.text ?? "")?.[1];

const candidateBlocks = (pages: readonly PdfPage[], figures: number): readonly Block[] =>
  pages.flatMap(({ page, lines }) => {
    const isCandidateLine = (line: PdfLine) =>
      serialOf(line) !== undefined &&
      line.cells.filter((cell) => cell.x >= VOTES_LEFT).length === figures;
    const rows = lines.flatMap((line, index) => (isCandidateLine(line) ? [{ line, index }] : []));
    const headingEnd = lines.findLastIndex((line) => TABLE_HEADING.test(lineText(line)));
    return rows.map(({ line, index }) => ({
      page,
      row: index + 1,
      line,
      near: lines.filter((other, position) => {
        if (position <= headingEnd || TOTAL_LINE.test(lineText(other))) return false;
        const nearest = rows.reduce((best, row) =>
          Math.abs(row.line.y - other.y) < Math.abs(best.line.y - other.y) ? row : best,
        );
        return nearest.index === index && Math.abs(line.y - other.y) < 20;
      }),
    }));
  });

const textBetween = (lines: readonly PdfLine[], left: number, right: number): string =>
  lines
    .flatMap((line) => line.cells.filter((cell) => cell.x >= left && cell.x < right))
    .map((cell: PdfCell) => cell.text)
    .join(" ");

const segmentHeadings = (pages: readonly PdfPage[]): readonly number[] => {
  for (const { lines } of pages) {
    for (const line of lines) {
      const numbers = line.cells
        .filter((cell) => cell.x > AC_LEFT)
        .flatMap((cell) => [...cell.text.matchAll(/(\d+) :/g)].map((match) => Number(match[1])));
      if (numbers.length > 1) return numbers;
    }
  }
  return ingestFail("index card: no Assembly segment headings");
};

const segmentElectors = (pages: readonly PdfPage[], acNumbers: readonly number[]) => {
  const seats = new Map<number, { name: string; electors: number }>();
  for (const { lines } of pages) {
    for (const line of lines) {
      const match = /^(\d+) ([A-Za-z][A-Za-z ]*?) (\d+(?: \d+)+)$/.exec(lineText(line));
      const number = Number(match?.[1]);
      const figures = (match?.[3] ?? "").split(" ").map(Number);
      if (match === null || !acNumbers.includes(number) || figures.length !== 16) continue;
      seats.set(number, { name: match[2] ?? "", electors: figures.at(-1) ?? 0 });
    }
  }
  return seats;
};

export const readIndexCard = (pages: readonly PdfPage[], state: string): IndexCard => {
  const heading = pages
    .flatMap(({ page, lines }) => lines.map((line, index) => ({ page, row: index + 1, line })))
    .find(({ line }) => SEAT.test(lineText(line)));
  const [, number = "", name = "", type = ""] =
    SEAT.exec(heading === undefined ? "" : lineText(heading.line)) ?? [];
  if (heading === undefined || !isReservation(type)) ingestFail("index card: no constituency line");
  if (!pages.some(({ lines }) => lines.some((l) => lineText(l).startsWith(`State: ${state}`)))) {
    ingestFail(`index card: not a card of ${state}`);
  }
  const seatNumber = parseCount(number, "index card constituency");

  const acNumbers = segmentHeadings(pages);
  const acSeats = segmentElectors(pages, acNumbers);
  if (acSeats.size !== acNumbers.length) {
    ingestFail(`index card: electors for ${acSeats.size} of ${acNumbers.length} segments`);
  }

  const blocks = candidateBlocks(pages, acNumbers.length + 2);
  const rows = blocks.map((block, index) => {
    const where = `index card candidate ${index + 1}`;
    if (Number(serialOf(block.line)) !== index + 1) {
      ingestFail(`${where}: the serial is ${serialOf(block.line)}`);
    }
    const [sex, age, category, ...more] = block.line.cells.filter(
      (cell) => cell.x >= NAME_RIGHT && cell.x < PARTY.left,
    );
    const votes = block.line.cells
      .filter((cell) => cell.x >= VOTES_LEFT)
      .map((cell) => parseCount(cell.text, where));
    const postal = votes.at(-2);
    const total = votes.at(-1);
    if (
      sex === undefined ||
      age === undefined ||
      category === undefined ||
      more.length > 0 ||
      postal === undefined ||
      total === undefined ||
      votes.length !== acNumbers.length + 2
    ) {
      ingestFail(`${where}: unexpected cells ${JSON.stringify(lineText(block.line))}`);
    }
    const byAc = votes.slice(0, acNumbers.length);
    const partyName = textBetween(block.near, PARTY.left, PARTY.right);
    return {
      block,
      byAc,
      result: {
        sheet: null,
        row: block.row,
        page: block.page,
        seat: name,
        name: textBetween(block.near, 57, NAME_RIGHT),
        party: "",
        partyName: partyName === "Independent" ? null : partyName,
        symbol: textBetween(block.near, SYMBOL.left, SYMBOL.right),
        sex: sex.text,
        age: parseCount(age.text, where),
        category: category.text,
        general: byAc.reduce((sum, count) => sum + count, 0),
        postal,
        total,
      },
    };
  });

  const notaGeneral = figure(pages, "Votes polled for 'NOTA' on EVM");
  const notaPostal = figure(pages, "Postal votes polled for 'NOTA'");
  const validVotes = figure(pages, "Total valid votes [IV(7) + V(6)]");
  if (rows.reduce((sum, { result }) => sum + result.general, 0) !== figure(pages, EVM_VALID)) {
    ingestFail("index card: the candidates' votes on voting machines do not add up");
  }
  const contested = pages[0]?.lines.find((line) => line.cells[1]?.text === "Contested");
  if (Number(contested?.cells.at(-1)?.text) !== rows.length) {
    ingestFail(`index card: ${rows.length} candidates read, another number contested`);
  }

  const cite = { sheet: null, row: heading.row, page: heading.page };
  return {
    seat: {
      ...cite,
      number: seatNumber,
      name,
      reservation: type,
      electors: [...acSeats.values()].reduce((sum, { electors }) => sum + electors, 0),
      validVotes,
      polledVotes: figure(pages, "Total votes polled [IV(1) + V(1+2)]"),
    },
    results: [
      ...rows.map(({ result }) => result),
      {
        ...cite,
        seat: name,
        name: NOTA,
        party: NOTA,
        partyName: null,
        symbol: null,
        sex: null,
        age: null,
        category: null,
        general: notaGeneral,
        postal: notaPostal,
        total: figure(pages, "Total votes polled for 'NOTA' [IV(5) + V(4)]"),
      },
    ],
    segments: acNumbers.flatMap((acNumber, column) =>
      rows.map(({ block, byAc, result }, index) => ({
        sheet: null,
        row: index + 1,
        page: block.page,
        seatNumber,
        acNumber,
        acName: acSeats.get(acNumber)?.name ?? "",
        electors: acSeats.get(acNumber)?.electors ?? null,
        nota: null,
        candidate: result.name,
        party: "",
        partyName: result.partyName,
        votes: byAc[column] ?? 0,
      })),
    ),
  };
};

const EVM_VALID = "Total valid votes counted from EVM [1-6]";

export const addIndexCard = (reports: LokSabhaReports, card: IndexCard): LokSabhaReports => {
  const abbreviationOf = (partyName: string | null, party: string): string => {
    if (party !== "") return party;
    if (partyName === null) return INDEPENDENT;
    const named = reports.parties.filter(
      (entry) => nameKey(entry.name ?? "") === nameKey(partyName),
    );
    const [found] = named;
    if (named.length === 0) return partyName;
    if (found === undefined || named.length !== 1) {
      ingestFail(`index card: party ${partyName} is ${named.length} times in the parties list`);
    }
    return found.abbreviation;
  };
  const withParty = <A extends { readonly party: string; readonly partyName: string | null }>({
    partyName,
    ...line
  }: A) => ({ ...line, party: abbreviationOf(partyName, line.party) });
  const results = card.results.map(withParty);
  const listed = new Set([
    INDEPENDENT,
    NOTA,
    ...reports.parties.map((entry) => entry.abbreviation),
  ]);
  return {
    ...reports,
    unlistedParties: results
      .filter((line) => !listed.has(line.party))
      .map(({ sheet, row, page, party }) => ({ sheet, row, page, name: party })),
    seats: [...reports.seats, card.seat],
    results: [...reports.results, ...results],
    segments: [...reports.segments, ...card.segments.map(withParty)],
    seatsWithoutWinnerLine: [...reports.seatsWithoutWinnerLine, card.seat.number],
  };
};
