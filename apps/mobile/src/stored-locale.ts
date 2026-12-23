import type { Locale } from "@team-republic/client";
import { File, Paths } from "expo-file-system";

const file = new File(Paths.document, "locale.txt");

export const readStoredLocale = (): Locale | null => {
  try {
    if (!file.exists) return null;
    const stored = file.textSync();
    return stored === "ta" || stored === "en" ? stored : null;
  } catch {
    return null;
  }
};

export const storeLocale = (locale: Locale): void => {
  try {
    file.writeSync(locale);
  } catch (error) {
    console.warn("could not remember the language", error);
  }
};
