import { describe, expect, it } from "vitest";
import { inspectJpeg, JpegError, stripJpegMetadata } from "../../src/photos/jpeg.ts";

const MARKER_SOI = 0xd8;
const MARKER_EOI = 0xd9;
const MARKER_SOF0 = 0xc0;
const MARKER_SOS = 0xda;
const MARKER_DQT = 0xdb;
const MARKER_APP0 = 0xe0;
const MARKER_APP1 = 0xe1;
const MARKER_APP2 = 0xe2;
const MARKER_APP13 = 0xed;
const MARKER_COM = 0xfe;

const ascii = (text: string) => [...Buffer.from(text, "latin1")];
const uint16 = (value: number) => [value >> 8, value & 0xff];

const segment = (marker: number, payload: number[]) => [
  0xff,
  marker,
  ...uint16(payload.length + 2),
  ...payload,
];

const app0Jfif = () => segment(MARKER_APP0, ascii("JFIF\0"));

const quantisationTable = () => segment(MARKER_DQT, [0, ...Array(64).fill(1)]);

const sof0 = ({ width, height }: { readonly width: number; readonly height: number }) => {
  const precision = 8;
  const oneComponent = [1, 1, 0x11, 0];
  return segment(MARKER_SOF0, [precision, ...uint16(height), ...uint16(width), ...oneComponent]);
};

const startOfScan = () => segment(MARKER_SOS, [1, 1, 0, 0, 63, 0]);

const STUFFED_FF = [0xff, 0x00];
const scanData = () => [0x12, 0x34, ...STUFFED_FF, 0x56];

const fakeJpeg = (extra: number[][] = []) =>
  new Uint8Array([
    0xff,
    MARKER_SOI,
    ...app0Jfif(),
    ...extra.flat(),
    ...quantisationTable(),
    ...sof0({ width: 343, height: 456 }),
    ...startOfScan(),
    ...scanData(),
    0xff,
    MARKER_EOI,
  ]);

const exif = segment(MARKER_APP1, ascii("Exif\0\0GPS"));
const icc = segment(MARKER_APP2, ascii("ICC"));
const comment = segment(MARKER_COM, ascii("hi"));
const iptc = segment(MARKER_APP13, ascii("Ph"));

describe("inspectJpeg", () => {
  it("reads width and height from the frame header", () => {
    expect(inspectJpeg(fakeJpeg())).toEqual({ width: 343, height: 456 });
  });

  it("rejects bytes that are not a JPEG", () => {
    expect(() => inspectJpeg(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toThrow(JpegError);
  });

  it("rejects a truncated file", () => {
    expect(() => inspectJpeg(fakeJpeg().subarray(0, 30))).toThrow(JpegError);
  });
});

describe("stripJpegMetadata", () => {
  it("drops EXIF, IPTC and comments, keeps the colour profile and the scan data", () => {
    const original = fakeJpeg([exif, icc, comment, iptc]);
    const stripped = stripJpegMetadata(original);
    expect(stripped).toEqual(fakeJpeg([icc]));
    expect(inspectJpeg(stripped)).toEqual({ width: 343, height: 456 });
    expect(Buffer.from(stripped).includes(Buffer.from("Exif"))).toBe(false);
  });

  it("returns an equal file when there is nothing to strip", () => {
    expect(stripJpegMetadata(fakeJpeg())).toEqual(fakeJpeg());
  });
});
