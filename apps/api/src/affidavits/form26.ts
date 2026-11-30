/**
 * Reads assets, liabilities, education and the criminal-case declaration
 * from the text of a Form 26 affidavit, page by page.
 *
 * It does not guess. A field is read only when its printed line is found
 * once (or repeated with the same figure), every cell on it is a well-formed
 * amount or a "nil" word, and nothing on the next line looks like a wrapped
 * continuation. Anything else leaves the field null and records why in
 * `problems`. The reader never looks at the address, phone, PAN or signature
 * parts of the form.
 *
 * Only a typed (`digital`) PDF is read. A scan's OCR layer, made by the
 * scanner app, can turn one digit into another and still look like a
 * well-formed amount, so nothing is taken from it.
 *
 * Totals follow the form's own lines, summed over every holder column
 * (self, spouse, HUF, dependants):
 * - assets = movable "Gross Total value" + immovable "Total current market value";
 * - liabilities = "Grand total of (all) liabilities".
 */

import { classifyPdf, type PdfKind } from "./pdf-text.ts";

export interface PageFigure {
  readonly rupees: number;
  /** 1-based PDF page the figure is printed on. */
  readonly page: number;
}

export type CriminalCaseReading =
  | { readonly status: "unread" }
  | { readonly status: "none_declared"; readonly page: number };

export type TextLayerKind = "none" | "unreadable" | "form26";

export interface Form26Reading {
  /** `none`: scanned pages only; `unreadable`: text that is not English Form 26 text. */
  readonly textLayer: TextLayerKind;
  readonly textPages: number;
  readonly pageCount: number;
  readonly assets: PageFigure | null;
  readonly liabilities: PageFigure | null;
  readonly education: { readonly text: string; readonly page: number } | null;
  readonly criminalCases: CriminalCaseReading;
  /** One line per field left unread, saying why. */
  readonly problems: ReadonlyArray<string>;
}

/** A page counts as text when it has at least this many non-space characters. */
const MIN_TEXT_CHARS = 200;

/** Phrases every English Form 26 prints. A text layer needs most of them. */
const FORM26_ANCHORS: ReadonlyArray<RegExp> = [
  /form\s*[-–]?\s*(?:no\.?\s*)?26/i,
  /pending\s+criminal\s+case/i,
  /convicted/i,
  /\bmovable\s+assets/i,
  /immovable/i,
  /liabilit/i,
  /educational\s+qualification/i,
];
const MIN_ANCHORS = 5;

/** Above ₹1 lakh crore a figure is far more likely a misread than a declaration. */
const MAX_PLAUSIBLE_RUPEES = 1e12;
/** Self, spouse, HUF and up to three dependants. */
const MAX_HOLDER_COLUMNS = 6;
const MAX_EDUCATION_CHARS = 240;

const NIL_CELL =
  /^(?:nil|none|no|not|n\.?\s*a\.?|not\s+applicable|applicable|zero|-+|–|—|no\s+assets?|no\s+liabilit(?:y|ies))$/i;

const AMOUNT_FORMS: ReadonlyArray<RegExp> = [
  /^\d+(?:\.\d{1,2})?$/,
  /^\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?$/,
  /^\d{1,2}(?:,\d{2})*,\d{3}(?:\.\d{1,2})?$/,
];

type Cell = { readonly kind: "nil" } | { readonly kind: "amount"; readonly rupees: number };

/** Reads one table cell, or returns null when it is neither an amount nor a nil word. */
export const readAmountCell = (raw: string): Cell | null => {
  const cell = raw
    .trim()
    .replace(/[:;]+$/, "")
    .trim();
  if (cell === "") return null;
  if (NIL_CELL.test(cell.replace(/[.]+$/, ""))) return { kind: "nil" };
  const number = cell
    .replace(/^(?:rs\.?|₹|inr)\s*/i, "")
    .replace(/\s*\/\s*[-=]\s*$/, "")
    .trim();
  if (!AMOUNT_FORMS.some((form) => form.test(number))) return null;
  const rupees = Math.round(Number(number.replace(/,/g, "")));
  return Number.isFinite(rupees) ? { kind: "amount", rupees } : null;
};

const splitCells = (text: string): string[] =>
  text
    .split(/\s{2,}|\t|\|/)
    .map((cell) => cell.trim())
    .filter((cell) => cell !== "" && !/^[:.\-–]+$/.test(cell) && !/^(?:rs\.?|₹|inr)$/i.test(cell));

/** True when a line holds nothing but amount or nil cells (a wrapped row). */
const isBareAmountLine = (line: string): boolean => {
  const cells = splitCells(line);
  return (
    cells.length > 0 &&
    cells.every((cell) => readAmountCell(cell) !== null) &&
    cells.some((cell) => readAmountCell(cell)?.kind === "amount")
  );
};

interface Line {
  readonly page: number;
  readonly index: number;
  readonly text: string;
}

const linesOf = (pages: ReadonlyArray<string>): Line[] =>
  pages.flatMap((text, pageIndex) =>
    text.split("\n").map((line, index) => ({ page: pageIndex + 1, index, text: line })),
  );

type LineRead =
  | { readonly ok: true; readonly figure: PageFigure }
  | { readonly ok: false; readonly reason: string };

const readTotalLine = (lines: ReadonlyArray<Line>, at: number, label: RegExp): LineRead | null => {
  const line = lines[at]!;
  const match = label.exec(line.text);
  if (match === null) return null;
  const rest = line.text
    .slice(match.index + match[0].length)
    .replace(/^\s*\(\s*as\s+per\s+affidavit\s*\)/i, "")
    .replace(/^\s*\(\s*(?:in\s+)?(?:rs\.?|rupees)\s*\)/i, "")
    .replace(/^\s*[:\-–]+/, "");
  const cells = splitCells(rest);
  // A label with no figures beside it is a heading or a wrapped label: not this line.
  if (cells.length === 0) return null;
  let rupees = 0;
  for (const cell of cells) {
    const read = readAmountCell(cell);
    if (read === null) {
      return { ok: false, reason: `page ${line.page}: unreadable cell "${cell.slice(0, 40)}"` };
    }
    if (read.kind === "amount") {
      rupees += read.rupees;
    }
  }
  if (cells.length > MAX_HOLDER_COLUMNS) {
    return { ok: false, reason: `page ${line.page}: ${cells.length} cells, more than the holders` };
  }
  const next = lines.slice(at + 1, at + 3).find((candidate) => candidate.text.trim() !== "");
  if (next !== undefined && next.page === line.page && isBareAmountLine(next.text)) {
    return { ok: false, reason: `page ${line.page}: figures continue on the next line` };
  }
  if (rupees > MAX_PLAUSIBLE_RUPEES) {
    return { ok: false, reason: `page ${line.page}: total ${rupees} is implausibly large` };
  }
  return { ok: true, figure: { rupees, page: line.page } };
};

/**
 * Finds the one total printed after `label`. Repeats with the same figure
 * (Part A and the Part B abstract) are fine; different figures are not.
 */
const readTotal = (
  lines: ReadonlyArray<Line>,
  label: RegExp,
  name: string,
): { figure: PageFigure | null; problem: string | null } => {
  const reads: LineRead[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    const read = readTotalLine(lines, i, label);
    if (read !== null) reads.push(read);
  }
  if (reads.length === 0) return { figure: null, problem: `${name}: line not found` };
  const failed = reads.find((read) => !read.ok);
  if (failed !== undefined && !failed.ok) {
    return { figure: null, problem: `${name}: ${failed.reason}` };
  }
  const figures = reads.flatMap((read) => (read.ok ? [read.figure] : []));
  const distinct = new Set(figures.map((figure) => figure.rupees));
  if (distinct.size > 1) {
    return {
      figure: null,
      problem: `${name}: different totals on pages ${figures.map((f) => f.page).join(", ")}`,
    };
  }
  return { figure: figures[0]!, problem: null };
};

const MOVABLE_TOTAL = /gross\s+total\s+value/i;
const IMMOVABLE_TOTAL =
  /total\s+(?:of\s+)?current\s+market\s+value(?:\s+of\s+\(\s*[ivx]+\s*\)\s+to\s+\(\s*[ivx]+\s*\)(?:\s+above)?)?/i;
const LIABILITIES_TOTAL = /grand\s+total\s+of\s+(?:all\s+)?liabilities/i;

const EDUCATION_HEADING = /educational\s+qualification\s+is\s+as\s+under\s*[:\-–]*/i;
const NEXT_ITEM =
  /^\s*(?:\(\s*\d{1,2}[A-Z]?\s*\)|\d{1,2}[A-Z]?\s*[.)])\s|abstract|part\s*[-–]?\s*b\b|verification/i;
const EDUCATION_INSTRUCTION = /\(\s*give\s+details[\s\S]*?\)/gi;

const readEducation = (
  lines: ReadonlyArray<Line>,
): { education: { text: string; page: number } | null; problem: string | null } => {
  const at = lines.findIndex((line) => EDUCATION_HEADING.test(line.text));
  if (at === -1) return { education: null, problem: "education: heading not found" };
  const heading = lines[at]!;
  const match = EDUCATION_HEADING.exec(heading.text)!;
  const parts = [heading.text.slice(match.index + match[0].length)];
  let blanks = 0;
  for (const line of lines.slice(at + 1, at + 9)) {
    if (line.page !== heading.page || NEXT_ITEM.test(line.text)) break;
    if (line.text.trim() === "") {
      blanks += 1;
      if (blanks >= 2) break;
      continue;
    }
    blanks = 0;
    parts.push(line.text);
  }
  // Columns (course, institution, year) come out of the text layer interleaved
  // with their headings; only a plain sentence or list is read.
  if (parts.some((part) => splitCells(part.replace(EDUCATION_INSTRUCTION, " ")).length > 1)) {
    return {
      education: null,
      problem: `education: printed as a table (page ${heading.page}); read by hand`,
    };
  }
  const text = parts
    .join(" ")
    .replace(EDUCATION_INSTRUCTION, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s:\-–.]+/, "")
    .trim();
  if (text === "" || !/[a-z]{2}/i.test(text)) {
    return {
      education: null,
      problem: `education: nothing printed after the heading (page ${heading.page})`,
    };
  }
  if (/\(|\)/.test(text) && /give\s+details|should\s+also\s+be\s+given/i.test(text)) {
    return {
      education: null,
      problem: `education: form instructions mixed into the answer (page ${heading.page})`,
    };
  }
  if (text.length > MAX_EDUCATION_CHARS) {
    return {
      education: null,
      problem: `education: ${text.length} characters, too long to trust (page ${heading.page})`,
    };
  }
  if (/\d{6,}/.test(text.replace(/[\s,]/g, (c) => (c === "," ? "" : c)))) {
    return { education: null, problem: `education: contains a long number (page ${heading.page})` };
  }
  return { education: { text, page: heading.page }, problem: null };
};

const PENDING_COUNT = /total\s+number\s+of\s+pending\s+criminal\s+cases/i;
const CONVICTED_COUNT = /total\s+number\s+of\s+cases\s+in\s+which\s+convicted/i;

/** Reads a count printed after a Part B label: a number, or a nil word. */
export const readCount = (raw: string): number | null => {
  const text = raw.replace(/^[\s:\-–.|]+/, "").trim();
  if (/^(?:nil|none|no|zero|not\s+applicable|n\.?\s*a\.?)\b/i.test(text)) return 0;
  const number = /^(\d{1,3})(?:\s*\(\s*[a-z\s-]+\s*\))?\s*\.?$/i.exec(text);
  if (number !== null) return Number(number[1]);
  return null;
};

const readCountLine = (lines: ReadonlyArray<Line>, label: RegExp) => {
  const found = lines.filter((line) => label.test(line.text));
  if (found.length !== 1) return { count: null, page: null, found: found.length };
  const line = found[0]!;
  const match = label.exec(line.text)!;
  const rest = line.text.slice(match.index + match[0].length);
  return { count: readCount(rest), page: line.page, found: 1 };
};

const readCriminalCases = (
  lines: ReadonlyArray<Line>,
): { cases: CriminalCaseReading; problem: string | null } => {
  const pending = readCountLine(lines, PENDING_COUNT);
  const convicted = readCountLine(lines, CONVICTED_COUNT);
  if (pending.found !== 1 || convicted.found !== 1) {
    return {
      cases: { status: "unread" },
      problem: `criminal cases: Part B count lines found ${pending.found} and ${convicted.found} times`,
    };
  }
  if (pending.count === null || convicted.count === null) {
    return { cases: { status: "unread" }, problem: "criminal cases: Part B counts unreadable" };
  }
  if (pending.count === 0 && convicted.count === 0) {
    return { cases: { status: "none_declared", page: pending.page! }, problem: null };
  }
  return {
    cases: { status: "unread" },
    problem: "criminal cases: cases declared; the case table must be entered by hand",
  };
};

export const readForm26 = (pages: ReadonlyArray<string>): Form26Reading => {
  const textPages = pages.filter((page) => page.replace(/\s/g, "").length >= MIN_TEXT_CHARS).length;
  const base = { textPages, pageCount: pages.length };
  const unread = {
    assets: null,
    liabilities: null,
    education: null,
    criminalCases: { status: "unread" } as const,
  };
  if (textPages === 0) {
    return { ...base, ...unread, textLayer: "none", problems: ["no text layer: scanned pages"] };
  }
  const all = pages.join("\n");
  const anchors = FORM26_ANCHORS.filter((anchor) => anchor.test(all)).length;
  if (anchors < MIN_ANCHORS) {
    return {
      ...base,
      ...unread,
      textLayer: "unreadable",
      problems: [
        `text layer is not readable Form 26 text (${anchors} of ${FORM26_ANCHORS.length} anchors)`,
      ],
    };
  }

  const lines = linesOf(pages);
  const problems: string[] = [];
  const movable = readTotal(lines, MOVABLE_TOTAL, "assets (movable)");
  const immovable = readTotal(lines, IMMOVABLE_TOTAL, "assets (immovable)");
  if (movable.problem !== null) problems.push(movable.problem);
  if (immovable.problem !== null) problems.push(immovable.problem);
  const assets =
    movable.figure !== null && immovable.figure !== null
      ? {
          rupees: movable.figure.rupees + immovable.figure.rupees,
          // The earlier of the two pages; the other total follows in the same section.
          page: Math.min(movable.figure.page, immovable.figure.page),
        }
      : null;
  const liabilities = readTotal(lines, LIABILITIES_TOTAL, "liabilities");
  if (liabilities.problem !== null) problems.push(liabilities.problem);
  const education = readEducation(lines);
  if (education.problem !== null) problems.push(education.problem);
  const cases = readCriminalCases(lines);
  if (cases.problem !== null) problems.push(cases.problem);

  return {
    ...base,
    textLayer: "form26",
    assets,
    liabilities: liabilities.figure,
    education: education.education,
    criminalCases: cases.cases,
    problems,
  };
};

export const SCANNER_OCR_PROBLEM =
  "text layer is OCR made by the scanner app; it can misread digits, so nothing is read from it";

/**
 * Reads a whole affidavit PDF: classifies it by its text and its scanned
 * pages, and reads the fields only when it is a typed PDF.
 */
export const readAffidavitPdf = (
  pages: ReadonlyArray<string>,
  scannedPages: number,
): Form26Reading & { readonly pdfKind: PdfKind } => {
  const reading = readForm26(pages);
  const pdfKind = classifyPdf({
    pageCount: reading.pageCount,
    textPages: reading.textPages,
    scannedPages,
  });
  if (pdfKind !== "scanned_with_text") return { ...reading, pdfKind };
  return {
    ...reading,
    pdfKind,
    assets: null,
    liabilities: null,
    education: null,
    criminalCases: { status: "unread" },
    problems: [SCANNER_OCR_PROBLEM],
  };
};
