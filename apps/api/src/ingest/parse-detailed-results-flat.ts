import type { Row, Worksheet } from "exceljs";
import { cell, parseCount, parseOptionalCount } from "./cell-value.ts";
import { splitReservationSuffix } from "./constituency-name.ts";
import { ingestFail } from "./errors.ts";
import type {
  AdjournedConstituency,
  ParsedCandidate,
  ParsedConstituencyResult,
  ParsedDetailedResults,
  ParsedTotal,
  VoteBreakdown,
} from "./parse-detailed-results.ts";

/**
 * The flat "Detailed Results.xlsx" layout (2016, inspected 2026-11-30): one
 * sheet, a title row, then this exact header:
 *
 * Constituency No. | Constituency Name | Candidate Name | Candidate Sex |
 * Candidate Age | Candidate Category | Party Name | VALID VOTES POLLED in
 * General | VALID VOTES POLLED in Postal | Total Valid Votes | Total Electors |
 * Total Votes
 *
 * Every row is one candidate or the NOTA line ("None of the Above", party
 * NOTA). "Party Name" holds the abbreviation. There is no rank, no TURN OUT
 * row and no GRAND TOTAL row. Instead every row of a constituency repeats its
 * electors and its "Total Votes", the constituency total of every line,
 * NOTA included; those must be the same on every row of the constituency.
 *
 * A constituency whose poll was adjourned lists its candidates with every
 * vote and electors cell blank. It is returned in `adjourned`, not as a
 * result. A constituency with some blank and some filled vote cells is an
 * error.
 */

export const FLAT_HEADER = [
  "Constituency No.",
  "Constituency Name",
  "Candidate Name",
  "Candidate Sex",
  "Candidate Age",
  "Candidate Category",
  "Party Name",
  "VALID VOTES POLLED in General",
  "VALID VOTES POLLED in Postal",
  "Total Valid Votes",
  "Total Electors",
  "Total Votes",
] as const;

const COL = {
  number: 1,
  name: 2,
  candidate: 3,
  sex: 4,
  age: 5,
  category: 6,
  party: 7,
  general: 8,
  postal: 9,
  total: 10,
  electors: 11,
  constituencyTotal: 12,
} as const;

const NOTA_NAME = "None of the Above";
const NOTA_PARTY = "NOTA";

/** True when this row is the flat layout's header. */
export const isFlatHeader = (row: Row, rowNumber: number): boolean =>
  FLAT_HEADER.every((expected, index) => cell(row, index + 1, `row ${rowNumber}`) === expected);

interface FlatRow {
  readonly rowNumber: number;
  readonly row: Row;
}

const VOTE_COLUMNS = [
  COL.general,
  COL.postal,
  COL.total,
  COL.electors,
  COL.constituencyTotal,
] as const;

const allBlank = (rows: readonly FlatRow[]): boolean =>
  rows.every(({ row, rowNumber }) =>
    VOTE_COLUMNS.every((column) => cell(row, column, `row ${rowNumber}`) === ""),
  );

const votesOf = (row: Row, where: string): VoteBreakdown => ({
  generalVotes: parseCount(cell(row, COL.general, where), `${where} general votes`),
  postalVotes: parseCount(cell(row, COL.postal, where), `${where} postal votes`),
  totalVotes: parseCount(cell(row, COL.total, where), `${where} total votes`),
});

/** The one value a column holds on every row of a constituency. */
const sameOnEveryRow = (rows: readonly FlatRow[], column: number, what: string, where: string) => {
  const values = new Set(rows.map(({ row, rowNumber }) => cell(row, column, `row ${rowNumber}`)));
  if (values.size !== 1) {
    ingestFail(`${where}: ${what} is not the same on every row (${[...values].join(", ")})`);
  }
  return [...values][0] ?? "";
};

const readConstituency = (
  sheet: string,
  number: number,
  printedName: string,
  rows: readonly FlatRow[],
): ParsedConstituencyResult => {
  const { name, reservation } = splitReservationSuffix(printedName);
  const where = `AC ${number} ${name}`;
  const electors = parseCount(
    sameOnEveryRow(rows, COL.electors, "Total Electors", where),
    `${where} total electors`,
  );
  const firstRow = rows[0];
  if (firstRow === undefined) ingestFail(`${where}: no rows`);
  const constituencyTotal = parseCount(
    sameOnEveryRow(rows, COL.constituencyTotal, "Total Votes", where),
    `${where} Total Votes`,
  );

  let nota: ParsedTotal | null = null;
  const candidates: ParsedCandidate[] = [];
  for (const { row, rowNumber } of rows) {
    const at = `row ${rowNumber}`;
    const candidateName = cell(row, COL.candidate, at);
    const party = cell(row, COL.party, at);
    const isNotaName = candidateName === NOTA_NAME;
    const isNotaParty = party === NOTA_PARTY;
    if (isNotaName || isNotaParty) {
      if (!isNotaName || !isNotaParty) {
        ingestFail(
          `${at}: ambiguous NOTA line (name ${JSON.stringify(candidateName)}, party ${JSON.stringify(party)})`,
        );
      }
      if (nota !== null) ingestFail(`${at}: ${where} has a second NOTA row`);
      nota = { ...votesOf(row, at), sourceSheet: sheet, sourceRow: rowNumber };
      continue;
    }
    if (candidateName === "") ingestFail(`${at}: candidate name is blank`);
    if (party === "") ingestFail(`${at}: party is blank`);
    const sex = cell(row, COL.sex, at);
    const category = cell(row, COL.category, at);
    candidates.push({
      name: candidateName,
      fileRank: null,
      sex: sex === "" ? null : sex,
      age: parseOptionalCount(cell(row, COL.age, at), `${at} age`),
      category: category === "" ? null : category,
      partyAbbreviation: party,
      // The 2016 layout has no SYMBOL column.
      symbol: null,
      votes: votesOf(row, at),
      sourceSheet: sheet,
      sourceRow: rowNumber,
    });
  }
  if (nota === null) ingestFail(`${where}: no NOTA row`);
  return {
    number,
    name,
    reservationSuffix: reservation,
    electors,
    nota,
    candidates,
    // The layout prints only the total; it sits on every row, so cite the first.
    printedTotal: {
      generalVotes: null,
      postalVotes: null,
      totalVotes: constituencyTotal,
      sourceSheet: sheet,
      sourceRow: firstRow.rowNumber,
    },
  };
};

/** Reads the rows after the flat header. `rows` must start after the header row. */
export const parseFlatDetailedResults = (
  sheet: Worksheet,
  rows: readonly FlatRow[],
): ParsedDetailedResults => {
  const groups: { number: number; printedName: string; rows: FlatRow[] }[] = [];
  const seen = new Set<number>();
  for (const { row, rowNumber } of rows) {
    const where = `row ${rowNumber}`;
    for (let column = FLAT_HEADER.length + 1; column <= row.cellCount; column++) {
      const extra = cell(row, column, where);
      if (extra !== "")
        ingestFail(`${where} column ${column}: unexpected value ${JSON.stringify(extra)}`);
    }
    const numberText = cell(row, COL.number, where);
    if (numberText === "") {
      if (FLAT_HEADER.some((_, index) => cell(row, index + 1, where) !== "")) {
        ingestFail(`${where}: a row with no constituency number`);
      }
      continue;
    }
    const number = parseCount(numberText, `${where} AC number`);
    const printedName = cell(row, COL.name, where);
    if (printedName === "") ingestFail(`${where}: AC name is blank`);
    const current = groups.at(-1);
    if (current !== undefined && current.number === number) {
      if (current.printedName !== printedName) {
        ingestFail(
          `${where}: AC ${number} name changed from ${JSON.stringify(current.printedName)} to ${JSON.stringify(printedName)}`,
        );
      }
      current.rows.push({ row, rowNumber });
      continue;
    }
    if (seen.has(number)) ingestFail(`${where}: AC number ${number} appears twice`);
    seen.add(number);
    groups.push({ number, printedName, rows: [{ row, rowNumber }] });
  }

  const constituencies: ParsedConstituencyResult[] = [];
  const adjourned: AdjournedConstituency[] = [];
  for (const group of groups) {
    const firstRow = group.rows[0];
    if (firstRow === undefined) continue;
    if (allBlank(group.rows)) {
      adjourned.push({
        number: group.number,
        name: splitReservationSuffix(group.printedName).name,
        sourceSheet: sheet.name,
        sourceRow: firstRow.rowNumber,
      });
      continue;
    }
    constituencies.push(readConstituency(sheet.name, group.number, group.printedName, group.rows));
  }
  if (constituencies.length === 0) ingestFail("Detailed Results: no constituency rows");
  return { sheet: sheet.name, constituencies, grandTotal: null, adjourned };
};
