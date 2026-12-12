import { ingestFail } from "./errors.ts";

/**
 * Which stored party row a party printed in an ECI file belongs to.
 *
 * Parties are shared across elections and keyed by `party.key`. A party with
 * an abbreviation is keyed `abbr:<ABBREVIATION>` (upper case, so "MKat" and
 * "MKAT" are one party); a bye-election party that no parties list
 * abbreviates is keyed `name:<normalised full name>`. The prefixes keep the
 * two namespaces apart, so no printed abbreviation can produce a name key.
 *
 * ECI's abbreviations are not stable across years. Comparing the parties
 * lists of TN 2011, 2016, 2021 and 2026 found two kinds of change, each
 * listed below by hand instead of guessed:
 *
 * - the same party printed under a new abbreviation (`RENAMED_ABBREVIATIONS`);
 * - an abbreviation given to a different party (`REUSED_ABBREVIATIONS`).
 *
 * Any other case where one key arrives with a different full name stops the
 * import (`checkSameParty`), so a new change is found instead of merging two
 * parties.
 */

/** Lower case, single spaces, straight apostrophes. */
export const normalisePartyName = (name: string): string =>
  name
    .replace(/[‘’]/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

/**
 * Abbreviations ECI changed for one party, printed abbreviation (upper case)
 * to the abbreviation it is stored and shown under. Each pair prints the same
 * full name in both lists.
 */
export const RENAMED_ABBREVIATIONS: ReadonlyMap<string, string> = new Map([
  // All India Anna Dravida Munnetra Kazhagam: AIADMK in 2011, ADMK from 2016.
  ["AIADMK", "ADMK"],
  // Communist Party of India (Marxist): CPM in 2011 and 2016, CPI(M) from 2021.
  ["CPM", "CPI(M)"],
  // All India Pattali Munnetra Katchi: AIPMK in 2016, AINPMK in 2021.
  ["AIPMK", "AINPMK"],
  // All Pensioners Party: APNP in 2016 and 2026, APEP in 2021.
  ["APEP", "APNP"],
  // Valamaana Tamizhagam Katchi: VTK in 2016, VATAK in 2021.
  ["VTK", "VATAK"],
]);

/**
 * Abbreviations ECI printed for two different parties. The party named here
 * (normalised full name) gets its own key; the other party keeps the plain
 * `abbr:` key. Both still show the printed abbreviation.
 */
export const REUSED_ABBREVIATIONS: ReadonlyArray<{
  readonly abbreviation: string;
  readonly name: string;
  readonly key: string;
}> = [
  // MMKA: Makkal Manadu Katchi in 2011 and 2016, Tamizhaga Murpokku Makkal
  // Katchi in 2021 and 2026.
  { abbreviation: "MMKA", name: "makkal manadu katchi", key: "abbr:MMKA/makkal-manadu-katchi" },
];

/** One party's full name spelt two ways in different years' lists. */
const SPELLING_VARIANTS: ReadonlyArray<readonly [string, string]> = [
  // AIJMK in 2011 and 2016.
  [
    "akhila india jananayaka makkal katchi (dr. issac)",
    "akhila india jananayaka makkal katchi (dr. isaac)",
  ],
  // DMMK in 2016, 2021 and 2026.
  ["desa makkal munnetrak kazhgam", "desa makkal munnetrak kazhagam"],
];

/** The abbreviation a printed one is stored and shown under. */
export const storedAbbreviation = (printed: string): string =>
  RENAMED_ABBREVIATIONS.get(printed.toUpperCase()) ?? printed;

/** The `party.key` for a party printed with this abbreviation and full name. */
export const abbreviationKey = (printed: string, fullName: string): string => {
  const upper = printed.toUpperCase();
  const name = normalisePartyName(fullName);
  const reused = REUSED_ABBREVIATIONS.find(
    (entry) => entry.abbreviation === upper && entry.name === name,
  );
  if (reused !== undefined) return reused.key;
  return `abbr:${storedAbbreviation(printed).toUpperCase()}`;
};

/** The `party.key` for a party stored by its full name alone. */
export const nameKey = (fullName: string): string => `name:${normalisePartyName(fullName)}`;

/** Letters and digits only, for comparing names that differ in case or punctuation. */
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

/**
 * Fails when a stored party and a newly read one share a key but name
 * different parties. Case, spacing and punctuation are ignored; known
 * spelling variants are accepted.
 */
export const checkSameParty = (key: string, storedName: string | null, readName: string) => {
  if (storedName === null) return;
  const stored = comparable(storedName);
  const read = comparable(readName);
  if (stored === read || isSpellingVariant(stored, read)) return;
  ingestFail(
    `party ${key} is stored as ${JSON.stringify(storedName)} but this file names it ${JSON.stringify(readName)}. If ECI reused the abbreviation, add it to REUSED_ABBREVIATIONS; if it is the same party spelt differently, add it to SPELLING_VARIANTS (apps/api/src/ingest/party-identity.ts)`,
  );
};
