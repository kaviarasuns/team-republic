import { formatNumber, labels, type Locale } from "@team-republic/client";
import type { Affidavit, Candidacy, CandidateId, ResultRow } from "@team-republic/contracts";

export const MIN_COMPARED = 2;
export const MAX_COMPARED = 4;

const SEPARATOR = ".";

export const comparedInAddress = (ids: ReadonlyArray<CandidateId>): string => ids.join(SEPARATOR);

export const comparedCandidates = (
  candidates: ReadonlyArray<ResultRow>,
  address: string | undefined,
): { readonly chosen: ReadonlyArray<ResultRow>; readonly missing: number } => {
  if (address === undefined) return { chosen: candidates.slice(0, MAX_COMPARED), missing: 0 };
  const ids = new Set(address.split(SEPARATOR).filter((id) => id !== ""));
  const found = candidates.filter(({ candidateId }) => ids.has(candidateId));
  return { chosen: found.slice(0, MAX_COMPARED), missing: ids.size - found.length };
};

export const hasUncheckedFigure = (affidavit: Affidavit): boolean =>
  affidavit.status === "available" &&
  !affidavit.reviewed &&
  (affidavit.assets !== null ||
    affidavit.liabilities !== null ||
    affidavit.education !== null ||
    affidavit.criminalCases.status !== "not_read");

const SEXES = {
  m: "male",
  male: "male",
  f: "female",
  female: "female",
  third: "third",
  o: "other",
} as const;

const isKnownSex = (printed: string): printed is keyof typeof SEXES =>
  Object.hasOwn(SEXES, printed);

const sexText = (sex: string, locale: Locale): string => {
  const printed = sex.toLowerCase();
  return isKnownSex(printed) ? labels[locale].sexes[SEXES[printed]] : sex;
};

export const ageAndSex = (
  { age, sex }: Pick<Candidacy, "age" | "sex">,
  locale: Locale,
): string | null =>
  sex === null
    ? age === null
      ? null
      : formatNumber(age, locale)
    : `${age === null ? "" : `${formatNumber(age, locale)} · `}${sexText(sex, locale)}`;
