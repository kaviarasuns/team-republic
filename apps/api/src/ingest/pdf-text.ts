import { Effect } from "effect";
import { IngestError } from "./errors.ts";

export interface PdfCell {
  readonly x: number;
  readonly right: number;
  readonly text: string;
}

export interface PdfLine {
  readonly y: number;
  readonly cells: readonly PdfCell[];
}

export interface PdfPage {
  readonly page: number;
  readonly lines: readonly PdfLine[];
}

const LINE_TOLERANCE = 2.5;

interface PositionedText {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly text: string;
}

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

export const lineText = (line: PdfLine): string => line.cells.map((cell) => cell.text).join(" ");

export const readPdfLines = (bytes: Uint8Array, fileName: string) =>
  Effect.tryPromise({
    try: async () => {
      const { getDocument, VerbosityLevel } = await import("pdfjs-dist/legacy/build/pdf.mjs");
      const loading = getDocument({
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
