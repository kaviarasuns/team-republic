/**
 * Just enough PNG reading to store a candidate photo safely: check the
 * signature and chunk structure, read the size from IHDR, and keep only the
 * chunks needed to draw the image. Text, EXIF and timestamp chunks, which can
 * carry names, places or editing history, are dropped. Pixel data is copied
 * unchanged.
 */

export interface PngInfo {
  readonly width: number;
  readonly height: number;
}

export class PngError extends Error {
  override readonly name = "PngError";
}

const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** Critical chunks plus the ancillary chunks that change how pixels render. */
const KEPT_CHUNKS = new Set([
  "IHDR",
  "PLTE",
  "IDAT",
  "IEND",
  "tRNS",
  "gAMA",
  "cHRM",
  "sRGB",
  "iCCP",
  "sBIT",
  "pHYs",
]);

export const isPng = (bytes: Uint8Array): boolean =>
  bytes.length >= SIGNATURE.length && SIGNATURE.every((byte, i) => bytes[i] === byte);

interface Chunk {
  readonly type: string;
  readonly start: number;
  readonly end: number;
  readonly dataStart: number;
  readonly length: number;
}

const readChunks = (bytes: Uint8Array): Chunk[] => {
  if (!isPng(bytes)) throw new PngError("not a PNG file (missing signature)");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const chunks: Chunk[] = [];
  let offset = SIGNATURE.length;
  while (offset < bytes.length) {
    if (offset + 12 > bytes.length) throw new PngError("file ends inside a chunk header");
    const length = view.getUint32(offset);
    const type = String.fromCharCode(...bytes.subarray(offset + 4, offset + 8));
    if (!/^[A-Za-z]{4}$/.test(type)) throw new PngError(`bad chunk type at byte ${offset}`);
    const end = offset + 12 + length;
    if (end > bytes.length) throw new PngError(`chunk ${type} overruns the file`);
    chunks.push({ type, start: offset, end, dataStart: offset + 8, length });
    offset = end;
    if (type === "IEND") return chunks;
  }
  throw new PngError("no IEND chunk");
};

export const inspectPng = (bytes: Uint8Array): PngInfo => {
  const chunks = readChunks(bytes);
  const header = chunks[0];
  if (header === undefined || header.type !== "IHDR" || header.length < 8) {
    throw new PngError("first chunk is not IHDR");
  }
  if (!chunks.some((chunk) => chunk.type === "IDAT")) throw new PngError("no image data");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const width = view.getUint32(header.dataStart);
  const height = view.getUint32(header.dataStart + 4);
  if (width === 0 || height === 0) throw new PngError("image has a zero dimension");
  return { width, height };
};

/** The same PNG with only the chunks in KEPT_CHUNKS. */
export const stripPngMetadata = (bytes: Uint8Array): Uint8Array => {
  const kept = readChunks(bytes).filter((chunk) => KEPT_CHUNKS.has(chunk.type));
  const size = SIGNATURE.length + kept.reduce((sum, chunk) => sum + (chunk.end - chunk.start), 0);
  const out = new Uint8Array(size);
  out.set(SIGNATURE, 0);
  let offset = SIGNATURE.length;
  for (const chunk of kept) {
    out.set(bytes.subarray(chunk.start, chunk.end), offset);
    offset += chunk.end - chunk.start;
  }
  return out;
};
