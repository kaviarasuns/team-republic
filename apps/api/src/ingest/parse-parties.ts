import type { Row, Workbook, Worksheet } from "exceljs";
import { cell, parseCount } from "./cell-value.ts";
import { ingestFail } from "./errors.ts";

/**
 * Sheet "Worksheet" in "3- List of Political Parties Participated.xlsx".
 *
 * Header: PARTY TYPE | ABBREVIATION | PARTY.
 * Data rows are `<serial> | <abbreviation> | <full name>`. Section labels
 * ("NATIONAL PARTIES", "STATE PARTIES", …) occupy column A, sometimes repeated
 * across the merged row. A disclaimer follows the last row.
 *
 * The 2021 list includes IND (Independent) and NOTA (None of the Above) as
 * party rows. The 2026 list leaves both out and ends with a "Summary Table"
 * block of counts per party type. Its "All Parties (Excluding NOTA and
 * Independents)" row must equal the number of party rows read.
 *
 * 2016 ("List Of Political Parties Participated.xlsx", sheet "WorksheetName")
 * has a title row, then Party Type | Party Name | Party Abbreviation: the name
 * comes before the abbreviation, and the type is a code (N national, S state,
 * U registered unrecognised, O other-state, Z independent, Z1 NOTA) instead of
 * a serial number. IND and NOTA are listed. Some abbreviations are printed in
 * mixed case ("ntk", "GokMK") while Detailed Results prints them in capitals
 * ("NTK", "GOKMK"), so this layout's abbreviations are read in upper case; two
 * that differ only in case are an error.
 */

export interface ParsedParty {
  readonly abbreviation: string;
  readonly name: string;
  readonly sourceSheet: string;
  readonly sourceRow: number;
  /** Set only for a PDF source: the 1-based page in the file. */
  readonly sourcePage?: number;
}

const HEADER = ["PARTY TYPE", "ABBREVIATION", "PARTY"] as const;
const HEADER_2016 = ["Party Type", "Party Name", "Party Abbreviation"] as const;
const PARTY_TYPE_2016 = /^(N|S|U|O|Z|Z1)$/;

const headerAt = (headerCells: readonly string[], row: Row, rowNumber: number): boolean =>
  headerCells.every((expected, index) => cell(row, index + 1, `row ${rowNumber}`) === expected);

/** The 2016 layout: type code | name | abbreviation. */
const parse2016 = (
  sheet: Worksheet,
  body: readonly { rowNumber: number; row: Row }[],
): readonly ParsedParty[] => {
  const parties: ParsedParty[] = [];
  const seen = new Set<string>();
  for (const { row, rowNumber } of body) {
    const where = `parties row ${rowNumber}`;
    const type = cell(row, 1, where);
    const name = cell(row, 2, where);
    const abbreviation = cell(row, 3, where).toUpperCase();
    if (type === "" && name === "" && abbreviation === "") continue;
    if (isDisclaimer(type)) continue;
    if (!PARTY_TYPE_2016.test(type)) {
      ingestFail(`${where}: unrecognised party type ${JSON.stringify(type)}`);
    }
    if (abbreviation === "" || name === "") {
      ingestFail(`${where}: a ${type} party is missing an abbreviation or a name`);
    }
    if (abbreviation === name)
      ingestFail(`${where}: abbreviation and name are both ${JSON.stringify(abbreviation)}`);
    for (let column = 4; column <= row.cellCount; column++) {
      const extra = cell(row, column, where);
      if (extra !== "")
        ingestFail(`${where} column ${column}: unexpected value ${JSON.stringify(extra)}`);
    }
    if (seen.has(abbreviation))
      ingestFail(`${where}: duplicate party abbreviation ${abbreviation}`);
    seen.add(abbreviation);
    parties.push({ abbreviation, name, sourceSheet: sheet.name, sourceRow: rowNumber });
  }
  if (parties.length === 0) ingestFail("Political parties: no party rows");
  return parties;
};

const sheetRows = (sheet: Worksheet): { rowNumber: number; row: Row }[] => {
  const rows: { rowNumber: number; row: Row }[] = [];
  sheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    rows.push({ rowNumber, row });
  });
  return rows;
};

const isDisclaimer = (text: string): boolean =>
  text === "Disclaimer" || text.startsWith("This report is based on Index Cards");

const SUMMARY_TABLE = "Summary Table";
const ALL_PARTIES = "All Parties (Excluding NOTA and Independents)";

/** Checks the printed party count in the trailing summary table. */
const checkSummaryTable = (
  rows: readonly { rowNumber: number; row: Row }[],
  parties: readonly ParsedParty[],
) => {
  const totals = rows.filter(
    ({ row, rowNumber }) => cell(row, 1, `parties row ${rowNumber}`) === ALL_PARTIES,
  );
  const total = totals[0];
  if (total === undefined || totals.length !== 1) {
    ingestFail(
      `Political parties: summary table has ${totals.length} "${ALL_PARTIES}" rows, expected 1`,
    );
  }
  const where = `parties row ${total.rowNumber}`;
  const printed = parseCount(cell(total.row, 3, where), `${where} party count`);
  const counted = parties.filter(
    (party) => party.abbreviation !== "IND" && party.abbreviation !== "NOTA",
  ).length;
  if (printed !== counted) {
    ingestFail(`${where}: summary table counts ${printed} parties, the list has ${counted}`);
  }
};

export const parseParties = (workbook: Workbook): readonly ParsedParty[] => {
  if (workbook.worksheets.length !== 1) {
    ingestFail(
      `Political parties: expected 1 sheet, found ${workbook.worksheets.length} (${workbook.worksheets.map((sheet) => sheet.name).join(", ")})`,
    );
  }
  const sheet = workbook.worksheets[0];
  if (sheet === undefined) ingestFail("Political parties: workbook has no sheet");

  const rows = sheetRows(sheet);
  const index2016 = rows.findIndex(({ row, rowNumber }) => headerAt(HEADER_2016, row, rowNumber));
  if (index2016 !== -1) return parse2016(sheet, rows.slice(index2016 + 1));
  const headerIndex = rows.findIndex(({ row, rowNumber }) => headerAt(HEADER, row, rowNumber));
  if (headerIndex === -1) ingestFail(`Political parties sheet ${sheet.name}: header row not found`);

  const parties: ParsedParty[] = [];
  const seen = new Set<string>();
  const body = rows.slice(headerIndex + 1);
  const summaryIndex = body.findIndex(
    ({ row, rowNumber }) => cell(row, 1, `parties row ${rowNumber}`) === SUMMARY_TABLE,
  );
  const listRows = summaryIndex === -1 ? body : body.slice(0, summaryIndex);
  for (const { row, rowNumber } of listRows) {
    const where = `parties row ${rowNumber}`;
    const serial = cell(row, 1, where);
    const abbreviation = cell(row, 2, where);
    const name = cell(row, 3, where);
    if (serial === "" && abbreviation === "" && name === "") continue;
    if (isDisclaimer(serial)) continue;
    if (!/^\d+$/.test(serial)) {
      const section =
        (abbreviation === "" || abbreviation === serial) && (name === "" || name === serial);
      if (section) continue;
      ingestFail(
        `${where}: unrecognised row ${JSON.stringify(serial)} / ${JSON.stringify(abbreviation)} / ${JSON.stringify(name)}`,
      );
    }
    if (abbreviation === "" || name === "") {
      ingestFail(`${where}: party serial ${serial} is missing an abbreviation or a name`);
    }
    if (abbreviation === name)
      ingestFail(`${where}: abbreviation and name are both ${JSON.stringify(abbreviation)}`);
    for (let column = 4; column <= row.cellCount; column++) {
      const extra = cell(row, column, where);
      if (extra !== "")
        ingestFail(`${where} column ${column}: unexpected value ${JSON.stringify(extra)}`);
    }
    if (seen.has(abbreviation))
      ingestFail(`${where}: duplicate party abbreviation ${abbreviation}`);
    seen.add(abbreviation);
    parties.push({ abbreviation, name, sourceSheet: sheet.name, sourceRow: rowNumber });
  }
  if (parties.length === 0) ingestFail("Political parties: no party rows");
  if (summaryIndex !== -1) checkSummaryTable(body.slice(summaryIndex + 1), parties);
  return parties;
};
