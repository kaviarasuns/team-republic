import { describe, expect, it } from "vitest";
import { inspectJpeg, JpegError, stripJpegMetadata } from "../../src/photos/jpeg.ts";

/** A segment: FF, marker, big-endian length (payload + 2), payload. */
const segment = (marker: number, payload: number[]) => [
  0xff,
  marker,
  (payload.length + 2) >> 8,
  (payload.length + 2) & 0xff,
  ...payload,
];

/** A structurally valid JPEG header with made-up scan bytes. */
const fakeJpeg = (extra: number[][] = []) =>
  new Uint8Array([
    0xff,
    0xd8,
    ...segment(0xe0, [0x4a, 0x46, 0x49, 0x46, 0x00]), // APP0 JFIF
    ...extra.flat(),
    ...segment(0xdb, [0x00, ...Array(64).fill(1)]), // DQT
    // SOF0: precision 8, height 0x01C8 (456), width 0x0157 (343), 1 component.
    ...segment(0xc0, [0x08, 0x01, 0xc8, 0x01, 0x57, 0x01, 0x01, 0x11, 0x00]),
    ...segment(0xda, [0x01, 0x01, 0x00, 0x00, 0x3f, 0x00]), // SOS
    0x12,
    0x34,
    0xff,
    0x00,
    0x56, // scan data, with a stuffed FF00
    0xff,
    0xd9,
  ]);

const exif = segment(0xe1, [0x45, 0x78, 0x69, 0x66, 0x00, 0x00, 0x47, 0x50, 0x53]);
const icc = segment(0xe2, [0x49, 0x43, 0x43]);
const comment = segment(0xfe, [0x68, 0x69]);
const iptc = segment(0xed, [0x50, 0x68]);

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
