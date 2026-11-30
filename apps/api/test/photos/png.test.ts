import { describe, expect, it } from "vitest";
import { inspectPng, isPng, PngError, stripPngMetadata } from "../../src/photos/png.ts";
import { prepareImage } from "../../src/photos/store-photo.ts";

const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** A chunk with a zero CRC; nothing here checks CRCs, the bytes are copied as-is. */
const chunk = (type: string, data: number[]) => [
  (data.length >>> 24) & 0xff,
  (data.length >>> 16) & 0xff,
  (data.length >>> 8) & 0xff,
  data.length & 0xff,
  ...[...type].map((c) => c.charCodeAt(0)),
  ...data,
  0,
  0,
  0,
  0,
];

// IHDR: width 212, height 238, bit depth 8, colour type 2, then three zero bytes.
const ihdr = chunk("IHDR", [0, 0, 0, 212, 0, 0, 0, 238, 8, 2, 0, 0, 0]);
const idat = chunk("IDAT", [0x78, 0x9c, 0x01, 0x02]);
const iend = chunk("IEND", []);
const text = chunk("tEXt", [...Buffer.from("Author\0Somebody")]);
const exif = chunk("eXIf", [0x4d, 0x4d]);
const gamma = chunk("gAMA", [0, 0, 0xb1, 0x8f]);

const png = (extra: number[][] = []) =>
  new Uint8Array([...signature, ...ihdr, ...extra.flat(), ...idat, ...iend]);

describe("PNG handling", () => {
  it("reads the size from IHDR", () => {
    expect(isPng(png())).toBe(true);
    expect(inspectPng(png())).toEqual({ width: 212, height: 238 });
  });

  it("drops text and EXIF chunks, keeps colour chunks and image data", () => {
    const stripped = stripPngMetadata(png([text, gamma, exif]));
    expect(stripped).toEqual(png([gamma]));
    expect(Buffer.from(stripped).includes(Buffer.from("Somebody"))).toBe(false);
  });

  it("rejects truncated or non-PNG bytes", () => {
    expect(() => inspectPng(png().subarray(0, 20))).toThrow(PngError);
    expect(isPng(new Uint8Array([0xff, 0xd8, 0xff]))).toBe(false);
  });

  it("detects the format from the bytes, not the file name", () => {
    expect(prepareImage(png([text]))).toMatchObject({
      mediaType: "image/png",
      extension: "png",
      size: { width: 212, height: 238 },
    });
  });
});
