import { createHash } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";
import { getDocument, OPS } from "pdfjs-dist/legacy/build/pdf.mjs";
import { USER_AGENT } from "../ingest/elections.ts";

/**
 * Writes the election-symbol images the web app shows beside a party, from
 * ECI's handbook "Political Parties and Election Symbols" (position as on
 * 01.04.2019). Its pages 120–133 draw the symbols reserved for recognised
 * parties and the symbols of parties covered by paragraphs 10A/10B; pages
 * 134–151 draw the 198 free symbols. Each drawing is printed above its name.
 *
 * The names below were read from those pages and checked by eye against the
 * drawings; a name is null where the drawing repeats one already taken. When
 * two parties' symbols share a name (Kerala Congress (M) and AIADMK both have
 * "Two Leaves"), the first listed wins, and Tamil Nadu's pages come first.
 *
 * Output: one transparent PNG per symbol in apps/web/public/symbols, and
 * apps/web/src/lib/party-symbols.gen.ts mapping a normalised symbol name to
 * its file. Run with `pnpm --filter @team-republic/api symbols:eci`, or pass
 * `--file <path>` to read a copy of the handbook already on disk.
 */

const LANDING_URL =
  "https://old.eci.gov.in/files/file/10381-political-parties-and-election-symbols/";
const SHA256 = "9815d05c04aef9b82b619f67e49de3dd8ccb474788fc4669f4b23ab34dee1f62";

/** Symbol names in the order the page draws them. */
const PAGES: ReadonlyArray<readonly [page: number, names: ReadonlyArray<string | null>]> = [
  // Tamil Nadu and Puducherry first, so their drawings win a shared name.
  [130, ["Scales", null, "Umbrella", "Table Lamp", null]],
  [131, ["Rising Sun", "Nagara", "Kite", "Car", null, null]],
  [129, ["Broom", "Conch", "Two Leaves", "Jug", "Rising Sun", "Mango"]],
  [
    120,
    [
      "Flowers & Grass",
      "Elephant",
      "Lotus",
      "Ears of Corn and Sickle",
      "Hammer, Sickle and Star",
      "Hand",
      "Clock",
    ],
  ],
  [121, ["Car", "Bicycle", "Ceiling Fan", "Maize", "Lock & Key"]],
  [122, [null, "Nangol", "Arrow", "Bungalow", "Hurricane Lamp", null]],
  [123, ["Farmer Ploughing (within square)", "Lion", "Coconut", "Spectacles", "Plough"]],
  [124, [null, "Ink Pot & Pen", "Banana", "Bow & Arrow", "Comb"]],
  [
    125,
    [
      null,
      "A Lady Farmer carrying Paddy on her head",
      "A Lady Farmer carrying Paddy on her head",
      "Two Leaves",
    ],
  ],
  [126, ["Ladder", "Spade & Stoker", "Railway Engine", "Bow and Arrow", "Cock"]],
  [127, ["Crown", "Book", "Drum", null, "Book", "Candles"]],
  [128, ["Star", "Electric Bulb", "Sun (without rays)", null, "Globe", null]],
  [132, ["Dao", "Hand Pump", null, null, null]],
  [133, ["Two Daos Intersecting", "Top", null, null, "Chair"]],
  [
    134,
    [
      "Air Conditioner",
      "Almirah",
      "Apple",
      "Auto-Rickshaw",
      "Baby Walker",
      "Balloon",
      "Bangles",
      "Basket containing Fruits",
      "Bat",
    ],
  ],
  [
    135,
    [
      "Batsman",
      "Battery Torch",
      "Bead Necklace",
      "Belt",
      "Bench",
      "Bicycle Pump",
      "Binoculars",
      "Biscuit",
      "Black Board",
      "Boat with Man and Sail",
      "Bottle",
      "Box",
    ],
  ],
  [
    136,
    [
      "Bread",
      "Bread Toaster",
      "Bricks",
      "Brief Case",
      "Brush",
      "Bucket",
      "Cake",
      "Calculator",
      "Camera",
      "Can",
      "Capsicum",
      "Carpet",
    ],
  ],
  [
    137,
    [
      "Carrom Board",
      "Cauliflower",
      "CCTV Camera",
      "Chain",
      "Chakki",
      "Chapati Roller",
      "Chappals",
      "Chess Board",
      "Chimney",
      "Clip",
      "Coat",
      "Coconut Farm",
    ],
  ],
  [
    138,
    [
      "Colour Tray & Brush",
      "Computer",
      "Computer Mouse",
      "Cot",
      "Crane",
      "Cube",
      "Cup & Saucer",
      "Cutting Pliers",
      "Diamond",
      "Diesel Pump",
      "Dish Antenna",
      "Dolli",
    ],
  ],
  [
    139,
    [
      "Door Bell",
      "Door Handle",
      "Drill Machine",
      "Dumbbells",
      "Ear Rings",
      "Electric Pole",
      "Envelope",
      "Extension Board",
      "Flute",
    ],
  ],
  [
    140,
    [
      "Football",
      "Football Player",
      "Fountain",
      "Frock",
      "Frying Pan",
      "Funnel",
      "Ganna Kisan",
      "Gas Cylinder",
      "Gas Stove",
      "Gift Pack",
      "Ginger",
      "Glass Tumbler",
    ],
  ],
  [
    141,
    [
      "Gramophone",
      "Grapes",
      "Green Chilli",
      "Hand Cart",
      "Harmonium",
      "Hat",
      "Head Phone",
      "Helicopter",
      "Helmet",
    ],
  ],
  [
    142,
    [
      "Hockey and Ball",
      "Hour Glass",
      "Ice Cream",
      "Immersion Rod",
      "Iron",
      "Jackfruit",
      "Kettle",
      "Key",
      "Kitchen Sink",
    ],
  ],
  [
    143,
    [
      "Lady Finger",
      "Lady Purse",
      "Laptop",
      "Latch",
      "Letter Box",
      "Lighter",
      "Ludo",
      "Lunch Box",
      "Man Blowing Turha",
      "Matchbox",
      "Mike",
      "Mixee",
    ],
  ],
  [
    144,
    [
      "Nail Cutter",
      "Neck Tie",
      "Noodles Bowl",
      "Pan",
      "Pants",
      "Peanuts",
      "Pears",
      "Peas",
      "Pen Drive",
      "Pen Nib with Seven Rays",
      "Pen Stand",
      "Pencil Box",
    ],
  ],
  [
    145,
    [
      "Pencil Sharpener",
      "Pendulum",
      "Pestle and Mortar",
      "Petrol Pump",
      "Phone Charger",
      "Pillow",
      "Pineapple",
      "Plastering Trowel",
      "Plate Containing Food",
      "Plate Stand",
      "Pot",
      "Pressure Cooker",
    ],
  ],
  [
    146,
    [
      "Punching Machine",
      "Razor",
      "Refrigerator",
      "Ring",
      "Road Roller",
      "Robot",
      "Room Cooler",
      "Room Heater",
      "Rubber Stamp",
      "Safety Pin",
      "Saw",
      "School Bag",
    ],
  ],
  [
    147,
    [
      "Scissors",
      "Sewing Machine",
      "Ship",
      "Shoe",
      "Shutter",
      "Sitar",
      "Skipping Rope",
      "Slate",
      "Soap Dish",
      "Socks",
      "Sofa",
      "Spanner",
    ],
  ],
  [
    148,
    [
      "Stapler",
      "Stethoscope",
      "Stool",
      "Stumps",
      "Swing",
      "Switchboard",
      "Syringe",
      "T.V. Remote",
      "Table",
      "Tea Filter",
      "Telephone",
      "Television",
    ],
  ],
  [
    149,
    [
      "Tennis Racket & Ball",
      "Tent",
      "Throwing a Javelin",
      "Tiller",
      "Toffees",
      "Tongs",
      // The drawings swap these two; the list on page 117 does not.
      "Tooth Paste",
      "Tooth Brush",
      "Tractor Chalata Kisan",
    ],
  ],
  [
    150,
    [
      "Tray",
      "Triangle",
      "Truck",
      "Trumpet",
      "Tube Light",
      "Typewriter",
      "Tyres",
      "Vacuum Cleaner",
      "Violin",
      "Walking Stick",
      "Wall Hook",
      "Wallet",
    ],
  ],
  [
    151,
    [
      "Walnut",
      "Water Melon",
      "Water Tank",
      "Well",
      "Wheel Barrow",
      "Whistle",
      "Window",
      "Winnower",
      "Wool and Needle",
    ],
  ],
];

/**
 * The lookup key: "&" read as "and", then lower case letters and digits only
 * ("Auto- Rickshaw" → "autorickshaw", "Bow & Arrow" → "bowandarrow").
 */
const symbolKey = (name: string): string =>
  name
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]/g, "");

/** The file name: words joined by hyphens ("Pen Nib with Seven Rays" → "pen-nib-with-seven-rays"). */
const fileSlug = (name: string): string =>
  name
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** Longest side of a written image, in pixels: sharp in the directory's 24 × 20 px box on a 3x screen. */
const MAX_SIDE = 72;

/** A decoded image as pdfjs hands it over. */
interface PdfImage {
  readonly width: number;
  readonly height: number;
  readonly kind: number;
  readonly data?: Uint8Array;
}

interface Gray {
  readonly width: number;
  readonly height: number;
  /** One luminance byte per pixel, 0 black to 255 white. */
  readonly pixels: Uint8Array;
}

/** pdfjs ImageKind: 1 is 1 bit per pixel, 2 is RGB, 3 is RGBA. */
const toGray = (image: PdfImage & { readonly data: Uint8Array }): Gray => {
  const { width, height, kind, data } = image;
  const pixels = new Uint8Array(width * height);
  if (kind === 1) {
    const rowBytes = Math.ceil(width / 8);
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++)
        pixels[y * width + x] = (data[y * rowBytes + (x >> 3)]! >> (7 - (x & 7))) & 1 ? 255 : 0;
  } else {
    const channels = kind === 3 ? 4 : 3;
    for (let i = 0; i < width * height; i++) {
      const o = i * channels;
      pixels[i] = Math.round(0.299 * data[o]! + 0.587 * data[o + 1]! + 0.114 * data[o + 2]!);
    }
  }
  return { width, height, pixels };
};

/** Crops the white margin, keeping one pixel of it. */
const trim = (image: Gray): Gray => {
  const { width, height, pixels } = image;
  let top = height,
    left = width,
    bottom = -1,
    right = -1;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (pixels[y * width + x]! < 224) {
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
        left = Math.min(left, x);
        right = Math.max(right, x);
      }
  if (bottom < 0) throw new Error("blank symbol image");
  top = Math.max(0, top - 1);
  left = Math.max(0, left - 1);
  bottom = Math.min(height - 1, bottom + 1);
  right = Math.min(width - 1, right + 1);
  const w = right - left + 1,
    h = bottom - top + 1;
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    out.set(pixels.subarray((top + y) * width + left, (top + y) * width + left + w), y * w);
  return { width: w, height: h, pixels: out };
};

/** Area-average downscale so the longer side is at most MAX_SIDE. */
const shrink = (image: Gray): Gray => {
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
  if (scale === 1) return image;
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));
  const out = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    const y0 = Math.floor((y * image.height) / height),
      y1 = Math.max(y0 + 1, Math.floor(((y + 1) * image.height) / height));
    for (let x = 0; x < width; x++) {
      const x0 = Math.floor((x * image.width) / width),
        x1 = Math.max(x0 + 1, Math.floor(((x + 1) * image.width) / width));
      let sum = 0;
      for (let sy = y0; sy < y1; sy++)
        for (let sx = x0; sx < x1; sx++) sum += image.pixels[sy * image.width + sx]!;
      out[y * width + x] = Math.round(sum / ((y1 - y0) * (x1 - x0)));
    }
  }
  return { width, height, pixels: out };
};

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

const crc32 = (bytes: Uint8Array): number => {
  let c = 0xffffffff;
  for (const byte of bytes) c = crcTable[(c ^ byte) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

const pngChunk = (type: string, data: Uint8Array): Buffer => {
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
};

/** Black ink whose opacity is the drawing's darkness, so it sits on any background. */
const inkPng = (image: Gray): Buffer => {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(image.width, 0);
  header.writeUInt32BE(image.height, 4);
  header[8] = 8; // bit depth
  header[9] = 4; // grey + alpha
  const stride = image.width * 2 + 1;
  const raw = Buffer.alloc(stride * image.height);
  for (let y = 0; y < image.height; y++)
    for (let x = 0; x < image.width; x++) {
      const darkness = 255 - image.pixels[y * image.width + x]!;
      // Paper is rarely pure white in a scan: drop faint grey, stretch the rest.
      const alpha = Math.max(0, Math.min(255, Math.round((darkness - 24) * (255 / 200))));
      raw[y * stride + 1 + x * 2] = 0;
      raw[y * stride + 2 + x * 2] = alpha;
    }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", header),
    pngChunk("IDAT", deflateSync(raw, { level: 9 })),
    pngChunk("IEND", new Uint8Array()),
  ]);
};

/** The handbook's download page hands out a one-time confirm link with a session cookie. */
const download = async (): Promise<Uint8Array> => {
  const page = await fetch(`${LANDING_URL}?do=download`, { headers: { "User-Agent": USER_AGENT } });
  if (!page.ok) throw new Error(`${LANDING_URL}: HTTP ${page.status}`);
  const cookie = page.headers
    .getSetCookie()
    .map((value) => value.split(";")[0])
    .join("; ");
  const confirm = /href='([^']*do=download[^']*confirm=1[^']*)'/.exec(await page.text())?.[1];
  if (confirm === undefined) throw new Error(`${LANDING_URL}: no download link on the page`);
  const file = await fetch(confirm.replace(/&amp;/g, "&"), {
    headers: { "User-Agent": USER_AGENT, Cookie: cookie },
  });
  if (!file.ok) throw new Error(`handbook download: HTTP ${file.status}`);
  return new Uint8Array(await file.arrayBuffer());
};

const main = async () => {
  const fileFlag = process.argv.indexOf("--file");
  const bytes =
    fileFlag === -1
      ? await download()
      : new Uint8Array(await readFile(process.argv[fileFlag + 1] ?? ""));
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  if (sha256 !== SHA256) {
    throw new Error(`handbook sha256 is ${sha256}, expected ${SHA256}: re-check every name`);
  }

  const repoRoot = fileURLToPath(new URL("../../../..", import.meta.url));
  const imageDir = path.join(repoRoot, "apps/web/public/symbols");
  const modulePath = path.join(repoRoot, "apps/web/src/lib/party-symbols.gen.ts");

  const doc = await getDocument({
    data: bytes,
    verbosity: 0,
    isOffscreenCanvasSupported: false,
    isImageDecoderSupported: false,
  }).promise;
  // pdfjs keeps a drawing that repeats under the first page that paints it,
  // so pages are read in file order; PAGES order only decides a shared name.
  const chosen = new Map<string, { name: string; rank: number; image: Gray }>();
  const inFileOrder = PAGES.map(([page, names], rank) => ({ page, names, rank })).sort(
    (a, b) => a.page - b.page,
  );
  for (const { page: pageNumber, names, rank } of inFileOrder) {
    const page = await doc.getPage(pageNumber);
    const ops = await page.getOperatorList();
    const ids = ops.fnArray.flatMap((fn, index) =>
      fn === OPS.paintImageXObject ? [ops.argsArray[index][0] as string] : [],
    );
    if (ids.length !== names.length) {
      throw new Error(`page ${pageNumber}: ${ids.length} drawings, ${names.length} names`);
    }
    for (const [index, name] of names.entries()) {
      if (name === null) continue;
      const key = symbolKey(name);
      const held = chosen.get(key);
      if (held !== undefined && held.rank <= rank) continue;
      // A drawing that repeats an earlier page's never arrives on this page.
      const image = await new Promise<PdfImage | null>((resolve, reject) => {
        const timer = setTimeout(
          () => reject(new Error(`page ${pageNumber}: drawing ${index} (${name}) never decoded`)),
          10_000,
        );
        page.objs.get(ids[index]!, (value: PdfImage | null) => {
          clearTimeout(timer);
          resolve(value);
        });
      });
      if (!image?.data) {
        throw new Error(`page ${pageNumber}: drawing ${index} (${name}) has no pixels`);
      }
      chosen.set(key, { name, rank, image: toGray({ ...image, data: image.data }) });
    }
  }

  // Every page checked: only now replace the old drawings.
  await rm(imageDir, { recursive: true, force: true });
  await mkdir(imageDir, { recursive: true });
  const entries = new Map<string, string>();
  const files = new Set<string>();
  for (const [key, { name, image }] of chosen) {
    const file = `${fileSlug(name)}.png`;
    if (files.has(file)) throw new Error(`${file} is written twice`);
    files.add(file);
    await writeFile(path.join(imageDir, file), inkPng(shrink(trim(image))));
    entries.set(key, file);
  }

  const sorted = [...entries].sort(([a], [b]) => a.localeCompare(b));
  // Bare keys where the name allows, as the formatter writes them.
  const lines = sorted.map(
    ([key, file]) =>
      `  ${/^[a-z]\w*$/.test(key) ? key : JSON.stringify(key)}: ${JSON.stringify(file)},`,
  );
  await writeFile(
    modulePath,
    `// Generated by apps/api/src/symbols/import-eci.ts. Do not edit.
//
// Drawings from ECI, "Political Parties and Election Symbols" (position as on
// 01.04.2019), ${LANDING_URL}
// sha256 ${SHA256}

/** Symbol name key (see symbolKey in ../lib/party-symbols.ts) → file in /symbols. */
export const SYMBOL_FILES: Readonly<Record<string, string>> = {
${lines.join("\n")}
};
`,
  );
  console.log(`wrote ${entries.size} symbols to ${path.relative(repoRoot, imageDir)}`);
  process.exit(0);
};

await main();
