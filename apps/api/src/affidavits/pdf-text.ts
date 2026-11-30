/**
 * Reads the text layer of an affidavit PDF with poppler's `pdftotext` and
 * finds scanned pages with `pdfimages -list`. Both are local programs
 * (Debian/Ubuntu `poppler-utils`, macOS `brew install poppler`). Nothing
 * leaves the machine. A scanned page has no text layer unless the scanner app
 * added one; this module never runs OCR itself.
 */
import { execFile } from "node:child_process";
import { Data, Effect } from "effect";

export class PdfTextError extends Data.TaggedError("PdfTextError")<{
  readonly message: string;
}> {}

const EOF_MARKER = new TextEncoder().encode("%%EOF");

const lastIndexOf = (bytes: Uint8Array, needle: Uint8Array): number => {
  outer: for (let i = bytes.length - needle.length; i >= 0; i -= 1) {
    for (let j = 0; j < needle.length; j += 1) {
      if (bytes[i + j] !== needle[j]) continue outer;
    }
    return i;
  }
  return -1;
};

/**
 * The portal pads many PDFs with NUL bytes after the final `%%EOF`, which
 * stops poppler from finding the trailer. Returns the bytes up to and
 * including the last `%%EOF` when everything after it is NUL or whitespace;
 * otherwise returns the bytes unchanged. Only used for reading: the archived
 * copy keeps the bytes exactly as downloaded.
 */
export const trimPdfPadding = (bytes: Uint8Array): Uint8Array => {
  const at = lastIndexOf(bytes, EOF_MARKER);
  if (at === -1) return bytes;
  const end = at + EOF_MARKER.length;
  for (let i = end; i < bytes.length; i += 1) {
    const byte = bytes[i];
    if (byte !== 0 && byte !== 0x0a && byte !== 0x0d && byte !== 0x20 && byte !== 0x09) {
      return bytes;
    }
  }
  return bytes.subarray(0, end);
};

/** True when the bytes start like a PDF file. */
export const looksLikePdf = (bytes: Uint8Array): boolean =>
  new TextDecoder().decode(bytes.subarray(0, 5)) === "%PDF-";

const runPoppler = (program: string, args: ReadonlyArray<string>, bytes: Uint8Array) =>
  Effect.callback<string, PdfTextError>((resume) => {
    const child = execFile(
      program,
      [...args],
      { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: 120_000 },
      (error, stdout) => {
        if (error !== null) {
          const missing = (error as NodeJS.ErrnoException).code === "ENOENT";
          resume(
            Effect.fail(
              new PdfTextError({
                message: missing
                  ? `${program} is not installed (install poppler-utils)`
                  : `${program} failed: ${error.message}`,
              }),
            ),
          );
          return;
        }
        resume(Effect.succeed(stdout));
      },
    );
    child.stdin?.on("error", () => {});
    child.stdin?.end(trimPdfPadding(bytes));
  });

/**
 * Each page's text, in page order, keeping the printed layout (columns stay
 * on one line). Page `n` is at index `n - 1`.
 */
export const pdfPageTexts = (bytes: Uint8Array) =>
  runPoppler("pdftotext", ["-layout", "-enc", "UTF-8", "-q", "-", "-"], bytes).pipe(
    Effect.map((stdout) => {
      const pages = stdout.split("\f");
      // pdftotext ends every page with a form feed, so the last piece is empty.
      if (pages.length > 0 && pages[pages.length - 1]!.trim() === "") pages.pop();
      return pages;
    }),
  );

/**
 * Square inches of images that make a page a scan: about 40% of an A4 or
 * letter page. Scanners may cut a page into strips, so a page's images are
 * added up, each at the size it is drawn (pixels over its ppi).
 */
const SCANNED_PAGE_SQUARE_INCHES = 40;

/**
 * Reads `pdfimages -list` output and returns the pages mostly covered by
 * images. A page that is a picture is a scanned page, whether or not a
 * scanner app also put an OCR text layer over it.
 */
export const pagesWithPageImage = (imageList: string): ReadonlySet<number> => {
  const covered = new Map<number, number>();
  for (const line of imageList.split("\n")) {
    // page num type width height color comp bpc enc interp object ID x-ppi y-ppi size ratio
    const cells = line.trim().split(/\s+/);
    if (cells.length < 14 || cells[2] !== "image") continue;
    const [page, width, height, xPpi, yPpi] = [0, 3, 4, 12, 13].map((i) => Number(cells[i]));
    if (!Number.isInteger(page) || !(width! > 0) || !(height! > 0)) continue;
    if (!(xPpi! > 0) || !(yPpi! > 0)) continue;
    covered.set(page!, (covered.get(page!) ?? 0) + (width! / xPpi!) * (height! / yPpi!));
  }
  return new Set(
    [...covered].filter(([, inches]) => inches >= SCANNED_PAGE_SQUARE_INCHES).map(([page]) => page),
  );
};

/** How many pages of the PDF are page-sized images (scans). */
export const pdfScannedPageCount = (bytes: Uint8Array) =>
  runPoppler("pdfimages", ["-list", "-"], bytes).pipe(
    Effect.map((stdout) => pagesWithPageImage(stdout).size),
  );

const checkProgram = (program: string) =>
  Effect.callback<void, PdfTextError>((resume) => {
    execFile(program, ["-v"], (error) => {
      resume(
        error !== null && (error as NodeJS.ErrnoException).code === "ENOENT"
          ? Effect.fail(
              new PdfTextError({
                message: `${program} is not installed (apt install poppler-utils, brew install poppler)`,
              }),
            )
          : Effect.void,
      );
    });
  });

/** Fails with a clear message when poppler's `pdftotext` or `pdfimages` is missing. */
export const checkPoppler = Effect.all([checkProgram("pdftotext"), checkProgram("pdfimages")], {
  discard: true,
});

/**
 * `digital`: typed and exported, with a real text layer. `scanned_with_text`:
 * page images with a text layer a scanner app made by OCR (often noisy).
 * `scanned`: page images and no text at all.
 */
export type PdfKind = "digital" | "scanned_with_text" | "scanned";

export const classifyPdf = (counts: {
  readonly pageCount: number;
  readonly textPages: number;
  readonly scannedPages: number;
}): PdfKind => {
  if (counts.textPages === 0) return "scanned";
  return counts.scannedPages * 2 >= counts.pageCount ? "scanned_with_text" : "digital";
};
