import { Effect } from "effect";
import { IngestError } from "./errors.ts";

/**
 * Text lines of a text PDF, read with pdfjs-dist. ECI's older statistical
 * reports are generated PDFs whose every table cell is one text item, so a
 * line is the items that share a baseline, left to right, each with its x
 * position. Parsers assign cells to columns by x; they never split text on
 * spaces.
 */

export interface PdfCell {
  /** Left edge in PDF points. */
  readonly x: number;
  /** Right edge in PDF points. */
  readonly right: number;
  readonly text: string;
}

export interface PdfLine {
  /** Baseline in PDF points, measured from the bottom of the page. */
  readonly y: number;
  readonly cells: readonly PdfCell[];
}

export interface PdfPage {
  /** 1-based page index in the file (not the number printed on the page). */
  readonly page: number;
  /** Top to bottom. */
  readonly lines: readonly PdfLine[];
}

/** Items whose baselines differ by at most this many points share a line. */
const LINE_TOLERANCE = 2.5;

interface PositionedText {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly text: string;
}

/** Groups positioned text into lines, top to bottom, cells left to right. */
export const toLines = (items: readonly PositionedText[]): PdfLine[] => {
  const sorted = items
    .map((item) => ({ ...item, text: item.text.replace(/\s+/g, " ").trim() }))
    .filter((item) => item.text !== "")
    .sort((left, right) => right.y - left.y || left.x - right.x);
  const lines: { y: number; cells: PdfCell[] }[] = [];
  for (const item of sorted) {
    const current = lines.at(-1);
    const cell = { x: item.x, right: item.x + item.width, text: item.text };
    if (current !== undefined && Math.abs(current.y - item.y) <= LINE_TOLERANCE) {
      current.cells.push(cell);
    } else {
      lines.push({ y: item.y, cells: [cell] });
    }
  }
  for (const line of lines) line.cells.sort((left, right) => left.x - right.x);
  return lines;
};

/** The text of a line, cells joined by one space. */
export const lineText = (line: PdfLine): string => line.cells.map((cell) => cell.text).join(" ");

/** Reads every page's text lines. Fails on a PDF with no text layer. */
export const readPdfLines = (bytes: Uint8Array, fileName: string) =>
  Effect.tryPromise({
    try: async () => {
      const { getDocument, VerbosityLevel } = await import("pdfjs-dist/legacy/build/pdf.mjs");
      const loading = getDocument({
        // pdfjs takes ownership of the buffer it is given.
        data: new Uint8Array(bytes),
        useSystemFonts: false,
        verbosity: VerbosityLevel.ERRORS,
      });
      const document = await loading.promise;
      try {
        const pages: PdfPage[] = [];
        for (let index = 1; index <= document.numPages; index++) {
          const page = await document.getPage(index);
          const content = await page.getTextContent();
          const items: PositionedText[] = [];
          for (const item of content.items) {
            if (!("str" in item)) continue;
            const [, , , , x, y] = item.transform as number[];
            if (x === undefined || y === undefined) continue;
            items.push({ x, y, width: item.width, text: item.str });
          }
          pages.push({ page: index, lines: toLines(items) });
          page.cleanup();
        }
        if (pages.every((page) => page.lines.length === 0)) {
          throw new Error("the PDF has no text layer");
        }
        return pages;
      } finally {
        await loading.destroy();
      }
    },
    catch: (cause) =>
      new IngestError({
        message: `Could not read ${fileName}: ${cause instanceof Error ? cause.message : String(cause)}`,
      }),
  });
