import type { Locale } from "@team-republic/client";
import { getLocales } from "expo-localization";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

import { readStoredLocale, storeLocale } from "./stored-locale";

const deviceLanguage = getLocales()[0]?.languageCode;
const deviceLocale: Locale = deviceLanguage === "ta" ? "ta" : "en";

type LocaleContextValue = {
  readonly locale: Locale;
  readonly setLocale: (locale: Locale) => void;
  readonly toggleLocale: () => void;
};

const LocaleContext = createContext<LocaleContextValue | null>(null);

export const LocaleProvider = ({ children }: { readonly children: ReactNode }) => {
  const [locale, setLocaleState] = useState<Locale>(() => readStoredLocale() ?? deviceLocale);
  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    storeLocale(next);
  }, []);
  const toggleLocale = useCallback(() => {
    setLocale(locale === "en" ? "ta" : "en");
  }, [locale, setLocale]);

  const value = useMemo(
    () => ({ locale, setLocale, toggleLocale }),
    [locale, setLocale, toggleLocale],
  );

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
};

export const useLocale = (): LocaleContextValue => {
  const value = useContext(LocaleContext);
  if (value === null) {
    throw new Error("useLocale must be used within LocaleProvider");
  }
  return value;
};
