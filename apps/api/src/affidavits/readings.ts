import { Schema } from "effect";
import type { DeskEntry } from "./desk-store.ts";

const MAX_RUPEES = 1e12;
const SAME_TEXT = 0.8;
const SAME_REFERENCE = 0.6;
const MAX_REFERENCE_CHARS = 140;
const MAX_SECTIONS_CHARS = 400;
const LOWERCASE_IN_SECTIONS =
  /^(?:act|and|by|for|in|of|on|or|read|rule|sec|section|sections|the|to|under|with|[ivx]+|[a-z])$/;

const Count = Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 500 }));
const Page = Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 2000 }));
const Rupees = Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: MAX_RUPEES }));

export const Reading = Schema.Struct({
  affidavitId: Schema.String.check(Schema.isPattern(/^\d+$/)),
  assets: Schema.NullOr(
    Schema.Struct({
      movable: Schema.Array(Rupees),
      immovable: Schema.Array(Rupees),
      page: Page,
    }),
  ),
  liabilities: Schema.NullOr(Schema.Struct({ loans: Schema.Array(Rupees), page: Page })),
  education: Schema.NullOr(Schema.Struct({ text: Schema.String, page: Page })),
  caseCounts: Schema.NullOr(Schema.Struct({ pending: Count, convicted: Count, page: Page })),
  cases: Schema.Array(
    Schema.Struct({
      status: Schema.Literals(["pending", "convicted"]),
      page: Page,
      reference: Schema.String,
      sections: Schema.String,
    }),
  ),
});
export type Reading = typeof Reading.Type;

type Field = "assets" | "liabilities" | "education" | "criminalCases";

const sum = (amounts: ReadonlyArray<number>) => amounts.reduce((total, n) => total + n, 0);

const tidy = (text: string) => text.normalize("NFC").replace(/\s+/g, " ").trim();

const digitGroups = (text: string) => (text.match(/\d+/g) ?? []).map(Number).join(" ");

const STATION_CODE = /(?<![\p{L}\p{M}\d])\p{L}[\p{L}\p{M}]{0,2}-?\d{1,2}(?![\d/])[,\s]*/gu;
const SECTION = /\d+(?:(?:[-/]?[A-Z]+| [A-Z])(?![A-Z/]))?(?:\s*\([0-9A-Z]{1,4}\))*/g;

const withoutActYears = (text: string) =>
  text
    .normalize("NFKC")
    .toUpperCase()
    .replace(/\bACT,?\s*(?:18|19|20)\d\d\b/g, "ACT");

const lawCodes = (upper: string) =>
  ["IPC", "BNS", "CRPC", "BNSS"].filter((code) =>
    new RegExp(`\\b${code}\\b`).test(upper.replace(/\./g, "")),
  );

const caseNumbers = (text: string) => {
  const upper = withoutActYears(text);
  const numbers = [...upper.matchAll(/(\d+)(?:[-()/]*([A-Z]{1,2})(?![A-Z/]))?/g)].map(
    ([, number, letter]) => `${Number(number)}${letter ?? ""}`,
  );
  return [...lawCodes(upper), ...numbers].join(" ");
};

const distinctSections = (text: string) => {
  const upper = withoutActYears(text);
  const sections = (upper.match(SECTION) ?? []).map((section) =>
    (section.match(/\d+|[A-Z]+/g) ?? []).join("."),
  );
  return [...lawCodes(upper), ...new Set(sections)].join(" ");
};

const sameSections = (a: string, b: string) =>
  caseNumbers(a) === caseNumbers(b) || distinctSections(a) === distinctSections(b);

const sameReferenceNumbers = (a: string, b: string): boolean => {
  const bare = (text: string) => caseNumbers(text.replace(STATION_CODE, ""));
  const oneHasNoCode = caseNumbers(a) === bare(a) || caseNumbers(b) === bare(b);
  return caseNumbers(a) === caseNumbers(b) || (oneHasNoCode && bare(a) === bare(b));
};

const isBareCase = ({ reference, sections }: Reading["cases"][number]): boolean =>
  /\d/.test(reference + sections) &&
  reference.length <= MAX_REFERENCE_CHARS &&
  sections.length <= MAX_SECTIONS_CHARS &&
  !/[^\p{Script=Latin}\p{Script=Common}]/u.test(sections) &&
  (sections.match(/[A-Za-z]+/g) ?? []).every(
    (word) => word !== word.toLowerCase() || LOWERCASE_IN_SECTIONS.test(word),
  );

export const textSimilarity = (left: string, right: string): number => {
  const letters = (text: string) => [
    ...tidy(text)
      .toLowerCase()
      .replace(/[^\p{L}\p{M}\d]/gu, ""),
  ];
  const pairs = (text: string) => {
    const chars = letters(text);
    const counts = new Map<string, number>();
    for (let i = 0; i < chars.length - 1; i += 1) {
      const pair = `${chars[i]}${chars[i + 1]}`;
      counts.set(pair, (counts.get(pair) ?? 0) + 1);
    }
    return counts;
  };
  const [a, b] = [pairs(left), pairs(right)];
  const size = (counts: Map<string, number>) => sum([...counts.values()]);
  if (size(a) + size(b) === 0) return letters(left).join("") === letters(right).join("") ? 1 : 0;
  let shared = 0;
  for (const [pair, count] of a) shared += Math.min(count, b.get(pair) ?? 0);
  return (2 * shared) / (size(a) + size(b));
};

const assetsOf = ({ assets }: Reading): DeskEntry["assets"] => {
  if (assets === null || assets.movable.length === 0 || assets.immovable.length === 0) return null;
  const rupees = sum(assets.movable) + sum(assets.immovable);
  return rupees > MAX_RUPEES ? null : { rupees, page: assets.page };
};

const liabilitiesOf = ({ liabilities }: Reading): DeskEntry["liabilities"] => {
  if (liabilities === null || liabilities.loans.length === 0) return null;
  const rupees = sum(liabilities.loans);
  return rupees > MAX_RUPEES ? null : { rupees, page: liabilities.page };
};

const educationOf = ({ education }: Reading): DeskEntry["education"] =>
  education === null || tidy(education.text) === ""
    ? null
    : { text: tidy(education.text), page: education.page };

const UNREAD: DeskEntry["criminalCases"] = { status: "unread" };

const casesOf = ({ caseCounts, cases }: Reading): DeskEntry["criminalCases"] => {
  if (caseCounts === null || caseCounts.convicted > 0) return UNREAD;
  const listed = (status: "pending" | "convicted") =>
    cases.filter((item) => item.status === status).length;
  if (listed("pending") !== caseCounts.pending || listed("convicted") !== caseCounts.convicted) {
    return UNREAD;
  }
  if (!cases.every(isBareCase)) return UNREAD;
  const [first, ...rest] = cases.map((item) => ({
    status: item.status,
    page: item.page,
    description: [item.reference, item.sections].map(tidy).filter(Boolean).join("; "),
  }));
  if (first === undefined) return { status: "none_declared", page: caseCounts.page };
  return { status: "declared", cases: [first, ...rest] };
};

const sameFigure = (a: DeskEntry["assets"], b: DeskEntry["assets"]) =>
  a !== null && b !== null && a.rupees === b.rupees;

const sameText = (a: string, b: string) =>
  digitGroups(a) === digitGroups(b) && textSimilarity(a, b) >= SAME_TEXT;

const isTamil = (text: string) => /\p{Script=Tamil}/u.test(text);

const samePlace = (a: string, b: string) =>
  isTamil(a) !== isTamil(b) || textSimilarity(a, b) >= SAME_REFERENCE;

const sameCases = (a: Reading, b: Reading): boolean => {
  const [left, right] = [casesOf(a).status, casesOf(b).status];
  if (left === "unread" || left !== right || a.cases.length !== b.cases.length) return false;
  return a.cases.every((item, i) => {
    const other = b.cases[i];
    return (
      other !== undefined &&
      item.status === other.status &&
      sameReferenceNumbers(item.reference, other.reference) &&
      sameSections(item.sections, other.sections) &&
      samePlace(item.reference, other.reference)
    );
  });
};

const shorter = (a: string, b: string) => (tidy(b).length < tidy(a).length ? b : a);

const shorterCases = (a: Reading, b: Reading): Reading => ({
  ...a,
  cases: a.cases.map((item, i) => {
    const other = b.cases[i] ?? item;
    return {
      ...item,
      reference: shorter(item.reference, other.reference),
      sections: shorter(item.sections, other.sections),
    };
  }),
});

const agreed = <A>(
  values: ReadonlyArray<A>,
  same: (a: A, b: A) => boolean,
  keep: (a: A, b: A) => A = (a) => a,
): A | null => {
  for (let i = 0; i < values.length; i += 1) {
    for (let j = i + 1; j < values.length; j += 1) {
      if (same(values[i]!, values[j]!)) return keep(values[i]!, values[j]!);
    }
  }
  return null;
};

export const agreeReadings = (
  readings: ReadonlyArray<Reading>,
): { readonly entry: DeskEntry; readonly open: ReadonlyArray<Field> } => {
  const casesFrom = agreed(readings, sameCases, shorterCases);
  const assets = agreed(readings.map(assetsOf), sameFigure);
  const liabilities = agreed(readings.map(liabilitiesOf), sameFigure);
  const summaryLeftNil = assets?.rupees === 0;
  const entry: DeskEntry = {
    assets: summaryLeftNil ? null : assets,
    liabilities: summaryLeftNil && liabilities?.rupees === 0 ? null : liabilities,
    education: agreed(
      readings.map(educationOf),
      (a, b) => a !== null && b !== null && sameText(a.text, b.text),
    ),
    criminalCases: casesFrom === null ? UNREAD : casesOf(casesFrom),
  };
  const open: Field[] = [];
  if (entry.assets === null) open.push("assets");
  if (entry.liabilities === null) open.push("liabilities");
  if (entry.education === null) open.push("education");
  if (entry.criminalCases.status === "unread") open.push("criminalCases");
  return { entry, open };
};
