import { read, utils } from "xlsx";
import { ingestFail } from "../ingest/errors.ts";

export type Cell = string | number | boolean | null;

export interface SheetRow {
  readonly sheet: string;
  readonly row: number;
  readonly cells: readonly Cell[];
}

export const readOnlySheet = (bytes: Uint8Array, fileName: string): readonly SheetRow[] => {
  const workbook = read(bytes, { type: "array", cellFormula: false, cellHTML: false });
  const [name, ...others] = workbook.SheetNames;
  const sheet = name === undefined ? undefined : workbook.Sheets[name];
  if (name === undefined || sheet === undefined || others.length > 0) {
    ingestFail(`${fileName}: expected 1 sheet, found ${workbook.SheetNames.length}`);
  }
  if (!String(sheet["!ref"] ?? "").startsWith("A1:")) {
    ingestFail(`${fileName}: the sheet does not start at A1, so row numbers cannot be cited`);
  }
  return utils
    .sheet_to_json<Cell[]>(sheet, { header: 1, raw: true, defval: null, blankrows: true })
    .map((cells, index) => ({ sheet: name, row: index + 1, cells }));
};

const tidy = (value: Cell | undefined) =>
  String(value ?? "")
    .replace(/\s+/g, " ")
    .trim();

export const bodyRows = (
  rows: readonly SheetRow[],
  header: readonly (string | null)[],
  what: string,
): readonly SheetRow[] => {
  const index = rows.findIndex(({ cells }) =>
    header.every((expected, column) => expected === null || tidy(cells[column]) === expected),
  );
  if (index === -1) ingestFail(`${what}: header row not found`);
  return rows.slice(index + 1);
};

export const textAt = ({ cells, row }: SheetRow, column: number, what: string): string => {
  const text = tidy(cells[column]);
  if (text === "") ingestFail(`row ${row}: ${what} is blank`);
  return text;
};

export const countAt = ({ cells, row }: SheetRow, column: number, what: string): number => {
  const value = cells[column];
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    ingestFail(`row ${row}: ${what} is ${JSON.stringify(value)}, expected a count`);
  }
  return value;
};
