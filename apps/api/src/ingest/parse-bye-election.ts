import type { Row, Workbook, Worksheet } from "exceljs";
import { cell, parseCount, parseOptionalCount } from "./cell-value.ts";
import { isReservation, type Reservation } from "./constituency-name.ts";
import { STATE_NAME } from "./elections.ts";
import { ingestFail } from "./errors.ts";

/**
 * One bye-election "Index Card" XLSX (ECI bye-election reports, inspected
 * 2026-11-30 for TN 2023, 2025 and 2026). One sheet:
 *
 * - "BYE Election,<year>" in column A of an early row.
 * - "Assembly Constituency of Tamil Nadu, District <district>".
 * - "No. and Name of Assembly Constituancy <number> (<GEN|SC|ST>) <name>".
 * - Sections I to VII, each a row whose column A is the Roman numeral, then
 *   items numbered in column A with the label in column B. The figure is in
 *   column F (column C onward for the electors table).
 * - Section VIII: a header row starting "SL. No.", a sub-header naming the
 *   vote columns, then one row per candidate: serial | name | sex | age |
 *   category | full party name | symbol | EVM | postal | total. A TOTAL row
 *   closes the list. Independents have the party name "Independent".
 *
 * Unlike the general-election reports, the party is printed as a full name,
 * with no abbreviation, and NOTA is not a candidate row: it is item IV(5),
 * V(4) and VI(4).
 */

export interface ParsedByeCandidate {
  readonly serial: number;
  readonly name: string;
  readonly sex: string | null;
  readonly age: number | null;
  readonly category: string | null;
  /** The full party name as printed; null for "Independent". */
  readonly partyName: string | null;
  /** "Election Symbol Alloted" as printed; null when the cell is blank. */
  readonly symbol: string | null;
  readonly evmVotes: number;
  readonly postalVotes: number;
  readonly totalVotes: number;
  readonly sourceRow: number;
}

export interface ParsedByeElection {
  readonly sheet: string;
  readonly year: number;
  readonly district: string;
  readonly number: number;
  readonly name: string;
  readonly reservation: Reservation;
  /** The row printing the AC number and name; the constituency cites it. */
  readonly constituencyRow: number;
  readonly contested: number;
  readonly electors: number;
  readonly notaEvm: number;
  readonly notaPostal: number;
  readonly notaTotal: number;
  readonly validEvm: number;
  readonly validPostal: number;
  readonly validTotal: number;
  readonly pollDate: { readonly year: number; readonly month: number; readonly day: number };
  /** "Whether this is Bye election or Countermanded election?" as printed. */
  readonly isByeElection: string;
  readonly candidates: readonly ParsedByeCandidate[];
  /** The TOTAL row after the candidates: EVM, postal and total sums. */
  readonly printedTotal: {
    readonly evmVotes: number;
    readonly postalVotes: number;
    readonly totalVotes: number;
    readonly sourceRow: number;
  };
}

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII."] as const;
type Section = "I" | "II" | "III" | "IV" | "V" | "VI" | "VII";

const TITLE = /^BYE Election,\s*(\d{4})$/;
const DISTRICT = new RegExp(`^Assembly Constituency of ${STATE_NAME}, District (\\S(?:.*\\S)?)$`);
const AC_LINE = /^No\. and Name of Assembly Constituancy (\d+) \((GEN|SC|ST)\) (\S(?:.*\S)?)$/;
const POLL_DATE = /^(\d{2})-(\d{2})-(\d{4})$/;
const INDEPENDENT = "Independent";

const CANDIDATE_HEADER = [
  "SL. No.",
  "Name of the Contesting Candidates(in Block Letters)",
  "Sex(Male/Female/Third Gender)",
  "Age(Years)",
  "Category (Gen./SC/ST)",
  "Full name of the Party",
  "Election Symbol Alloted",
  "Valid Votes Polled",
  "Valid Votes Polled",
  "Valid Votes Polled",
] as const;
const VOTE_SUBHEADER = ["Counted from EVM", "Postal", "Total"] as const;

const isDisclaimer = (text: string): boolean =>
  text === "Disclaimer" ||
  text.startsWith("This report is based on Index Cards") ||
  text.startsWith("These statistical reports are prepared");

const sheetRows = (sheet: Worksheet): { rowNumber: number; row: Row }[] => {
  const rows: { rowNumber: number; row: Row }[] = [];
  sheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    rows.push({ rowNumber, row });
  });
  return rows;
};

/** The single row whose column A matches; anything else is an error. */
const findOne = (
  rows: readonly { rowNumber: number; row: Row }[],
  test: (text: string) => boolean,
  what: string,
) => {
  const found = rows.filter(({ row, rowNumber }) => test(cell(row, 1, `row ${rowNumber}`)));
  const first = found[0];
  if (first === undefined || found.length !== 1) {
    ingestFail(`Bye-election index card: expected one ${what} row, found ${found.length}`);
  }
  return first;
};

export const parseByeElection = (workbook: Workbook): ParsedByeElection => {
  if (workbook.worksheets.length !== 1) {
    ingestFail(
      `Bye-election index card: expected 1 sheet, found ${workbook.worksheets.length} (${workbook.worksheets.map((sheet) => sheet.name).join(", ")})`,
    );
  }
  const sheet = workbook.worksheets[0];
  if (sheet === undefined) ingestFail("Bye-election index card: workbook has no sheet");
  const rows = sheetRows(sheet);

  const titleRow = findOne(rows, (text) => TITLE.test(text), "BYE Election title");
  const year = parseCount(
    TITLE.exec(cell(titleRow.row, 1, "title"))?.[1] ?? "",
    `title row ${titleRow.rowNumber} year`,
  );
  const districtRow = findOne(rows, (text) => DISTRICT.test(text), "state and district");
  const district = DISTRICT.exec(cell(districtRow.row, 1, "district"))?.[1] ?? "";
  const acRow = findOne(rows, (text) => AC_LINE.test(text), "AC number and name");
  const acMatch = AC_LINE.exec(cell(acRow.row, 1, "AC line"));
  const reservation = acMatch?.[2] ?? "";
  if (acMatch === null || !isReservation(reservation)) {
    ingestFail(`row ${acRow.rowNumber}: AC number and name not readable`);
  }
  const number = parseCount(acMatch[1] ?? "", `row ${acRow.rowNumber} AC number`);
  const name = acMatch[3] ?? "";

  // Sections I-VII: index the numbered items under each Roman numeral.
  const items = new Map<string, { rowNumber: number; row: Row }>();
  let section: Section | null = null;
  let candidateHeaderIndex = -1;
  for (const [index, entry] of rows.entries()) {
    const first = cell(entry.row, 1, `row ${entry.rowNumber}`);
    if (first === "VIII.") {
      candidateHeaderIndex = index + 1;
      break;
    }
    if ((ROMAN as readonly string[]).includes(first)) {
      section = first as Section;
      continue;
    }
    if (section === null || first === "") continue;
    const key = `${section}.${first}`;
    if (items.has(key)) ingestFail(`row ${entry.rowNumber}: item ${key} appears twice`);
    items.set(key, entry);
  }

  /** Column F of item `key`, after checking its label mentions `label`. */
  const figure = (key: string, label: string, column = 6): string => {
    const entry = items.get(key);
    if (entry === undefined) ingestFail(`Bye-election index card: item ${key} (${label}) missing`);
    const where = `row ${entry.rowNumber}`;
    const printedLabel = cell(entry.row, 2, where);
    if (!printedLabel.toLowerCase().includes(label.toLowerCase())) {
      ingestFail(
        `${where}: item ${key} is ${JSON.stringify(printedLabel)}, expected a label with ${JSON.stringify(label)}`,
      );
    }
    return cell(entry.row, column, where);
  };
  const count = (key: string, label: string, column = 6): number =>
    parseCount(figure(key, label, column), `item ${key} ${label}`);

  const electorsGeneral = count("II.4", "Total", 3);
  const electorsNri = count("II.4", "Total", 4);
  const electorsService = count("II.4", "Total", 5);
  const electors = count("II.4", "Total", 6);
  if (electorsGeneral + electorsNri + electorsService !== electors) {
    ingestFail(
      `item II.4: electors ${electorsGeneral} + ${electorsNri} + ${electorsService} do not add up to ${electors}`,
    );
  }

  const pollText = figure("VII.5", "Date(s) Of Poll");
  const poll = POLL_DATE.exec(pollText);
  if (poll === null)
    ingestFail(`item VII.5: poll date ${JSON.stringify(pollText)} is not DD-MM-YYYY`);

  // Section VIII.
  const headerRow = rows[candidateHeaderIndex];
  const subHeader = rows[candidateHeaderIndex + 1];
  if (headerRow === undefined || subHeader === undefined)
    ingestFail("Bye-election index card: section VIII has no candidate table");
  CANDIDATE_HEADER.forEach((expected, index) => {
    const found = cell(headerRow.row, index + 1, `row ${headerRow.rowNumber}`);
    if (found !== expected) {
      ingestFail(
        `row ${headerRow.rowNumber} column ${index + 1}: expected ${JSON.stringify(expected)}, found ${JSON.stringify(found)}`,
      );
    }
  });
  VOTE_SUBHEADER.forEach((expected, index) => {
    const found = cell(subHeader.row, index + 8, `row ${subHeader.rowNumber}`);
    if (found !== expected) {
      ingestFail(
        `row ${subHeader.rowNumber} column ${index + 8}: expected ${JSON.stringify(expected)}, found ${JSON.stringify(found)}`,
      );
    }
  });

  const candidates: ParsedByeCandidate[] = [];
  let printedTotal: ParsedByeElection["printedTotal"] | null = null;
  for (const { row, rowNumber } of rows.slice(candidateHeaderIndex + 2)) {
    const where = `row ${rowNumber}`;
    const first = cell(row, 1, where);
    if (printedTotal !== null) {
      if (first === "" || isDisclaimer(first)) continue;
      ingestFail(`${where}: unexpected row after the TOTAL row`);
    }
    if (first === "TOTAL") {
      printedTotal = {
        evmVotes: parseCount(cell(row, 8, where), `${where} EVM total`),
        postalVotes: parseCount(cell(row, 9, where), `${where} postal total`),
        totalVotes: parseCount(cell(row, 10, where), `${where} total`),
        sourceRow: rowNumber,
      };
      continue;
    }
    for (let column = CANDIDATE_HEADER.length + 1; column <= row.cellCount; column++) {
      const extra = cell(row, column, where);
      if (extra !== "")
        ingestFail(`${where} column ${column}: unexpected value ${JSON.stringify(extra)}`);
    }
    const candidateName = cell(row, 2, where);
    const partyName = cell(row, 6, where);
    if (candidateName === "") ingestFail(`${where}: candidate name is blank`);
    if (partyName === "") ingestFail(`${where}: party is blank`);
    const sex = cell(row, 3, where);
    const category = cell(row, 5, where);
    const symbol = cell(row, 7, where);
    candidates.push({
      serial: parseCount(first, `${where} serial number`),
      name: candidateName,
      sex: sex === "" ? null : sex,
      age: parseOptionalCount(cell(row, 4, where), `${where} age`),
      category: category === "" ? null : category,
      partyName: partyName === INDEPENDENT ? null : partyName,
      symbol: symbol === "" ? null : symbol,
      evmVotes: parseCount(cell(row, 8, where), `${where} EVM votes`),
      postalVotes: parseCount(cell(row, 9, where), `${where} postal votes`),
      totalVotes: parseCount(cell(row, 10, where), `${where} total votes`),
      sourceRow: rowNumber,
    });
  }
  if (printedTotal === null)
    ingestFail("Bye-election index card: no TOTAL row after the candidates");

  return {
    sheet: sheet.name,
    year,
    district,
    number,
    name,
    reservation,
    constituencyRow: acRow.rowNumber,
    contested: count("I.4", "Contested"),
    electors,
    notaEvm: count("IV.5", "NOTA"),
    notaPostal: count("V.4", "NOTA"),
    notaTotal: count("VI.4", "NOTA"),
    validEvm: count("IV.7", "Total valid votes"),
    validPostal: count("V.6", "Total valid postal votes"),
    validTotal: count("VI.3", "Total valid votes"),
    pollDate: {
      day: parseCount(poll[1] ?? "", "poll day"),
      month: parseCount(poll[2] ?? "", "poll month"),
      year: parseCount(poll[3] ?? "", "poll year"),
    },
    isByeElection: figure("VII.10", "Bye election"),
    candidates,
    printedTotal,
  };
};
