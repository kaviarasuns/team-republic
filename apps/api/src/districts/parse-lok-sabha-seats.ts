import { ingestFail } from "../ingest/errors.ts";
import {
  cellsOf,
  count,
  countsOf,
  type ElectorCounts,
  type Reservation,
  sameCounts,
  sumOf,
} from "./parse-ac-list.ts";

export interface LokSabhaSeatRow {
  readonly number: number;
  readonly name: string;
  readonly category: string;
  readonly segments: ReadonlyArray<{
    readonly acNumber: number;
    readonly electors: ElectorCounts;
  }>;
}

export interface LokSabhaSeatEntry {
  readonly number: number;
  readonly nameEn: string;
  readonly nameTa: string;
  readonly reservation: Reservation;
  readonly acNumbers: ReadonlyArray<number>;
}

const COLUMNS = 9;
const COUNTS = 4;

export const parseLokSabhaSeats = (html: string): ReadonlyArray<LokSabhaSeatRow> => {
  const tables = html.match(/<table\b/gi)?.length ?? 0;
  if (tables !== 1) ingestFail(`expected one table, found ${tables}`);
  const [header, ...body] = [...html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map((match) =>
    cellsOf(match[1] ?? ""),
  );
  if (header?.length !== COLUMNS || header.some((cell) => !cell.heading)) {
    ingestFail(`the first table row is not ${COLUMNS} heading cells`);
  }

  const seats: LokSabhaSeatRow[] = [];
  let open: {
    number: number;
    name: string;
    category: string;
    rows: number;
    segments: LokSabhaSeatRow["segments"][number][];
  } | null = null;
  let grandTotalSeen = false;

  for (const [index, cells] of body.entries()) {
    const where = `table row ${index + 2}`;
    if (grandTotalSeen) ingestFail(`${where}: row after the grand total`);

    if (cells.length === 1 + COUNTS) {
      const counts = countsOf(cells.slice(1), where);
      if (open === null) {
        if (!sameCounts(counts, sumOf(seats.flatMap((seat) => seat.segments)))) {
          ingestFail(`${where}: grand total is not the sum of every row`);
        }
        grandTotalSeen = true;
        continue;
      }
      if (open.segments.length !== open.rows) {
        ingestFail(
          `${where}: ${open.name} has ${open.segments.length} rows, its cell spans ${open.rows}`,
        );
      }
      if (!sameCounts(counts, sumOf(open.segments))) {
        ingestFail(`${where}: ${open.name} total is not the sum of its rows`);
      }
      const { rows: _, ...seat } = open;
      seats.push(seat);
      open = null;
      continue;
    }

    if (cells.length === COLUMNS) {
      if (open !== null) ingestFail(`${where}: ${open.name} has no total row`);
      const number = count(cells[1], where);
      if (number !== seats.length + 1) {
        ingestFail(`${where}: Lok Sabha seat ${number}, expected ${seats.length + 1}`);
      }
      const title = /^(\S.*?)\s*-\s*(\S+)$/.exec(cells[2]?.text ?? "");
      if (title === null) {
        ingestFail(
          `${where}: expected "<name> - <category>", got ${JSON.stringify(cells[2]?.text)}`,
        );
      }
      const rows = cells[1]?.rowspan ?? 1;
      open = { number, name: title[1] ?? "", category: title[2] ?? "", rows, segments: [] };
    } else if (cells.length !== COLUMNS - 2) {
      ingestFail(`${where}: expected 5, 7 or 9 cells, got ${cells.length}`);
    }
    if (open === null) ingestFail(`${where}: Assembly row outside a Lok Sabha seat`);
    open.segments.push({
      acNumber: count(cells.at(-2 - COUNTS), where),
      electors: countsOf(cells.slice(-COUNTS), where),
    });
  }

  if (open !== null) ingestFail(`${open.name} has no total row`);
  if (!grandTotalSeen) ingestFail("the table has no grand total row");
  return seats;
};

const CATEGORIES: Readonly<Record<string, { readonly ta: string; readonly value: Reservation }>> = {
  GEN: { ta: "பொது", value: "GEN" },
  SC: { ta: "SC", value: "SC" },
};

export const combineLokSabhaSeats = (
  english: ReadonlyArray<LokSabhaSeatRow>,
  tamil: ReadonlyArray<LokSabhaSeatRow>,
  expected: { readonly seats: number; readonly acs: number },
): ReadonlyArray<LokSabhaSeatEntry> => {
  if (english.length !== expected.seats || tamil.length !== expected.seats) {
    ingestFail(
      `expected ${expected.seats} Lok Sabha seats, the English page has ${english.length} and the Tamil page ${tamil.length}`,
    );
  }
  const entries = english.map((en, index): LokSabhaSeatEntry => {
    const ta = tamil[index]!;
    const where = `Lok Sabha seat ${en.number}`;
    const sameSegments =
      ta.segments.length === en.segments.length &&
      ta.segments.every((segment, at) => {
        const other = en.segments[at]!;
        return segment.acNumber === other.acNumber && sameCounts(segment.electors, other.electors);
      });
    if (!sameSegments) ingestFail(`${where}: the Tamil page prints different rows`);
    const category = CATEGORIES[en.category];
    if (category === undefined || category.ta !== ta.category) {
      ingestFail(`${where}: category "${en.category}" in English, "${ta.category}" in Tamil`);
    }
    if (!/^[\p{Script=Tamil}\s]+$/u.test(ta.name)) {
      ingestFail(`${where}: the Tamil page prints "${ta.name}"`);
    }
    return {
      number: en.number,
      nameEn: en.name,
      nameTa: ta.name,
      reservation: category.value,
      acNumbers: en.segments.map((segment) => segment.acNumber),
    };
  });
  const acs = entries.flatMap((entry) => entry.acNumbers).sort((left, right) => left - right);
  if (acs.length !== expected.acs || acs.some((ac, index) => ac !== index + 1)) {
    ingestFail(`the pages do not list ACs 1 to ${expected.acs} once each`);
  }
  return entries;
};
