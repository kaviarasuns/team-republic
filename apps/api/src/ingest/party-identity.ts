import { ingestFail } from "./errors.ts";

export const normalisePartyName = (name: string): string =>
  name
    .replace(/[‘’]/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

export const RENAMED_ABBREVIATIONS: ReadonlyMap<string, string> = new Map([
  ["AIADMK", "ADMK"],
  ["CPM", "CPI(M)"],
  ["AIPMK", "AINPMK"],
  ["APEP", "APNP"],
  ["VTK", "VATAK"],
]);

export const REUSED_ABBREVIATIONS: ReadonlyArray<{
  readonly abbreviation: string;
  readonly name: string;
  readonly key: string;
}> = [
  { abbreviation: "MMKA", name: "makkal manadu katchi", key: "abbr:MMKA/makkal-manadu-katchi" },
];

const SPELLING_VARIANTS: ReadonlyArray<readonly [string, string]> = [
  [
    "akhila india jananayaka makkal katchi (dr. issac)",
    "akhila india jananayaka makkal katchi (dr. isaac)",
  ],
  ["desa makkal munnetrak kazhgam", "desa makkal munnetrak kazhagam"],
];

export const storedAbbreviation = (printed: string): string =>
  RENAMED_ABBREVIATIONS.get(printed.toUpperCase()) ?? printed;

export const abbreviationKey = (printed: string, fullName: string): string => {
  const upper = printed.toUpperCase();
  const name = normalisePartyName(fullName);
  const reused = REUSED_ABBREVIATIONS.find(
    (entry) => entry.abbreviation === upper && entry.name === name,
  );
  if (reused !== undefined) return reused.key;
  return `abbr:${storedAbbreviation(printed).toUpperCase()}`;
};

export const nameKey = (fullName: string): string => `name:${normalisePartyName(fullName)}`;

const comparable = (name: string): string =>
  normalisePartyName(name)
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]/g, "");

const isSpellingVariant = (left: string, right: string): boolean =>
  SPELLING_VARIANTS.some(
    ([a, b]) =>
      (comparable(a) === left && comparable(b) === right) ||
      (comparable(a) === right && comparable(b) === left),
  );

export const checkSameParty = (key: string, storedName: string | null, readName: string) => {
  if (storedName === null) return;
  const stored = comparable(storedName);
  const read = comparable(readName);
  if (stored === read || isSpellingVariant(stored, read)) return;
  ingestFail(
    `party ${key} is stored as ${JSON.stringify(storedName)} but this file names it ${JSON.stringify(readName)}. If ECI reused the abbreviation, add it to REUSED_ABBREVIATIONS; if it is the same party spelt differently, add it to SPELLING_VARIANTS (apps/api/src/ingest/party-identity.ts)`,
  );
};
