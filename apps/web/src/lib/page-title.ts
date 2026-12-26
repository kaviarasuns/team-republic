import { labels } from "@team-republic/client";
import type { Election } from "@team-republic/contracts";
import { useEffect } from "react";
import { useLocale } from "./locale.tsx";

export const usePageTitle = (...parts: ReadonlyArray<string | null>): void => {
  const { locale } = useLocale();
  const title = [...parts.filter((part) => part !== null), labels[locale].appName].join(" · ");
  useEffect(() => {
    document.title = title;
  }, [title]);
};

export const useElectionTitle = (): ((election: Election) => string) => {
  const { locale } = useLocale();
  return ({ house, kind, year }) => labels[locale].electionTitle[house][kind](year);
};
