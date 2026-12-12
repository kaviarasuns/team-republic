import type { Row, Workbook, Worksheet } from "exceljs";
import { cell, parseCount } from "./cell-value.ts";
import { splitReservationSuffix } from "./constituency-name.ts";
import { STATE_NAME } from "./elections.ts";
import { ingestFail } from "./errors.ts";

export interface ParsedRunnerUp {
  readonly partyAbbreviation: string;
  readonly totalVotes: number;
}

export interface ParsedWinner {
  readonly constituencyNumber: number | null;
  readonly constituencyName: string;
  readonly candidateName: string;
  readonly partyAbbreviation: string;
  readonly totalVotes: number | null;
  readonly runnerUp: ParsedRunnerUp | null;
  readonly margin: number | null;
  readonly ignoreCase: boolean;
  readonly sourceSheet: string;
  readonly sourceRow: number;
}

interface Layout {
  readonly header: readonly string[];
  readonly read: (row: Row, where: string) => Omit<ParsedWinner, "sourceSheet" | "sourceRow">;
  readonly stateColumn: number | null;
  readonly constituencyColumn: number;
}

const required = (value: string, what: string, where: string): string => {
  if (value === "") ingestFail(`${where}: winner row is missing ${what}`);
  return value;
};

const LAYOUTS: readonly Layout[] = [
  {
    header: ["STATE/UT", "CONSTITUENCY", "WINNER", "SEX", "PARTY", "SYMBOL"],
    stateColumn: 1,
    constituencyColumn: 2,
    read: (row, where) => ({
      constituencyNumber: null,
      constituencyName: required(cell(row, 2, where), "a constituency", where),
      candidateName: required(cell(row, 3, where), "a name", where),
      partyAbbreviation: required(cell(row, 5, where), "a party", where),
      totalVotes: null,
      runnerUp: null,
      margin: null,
      ignoreCase: false,
    }),
  },
  {
    header: [
      "SR No.",
      "STATE/UT",
      "AC No.",
      "CONSTITUENCY",
      "Name",
      "SEX",
      "PARTY",
      "SYMBOL",
      "AGE",
      "SOCIAL CATEGORY",
      "VOTES SECURED",
      "Name",
      "SEX",
      "PARTY",
      "VOTES SECURED",
      "WINNING MARGIN",
    ],
    stateColumn: 2,
    constituencyColumn: 4,
    read: (row, where) => ({
      constituencyNumber: parseCount(cell(row, 3, where), `${where} AC number`),
      constituencyName: splitReservationSuffix(
        required(cell(row, 4, where), "a constituency", where),
      ).name,
      candidateName: required(cell(row, 5, where), "a name", where),
      partyAbbreviation: required(cell(row, 7, where), "a party", where),
      totalVotes: parseCount(cell(row, 11, where), `${where} winner votes`),
      runnerUp: {
        partyAbbreviation: required(cell(row, 14, where), "a runner-up party", where),
        totalVotes: parseCount(cell(row, 15, where), `${where} runner-up votes`),
      },
      margin: parseCount(cell(row, 16, where), `${where} winning margin`),
      ignoreCase: false,
    }),
  },
  {
    header: ["Constituency", "AC NO", "Winner", "Sex", "Party"],
    stateColumn: null,
    constituencyColumn: 1,
    read: (row, where) => ({
      constituencyNumber: parseCount(cell(row, 2, where), `${where} AC number`),
      constituencyName: splitReservationSuffix(
        required(cell(row, 1, where), "a constituency", where).toUpperCase(),
      ).name,
      candidateName: required(cell(row, 3, where), "a name", where).toUpperCase(),
      partyAbbreviation: required(cell(row, 5, where), "a party", where),
      totalVotes: null,
      runnerUp: null,
      margin: null,
      ignoreCase: true,
    }),
  },
];

const sheetRows = (sheet: Worksheet): { rowNumber: number; row: Row }[] => {
  const rows: { rowNumber: number; row: Row }[] = [];
  sheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    rows.push({ rowNumber, row });
  });
  return rows;
};

const isDisclaimer = (text: string): boolean =>
  text === "Disclaimer" || text.startsWith("This report is based on Index Cards");

const PARTY_SUMMARY = "PARTY WISE SUMMARY";

const isPartySummary = (row: Row, rowNumber: number): boolean =>
  [1, 2, 3].some((column) => cell(row, column, `winners row ${rowNumber}`) === PARTY_SUMMARY);

const layoutOf = (row: Row, rowNumber: number): Layout | null =>
  LAYOUTS.find((layout) =>
    layout.header.every((expected, index) => cell(row, index + 1, `row ${rowNumber}`) === expected),
  ) ?? null;

export const parseWinners = (workbook: Workbook): readonly ParsedWinner[] => {
  if (workbook.worksheets.length !== 1) {
    ingestFail(
      `Successful candidates: expected 1 sheet, found ${workbook.worksheets.length} (${workbook.worksheets.map((sheet) => sheet.name).join(", ")})`,
    );
  }
  const sheet = workbook.worksheets[0];
  if (sheet === undefined) ingestFail("Successful candidates: workbook has no sheet");

  const rows = sheetRows(sheet);
  const headerIndex = rows.findIndex(({ row, rowNumber }) => layoutOf(row, rowNumber) !== null);
  const headerRow = rows[headerIndex];
  const layout = headerRow === undefined ? null : layoutOf(headerRow.row, headerRow.rowNumber);
  if (layout === null)
    ingestFail(`Successful candidates sheet ${sheet.name}: header row not found`);

  const body = rows.slice(headerIndex + 1);
  const summaryIndex = body.findIndex(({ row, rowNumber }) => isPartySummary(row, rowNumber));
  const winnerRows = summaryIndex === -1 ? body : body.slice(0, summaryIndex);

  const winners: ParsedWinner[] = [];
  const seenNames = new Set<string>();
  const seenNumbers = new Set<number>();
  for (const { row, rowNumber } of winnerRows) {
    const where = `winners row ${rowNumber}`;
    const firstCell = cell(row, 1, where);
    const state = layout.stateColumn === null ? null : cell(row, layout.stateColumn, where);
    const constituencyCell = cell(row, layout.constituencyColumn, where);
    if ((state === null || state === "") && constituencyCell === "") continue;
    if (isDisclaimer(firstCell)) continue;
    if (state !== null && state !== STATE_NAME) {
      ingestFail(`${where}: expected state ${STATE_NAME}, found ${JSON.stringify(state)}`);
    }
    for (let column = layout.header.length + 1; column <= row.cellCount; column++) {
      const extra = cell(row, column, where);
      if (extra !== "")
        ingestFail(`${where} column ${column}: unexpected value ${JSON.stringify(extra)}`);
    }
    const winner = layout.read(row, where);
    if (winner.constituencyNumber === null) {
      if (seenNames.has(winner.constituencyName))
        ingestFail(`${where}: duplicate constituency ${JSON.stringify(winner.constituencyName)}`);
      seenNames.add(winner.constituencyName);
    } else {
      if (seenNumbers.has(winner.constituencyNumber))
        ingestFail(`${where}: duplicate AC number ${winner.constituencyNumber}`);
      seenNumbers.add(winner.constituencyNumber);
    }
    winners.push({ ...winner, sourceSheet: sheet.name, sourceRow: rowNumber });
  }
  if (winners.length === 0) ingestFail("Successful candidates: no winner rows");
  return winners;
};
