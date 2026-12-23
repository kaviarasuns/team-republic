import { symbolKey } from "@team-republic/contracts";
import { SYMBOL_FILES } from "./party-symbols.gen.ts";

export function symbolImageUrl(name: string): string | null {
  const key = symbolKey(name);
  return Object.hasOwn(SYMBOL_FILES, key) ? `/symbols/${SYMBOL_FILES[key]}` : null;
}
