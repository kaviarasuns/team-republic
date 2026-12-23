import { describe, expect, it } from "vitest";
import { inspectPng, isPng, PngError, stripPngMetadata } from "../../src/photos/png.ts";
import { prepareImage } from "../../src/photos/store-photo.ts";

const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const uint32 = (value: number) => [
  (value >>> 24) & 0xff,
  (value >>> 16) & 0xff,
  (value >>> 8) & 0xff,
  value & 0xff,
];

const UNCHECKED_CRC = [0, 0, 0, 0];

const chunk = (type: string, data: number[]) => [
  ...uint32(data.length),
  ...[...type].map((c) => c.charCodeAt(0)),
  ...data,
  ...UNCHECKED_CRC,
];

const BIT_DEPTH_8 = 8;
const COLOUR_RGB = 2;
const DEFAULT_COMPRESSION_FILTER_INTERLACE = [0, 0, 0];

const ihdr = chunk("IHDR", [
  ...uint32(212),
  ...uint32(238),
  BIT_DEPTH_8,
  COLOUR_RGB,
  ...DEFAULT_COMPRESSION_FILTER_INTERLACE,
]);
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
