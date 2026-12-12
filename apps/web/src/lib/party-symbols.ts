import { SYMBOL_FILES } from "./party-symbols.gen.ts";

const symbolKey = (name: string): string =>
  name
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]/g, "");

export function symbolImageUrl(name: string): string | null {
  const key = symbolKey(name);
  return Object.hasOwn(SYMBOL_FILES, key) ? `/symbols/${SYMBOL_FILES[key]}` : null;
}
