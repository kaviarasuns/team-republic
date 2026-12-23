import type { Locale } from "@team-republic/client";

const KEY = "team-republic-locale";

export const readStoredLocale = (): Locale | null => {
  if (typeof localStorage === "undefined") return null;
  const stored = localStorage.getItem(KEY);
  return stored === "ta" || stored === "en" ? stored : null;
};

export const storeLocale = (locale: Locale): void => {
  localStorage.setItem(KEY, locale);
};
