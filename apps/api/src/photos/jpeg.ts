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

const MARKER_BYTES = 2;
const LENGTH_BYTES = 2;
const PRECISION_BYTES = 1;
const SOF_HEIGHT_OFFSET = MARKER_BYTES + LENGTH_BYTES + PRECISION_BYTES;

const isStartOfFrame = (marker: number): boolean =>
  marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;

const KEPT_APP_MARKERS = new Set([0xe0, 0xe2, 0xee]);

const isAppMarker = (marker: number): boolean => marker >= 0xe0 && marker <= 0xef;

const isStandalone = (marker: number): boolean =>
  marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7);

interface Segment {
  readonly marker: number;
  readonly start: number;
  readonly end: number;
}

const readHeaderSegments = (bytes: Uint8Array): Segment[] => {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== SOI) {
    throw new JpegError("not a JPEG file (missing start-of-image marker)");
  }
  const segments: Segment[] = [];
  let offset = 2;
  while (offset < bytes.length) {
    if (bytes[offset] !== 0xff) throw new JpegError(`expected a marker at byte ${offset}`);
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

export const inspectJpeg = (bytes: Uint8Array): JpegInfo => {
  const frame = readHeaderSegments(bytes).find((segment) => isStartOfFrame(segment.marker));
  if (frame === undefined) throw new JpegError("no start-of-frame segment");
  const at = frame.start + SOF_HEIGHT_OFFSET;
  if (at + 4 > frame.end) throw new JpegError("start-of-frame segment is too short");
  const height = (bytes[at]! << 8) | bytes[at + 1]!;
  const width = (bytes[at + 2]! << 8) | bytes[at + 3]!;
  if (width === 0 || height === 0) throw new JpegError("image has a zero dimension");
  return { width, height };
};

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
