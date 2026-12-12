import type { Locale } from "@team-republic/client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

const STORAGE_KEY = "team-republic-locale";

const readStoredLocale = (): Locale => {
  try {
    return localStorage.getItem(STORAGE_KEY) === "ta" ? "ta" : "en";
  } catch {
    return "en";
  }
};

type LocaleContextValue = { readonly locale: Locale; readonly toggleLocale: () => void };

const LocaleContext = createContext<LocaleContextValue | null>(null);

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>(readStoredLocale);

  useEffect(() => {
    document.documentElement.lang = locale;
    try {
      localStorage.setItem(STORAGE_KEY, locale);
    } catch {
      return;
    }
  }, [locale]);

  const toggleLocale = () => setLocale((current) => (current === "en" ? "ta" : "en"));

  return <LocaleContext value={{ locale, toggleLocale }}>{children}</LocaleContext>;
}

export function useLocale(): LocaleContextValue {
  const context = useContext(LocaleContext);
  if (context === null) throw new Error("useLocale must be used within LocaleProvider");
  return context;
}
