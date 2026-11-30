/**
 * Just enough JPEG reading to store a candidate photo safely: check that the
 * bytes are a baseline or progressive JPEG, read its size, and drop metadata
 * segments (EXIF, XMP, IPTC, comments) that can carry GPS positions, camera
 * serials or editing history. Pixel data is never decoded or re-encoded.
 */

export interface JpegInfo {
  readonly width: number;
  readonly height: number;
}

export class JpegError extends Error {
  override readonly name = "JpegError";
}

const SOI = 0xd8;
const EOI = 0xd9;
const SOS = 0xda;
const COM = 0xfe;

/** Start-of-frame markers that carry the image size (not DHT 0xc4, JPG 0xc8, DAC 0xcc). */
const isStartOfFrame = (marker: number): boolean =>
  marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;

/**
 * APP segments kept: APP0 (JFIF), APP2 (ICC colour profile) and APP14 (Adobe
 * colour transform). Dropping the last two would change how colours render.
 */
const KEPT_APP_MARKERS = new Set([0xe0, 0xe2, 0xee]);

const isAppMarker = (marker: number): boolean => marker >= 0xe0 && marker <= 0xef;

/** Standalone markers have no length field. */
const isStandalone = (marker: number): boolean =>
  marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7);

interface Segment {
  readonly marker: number;
  /** Offset of the 0xFF that starts the segment. */
  readonly start: number;
  /** Offset just past the segment. */
  readonly end: number;
}

/** Walks the header segments up to and including SOS. Throws JpegError on malformed input. */
const readHeaderSegments = (bytes: Uint8Array): Segment[] => {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== SOI) {
    throw new JpegError("not a JPEG file (missing start-of-image marker)");
  }
  const segments: Segment[] = [];
  let offset = 2;
  while (offset < bytes.length) {
    if (bytes[offset] !== 0xff) throw new JpegError(`expected a marker at byte ${offset}`);
    // Any number of 0xFF fill bytes may precede a marker.
    let markerOffset = offset + 1;
    while (markerOffset < bytes.length && bytes[markerOffset] === 0xff) markerOffset += 1;
    if (markerOffset >= bytes.length) throw new JpegError("file ends inside a marker");
    const marker = bytes[markerOffset]!;
    if (marker === EOI) throw new JpegError("image ends before any scan data");
    if (isStandalone(marker)) {
      segments.push({ marker, start: offset, end: markerOffset + 1 });
      offset = markerOffset + 1;
      continue;
    }
    if (markerOffset + 2 >= bytes.length) throw new JpegError("file ends inside a segment length");
    const length = (bytes[markerOffset + 1]! << 8) | bytes[markerOffset + 2]!;
    if (length < 2) throw new JpegError(`segment 0x${marker.toString(16)} has length ${length}`);
    const end = markerOffset + 1 + length;
    if (end > bytes.length)
      throw new JpegError(`segment 0x${marker.toString(16)} overruns the file`);
    segments.push({ marker, start: offset, end });
    if (marker === SOS) return segments;
    offset = end;
  }
  throw new JpegError("no scan data found");
};

/** Width and height from the start-of-frame segment. */
export const inspectJpeg = (bytes: Uint8Array): JpegInfo => {
  const frame = readHeaderSegments(bytes).find((segment) => isStartOfFrame(segment.marker));
  if (frame === undefined) throw new JpegError("no start-of-frame segment");
  // FF Cx, length (2), precision (1), height (2), width (2).
  const at = frame.start + 2 + 2 + 1;
  if (at + 4 > frame.end) throw new JpegError("start-of-frame segment is too short");
  const height = (bytes[at]! << 8) | bytes[at + 1]!;
  const width = (bytes[at + 2]! << 8) | bytes[at + 3]!;
  if (width === 0 || height === 0) throw new JpegError("image has a zero dimension");
  return { width, height };
};

/** The same JPEG with metadata segments removed. Scan data is copied unchanged. */
export const stripJpegMetadata = (bytes: Uint8Array): Uint8Array => {
  const segments = readHeaderSegments(bytes);
  const kept = segments.filter(
    (segment) =>
      segment.marker !== COM &&
      (!isAppMarker(segment.marker) || KEPT_APP_MARKERS.has(segment.marker)),
  );
  const scanStart = segments.at(-1)!.end;
  const size =
    2 +
    kept.reduce((sum, segment) => sum + (segment.end - segment.start), 0) +
    (bytes.length - scanStart);
  const out = new Uint8Array(size);
  out[0] = 0xff;
  out[1] = SOI;
  let offset = 2;
  for (const segment of kept) {
    out.set(bytes.subarray(segment.start, segment.end), offset);
    offset += segment.end - segment.start;
  }
  out.set(bytes.subarray(scanStart), offset);
  return out;
};
