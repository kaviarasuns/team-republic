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

export const pdfPageTexts = (bytes: Uint8Array) =>
  runPoppler("pdftotext", ["-layout", "-enc", "UTF-8", "-q", "-", "-"], bytes).pipe(
    Effect.map((stdout) => {
      const pages = stdout.split("\f");
      if (pages.length > 0 && pages[pages.length - 1]!.trim() === "") pages.pop();
      return pages;
    }),
  );

const SCANNED_PAGE_SQUARE_INCHES = 40;

export const pagesWithPageImage = (imageList: string): ReadonlySet<number> => {
  const covered = new Map<number, number>();
  for (const line of imageList.split("\n")) {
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

export const checkPoppler = Effect.all([checkProgram("pdftotext"), checkProgram("pdfimages")], {
  discard: true,
});

export type PdfKind = "digital" | "scanned_with_text" | "scanned";

export const classifyPdf = (counts: {
  readonly pageCount: number;
  readonly textPages: number;
  readonly scannedPages: number;
}): PdfKind => {
  if (counts.textPages === 0) return "scanned";
  return counts.scannedPages * 2 >= counts.pageCount ? "scanned_with_text" : "digital";
};
