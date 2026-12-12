import { SYMBOL_FILES } from "./party-symbols.gen.ts";

/**
 * ECI prints one symbol several ways ("Rising Sun", "Rising sun",
 * "Auto- Rickshaw", "Bow & Arrow"), so names are matched on their letters and
 * digits, with "&" read as "and". Keep in step with the key in
 * apps/api/src/symbols/import-eci.ts.
 */
const symbolKey = (name: string): string =>
  name
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]/g, "");

/** The ECI drawing of a symbol, or null when we have none for that name. */
export function symbolImageUrl(name: string): string | null {
  const key = symbolKey(name);
  // Own keys only: "constructor" must not find Object.prototype's.
  return Object.hasOwn(SYMBOL_FILES, key) ? `/symbols/${SYMBOL_FILES[key]}` : null;
}
