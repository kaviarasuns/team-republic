import { ingestFail } from "./errors.ts";

export const normalisePartyName = (name: string): string =>
  name
    .replace(/[‘’]/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

export const RENAMED_ABBREVIATIONS: ReadonlyMap<string, string> = new Map([
  ["AIADMK", "ADMK"],
  ["CPM", "CPI(M)"],
  ["AIPMK", "AINPMK"],
  ["APEP", "APNP"],
  ["VTK", "VATAK"],
]);

const RENAMED_WITH_NAME: ReadonlyArray<{
  readonly abbreviation: string;
  readonly name: string;
  readonly later: string;
}> = [
  { abbreviation: "ADK", name: "all india anna dravida munnetra kazhagam", later: "ADMK" },
  { abbreviation: "FBL", name: "all india forward bloc", later: "AIFB" },
  { abbreviation: "HMS", name: "akhil bharat hindu mahasabha", later: "ABHM" },
  { abbreviation: "LJNSP", name: "lok jan shakti party", later: "LJP" },
  { abbreviation: "TNC", name: "tamil nadu congress (k)", later: "TNC(K)" },
];

export const REUSED_ABBREVIATIONS: ReadonlyArray<{
  readonly abbreviation: string;
  readonly name: string;
  readonly key: string;
}> = [
  { abbreviation: "IJP", name: "indian justice party", key: "abbr:IJP/indian-justice-party" },
  { abbreviation: "MMKA", name: "makkal manadu katchi", key: "abbr:MMKA/makkal-manadu-katchi" },
  {
    abbreviation: "MUL",
    name: "indian union muslim league",
    key: "abbr:MUL/indian-union-muslim-league",
  },
  {
    abbreviation: "MUL",
    name: "muslim league kerala state committee",
    key: "abbr:MUL/muslim-league-kerala-state-committee",
  },
  { abbreviation: "SAP", name: "social action party", key: "abbr:SAP/social-action-party" },
  {
    abbreviation: "SHS",
    name: "akhil bhartiya shivsena - rashtrawadi",
    key: "abbr:SHS/akhil-bhartiya-shivsena-rashtrawadi",
  },
  {
    abbreviation: "TMK",
    name: "thayaka marumalarchi kazhagam",
    key: "abbr:TMK/thayaka-marumalarchi-kazhagam",
  },
];

const comparable = (name: string): string =>
  normalisePartyName(name)
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]/g, "");

const SPELLING_VARIANTS: ReadonlyMap<string, string> = new Map(
  [
    [
      "akhila india jananayaka makkal katchi (dr. issac)",
      "akhila india jananayaka makkal katchi (dr. isaac)",
    ],
    ["desa makkal munnetrak kazhgam", "desa makkal munnetrak kazhagam"],
    ["bharatiya jan sangh", "bharatiya jana sangh"],
    ["bharatiya janta party", "bharatiya janata party"],
    ["bhartiya janata party", "bharatiya janata party"],
    ["bhartiya janta party", "bharatiya janata party"],
    ["dravida munitra kazhagam", "dravida munnetra kazhagam"],
    ["farward block", "all india forward bloc"],
    ["all india forward block", "all india forward bloc"],
    ["gandhi kamraj national congress", "gandhi kamaraj national congress"],
    ["gramma munnetra kazhagam", "grama munnetra kazhagam"],
    ["janta party", "janata party"],
    ["viduthalai chiruthaigal katch", "viduthalai chiruthaigal katchi"],
    ["republic party of india", "republican party of india"],
    ["anaithinthiya thamizhaga munnetra kazhag", "anaithinthiya thamizhaga munnetra kazhagam"],
    [
      "communist party of india (marxist-lenninist) (liberation)",
      "communist party of india (marxist-leninist) (liberation)",
    ],
  ].map(([variant = "", usual = ""]) => [comparable(variant), comparable(usual)]),
);

const usualSpelling = (name: string): string => {
  const printed = comparable(name);
  return SPELLING_VARIANTS.get(printed) ?? printed;
};

export const storedAbbreviation = (printed: string, fullName: string | null): string => {
  const upper = printed.toUpperCase();
  const renamed =
    fullName === null
      ? undefined
      : RENAMED_WITH_NAME.find(
          (entry) =>
            entry.abbreviation === upper && comparable(entry.name) === usualSpelling(fullName),
        );
  return renamed?.later ?? RENAMED_ABBREVIATIONS.get(upper) ?? printed;
};

export const abbreviationKey = (printed: string, fullName: string | null): string => {
  const upper = printed.toUpperCase();
  if (fullName === null) return `abbr:${upper}/name-not-printed`;
  const name = normalisePartyName(fullName);
  const reused = REUSED_ABBREVIATIONS.find(
    (entry) => entry.abbreviation === upper && entry.name === name,
  );
  if (reused !== undefined) return reused.key;
  return `abbr:${storedAbbreviation(printed, fullName).toUpperCase()}`;
};

export const nameKey = (fullName: string): string => `name:${normalisePartyName(fullName)}`;

export const checkSameParty = (key: string, storedName: string | null, readName: string | null) => {
  if (storedName === null || readName === null) return;
  if (usualSpelling(storedName) === usualSpelling(readName)) return;
  ingestFail(
    `party ${key} is stored as ${JSON.stringify(storedName)} but this file names it ${JSON.stringify(readName)}. If ECI reused the abbreviation, add it to REUSED_ABBREVIATIONS; if it is the same party spelt differently, add it to SPELLING_VARIANTS (apps/api/src/ingest/party-identity.ts)`,
  );
};
