import { ingestFail } from "../ingest/errors.ts";

export interface ElectorCounts {
  readonly male: number;
  readonly female: number;
  readonly thirdGender: number;
  readonly total: number;
}

export interface AcListRow {
  readonly serial: number;
  readonly districtNumber: number;
  readonly districtName: string;
  readonly acNumber: number;
  readonly acName: string;
  readonly electors: ElectorCounts;
}

export type Reservation = "GEN" | "SC" | "ST";

export interface AcDistrictEntry {
  readonly serial: number;
  readonly acNumber: number;
  readonly acNameEn: string;
  readonly acNameTa: string;
  readonly reservation: Reservation;
  readonly districtNumber: number;
  readonly districtEn: string;
  readonly districtTa: string;
}

export interface Cell {
  readonly heading: boolean;
  readonly text: string;
  readonly rowspan: number | null;
}

const ENTITIES: Readonly<Record<string, string>> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

const decode = (markup: string): string =>
  markup
    .replace(/<[^>]*>/g, "")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (entity, name: string) => {
      if (name.startsWith("#x") || name.startsWith("#X")) {
        return String.fromCodePoint(Number.parseInt(name.slice(2), 16));
      }
      if (name.startsWith("#")) return String.fromCodePoint(Number(name.slice(1)));
      return ENTITIES[name.toLowerCase()] ?? entity;
    })
    .replace(/\s+/g, " ")
    .trim();

export const cellsOf = (rowMarkup: string): Cell[] =>
  [...rowMarkup.matchAll(/<(td|th)\b([^>]*)>([\s\S]*?)<\/\1>/gi)].map((match) => {
    const rowspan = /\browspan\s*=\s*["']?(\d+)/i.exec(match[2] ?? "")?.[1];
    return {
      heading: match[1]?.toLowerCase() === "th",
      text: decode(match[3] ?? ""),
      rowspan: rowspan === undefined ? null : Number(rowspan),
    };
  });

export const count = (cell: Cell | undefined, where: string): number => {
  const text = cell?.text ?? "";
  if (!/^\d+$/.test(text)) ingestFail(`${where}: expected a count, got ${JSON.stringify(text)}`);
  return Number(text);
};

export const countsOf = (cells: ReadonlyArray<Cell>, where: string): ElectorCounts => {
  if (cells.length !== 4) ingestFail(`${where}: expected 4 elector counts, got ${cells.length}`);
  const [male, female, thirdGender, total] = cells.map((cell) => count(cell, where)) as [
    number,
    number,
    number,
    number,
  ];
  if (male + female + thirdGender !== total) {
    ingestFail(`${where}: ${male} + ${female} + ${thirdGender} is not the printed total ${total}`);
  }
  return { male, female, thirdGender, total };
};

export const sumOf = (rows: ReadonlyArray<Pick<AcListRow, "electors">>): ElectorCounts =>
  rows.reduce(
    (sum, row) => ({
      male: sum.male + row.electors.male,
      female: sum.female + row.electors.female,
      thirdGender: sum.thirdGender + row.electors.thirdGender,
      total: sum.total + row.electors.total,
    }),
    { male: 0, female: 0, thirdGender: 0, total: 0 },
  );

export const sameCounts = (left: ElectorCounts, right: ElectorCounts) =>
  left.male === right.male &&
  left.female === right.female &&
  left.thirdGender === right.thirdGender &&
  left.total === right.total;

const numbered = (cell: Cell | undefined, where: string) => {
  const match = /^(\d+)\s*-\s*(\S.*)$/.exec(cell?.text ?? "");
  if (match === null) {
    ingestFail(`${where}: expected "<number>-<name>", got ${JSON.stringify(cell?.text ?? "")}`);
  }
  return { number: Number(match[1]), name: match[2] ?? "" };
};

export const parseAcList = (html: string): ReadonlyArray<AcListRow> => {
  const tables = html.match(/<table\b/gi)?.length ?? 0;
  if (tables !== 1) ingestFail(`expected one table, found ${tables}`);
  const [header, ...body] = [...html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map((match) =>
    cellsOf(match[1] ?? ""),
  );
  if (header === undefined || header.length !== 7 || header.some((cell) => !cell.heading)) {
    ingestFail("the first table row is not 7 heading cells");
  }

  const rows: AcListRow[] = [];
  let district: { number: number; name: string; remaining: number; rows: AcListRow[] } | null =
    null;
  let lastDistrictNumber = 0;
  let grandTotalSeen = false;

  for (const [index, cells] of body.entries()) {
    const where = `table row ${index + 2}`;
    if (grandTotalSeen) ingestFail(`${where}: row after the grand total`);

    if (cells[0]?.heading === true) {
      const counts = countsOf(cells.slice(1), where);
      if (district !== null) {
        if (district.remaining !== 0) {
          ingestFail(
            `${where}: district ${district.name} total comes ${district.remaining} rows early`,
          );
        }
        if (!sameCounts(counts, sumOf(district.rows))) {
          ingestFail(`${where}: district ${district.name} total is not the sum of its rows`);
        }
        district = null;
      } else {
        if (!sameCounts(counts, sumOf(rows))) {
          ingestFail(`${where}: grand total is not the sum of every row`);
        }
        grandTotalSeen = true;
      }
      continue;
    }

    const serial = count(cells[0], where);
    if (serial !== rows.length + 1)
      ingestFail(`${where}: serial ${serial}, expected ${rows.length + 1}`);
    let rest = cells.slice(1);
    if (rest.length === 6) {
      if (district !== null) {
        ingestFail(`${where}: district ${district.name} has no total row`);
      }
      const opening = rest[0];
      const { number, name } = numbered(opening, where);
      if (number !== lastDistrictNumber + 1) {
        ingestFail(`${where}: district ${number}, expected ${lastDistrictNumber + 1}`);
      }
      if (opening?.rowspan === null || opening?.rowspan === undefined || opening.rowspan < 1) {
        ingestFail(`${where}: district ${name} does not say how many rows it spans`);
      }
      district = { number, name, remaining: opening.rowspan, rows: [] };
      lastDistrictNumber = number;
      rest = rest.slice(1);
    } else if (rest.length !== 5) {
      ingestFail(`${where}: expected 6 or 7 cells, got ${cells.length}`);
    }
    if (district === null || district.remaining === 0) {
      ingestFail(`${where}: AC row outside a district`);
    }
    const ac = numbered(rest[0], where);
    const row: AcListRow = {
      serial,
      districtNumber: district.number,
      districtName: district.name,
      acNumber: ac.number,
      acName: ac.name,
      electors: countsOf(rest.slice(1), where),
    };
    rows.push(row);
    district.rows.push(row);
    district.remaining -= 1;
  }

  if (district !== null) ingestFail(`district ${district.name} has no total row`);
  if (!grandTotalSeen) ingestFail("the table has no grand total row");
  return rows;
};

const RESERVATION_SUFFIX = /\s*\((SC|ST)\)$/;

export const combineAcLists = (
  english: ReadonlyArray<AcListRow>,
  tamil: ReadonlyArray<AcListRow>,
  expectedAcs: number,
): ReadonlyArray<AcDistrictEntry> => {
  if (english.length !== tamil.length) {
    ingestFail(`English page has ${english.length} ACs, Tamil page ${tamil.length}`);
  }
  const entries = english.map((en, index): AcDistrictEntry => {
    const ta = tamil[index];
    const where = `row ${en.serial} (AC ${en.acNumber})`;
    if (
      ta === undefined ||
      ta.serial !== en.serial ||
      ta.acNumber !== en.acNumber ||
      ta.districtNumber !== en.districtNumber ||
      !sameCounts(ta.electors, en.electors)
    ) {
      ingestFail(`${where}: the Tamil page prints a different row`);
    }
    return {
      serial: en.serial,
      acNumber: en.acNumber,
      acNameEn: en.acName,
      acNameTa: ta.acName,
      reservation: (RESERVATION_SUFFIX.exec(en.acName)?.[1] as Reservation | undefined) ?? "GEN",
      districtNumber: en.districtNumber,
      districtEn: en.districtName,
      districtTa: ta.districtName,
    };
  });
  const numbers = entries.map((entry) => entry.acNumber).sort((left, right) => left - right);
  const expected = Array.from({ length: expectedAcs }, (_, index) => index + 1);
  if (numbers.join(",") !== expected.join(",")) {
    ingestFail(`the pages do not list ACs 1 to ${expectedAcs} once each`);
  }
  for (const entry of entries) {
    for (const name of [entry.acNameTa, entry.districtTa]) {
      if (!/\p{Script=Tamil}/u.test(name)) {
        ingestFail(`AC ${entry.acNumber}: the Tamil page prints "${name}"`);
      }
    }
    const namesake = entries.find((other) => other.acNameEn === entry.districtEn);
    if (namesake !== undefined && namesake.acNameTa !== entry.districtTa) {
      ingestFail(
        `${entry.districtEn} is "${entry.districtTa}" as a district and "${namesake.acNameTa}" as AC ${namesake.acNumber}`,
      );
    }
  }
  return entries;
};
