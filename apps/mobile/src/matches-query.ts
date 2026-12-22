import { localizedName, type Locale } from "@team-republic/client";
import type { ConstituencySummary } from "@team-republic/contracts";

export const matchesQuery = (item: ConstituencySummary, query: string, locale: Locale): boolean => {
  const normalized = query.trim().toLowerCase();
  if (normalized.length === 0) {
    return true;
  }
  const numberText = String(item.number);
  if (numberText.includes(normalized)) {
    return true;
  }
  const en = item.name.en?.toLowerCase() ?? "";
  const ta = item.name.ta ?? "";
  if (en.includes(normalized) || ta.includes(normalized)) {
    return true;
  }
  const shown = localizedName(item.name, locale)?.toLowerCase() ?? "";
  return shown.includes(normalized);
};
