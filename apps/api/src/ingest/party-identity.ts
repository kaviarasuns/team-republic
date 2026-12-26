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
  ["JNP (JP)", "JNP(JP)"],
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
  { abbreviation: "TMM", name: "tharasu makkal mandram", later: "THMM" },
  { abbreviation: "TNC", name: "tamil nadu congress (k)", later: "TNC(K)" },
];

export const REUSED_ABBREVIATIONS: ReadonlyArray<{
  readonly abbreviation: string;
  readonly name: string;
  readonly key: string;
}> = [
  { abbreviation: "IJP", name: "indian justice party", key: "abbr:IJP/indian-justice-party" },
  {
    abbreviation: "KDC",
    name: "kamaraj desiya congress",
    key: "abbr:KDC/kamaraj-desiya-congress",
  },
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
  {
    abbreviation: "TMK",
    name: "thayaga marumalrchi kazhagam",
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
    [
      "communist party of india (marxist-lenninist)(liberati",
      "communist party of india (marxist-leninist) (liberation)",
    ],
    ["all india jutice party", "all india justice party"],
    ["bharatiya jana sang", "bharatiya jana sangh"],
    ["cummunist party of india", "communist party of india"],
    ["cummunist party of india (marxist)", "communist party of india (marxist)"],
    ["dravida mummetra kazhagam", "dravida munnetra kazhagam"],
    ["dravida munnetra kazhagamq", "dravida munnetra kazhagam"],
    ["forward block", "all india forward bloc"],
    ["indian conress (j)", "indian congress (j)"],
    ["indian national congress (org)", "indian national congress (organisation)"],
    ["indian natioanl congress (i)", "indian national congress (i)"],
    ["indian peoples fornt", "indian peoples front"],
    ["janata pary (jp)", "janata party (jp)"],
    ["mahabharat peples party", "mahabharat people's party"],
    ["mahabharath people's party", "mahabharat people's party"],
    ["sanghata socialist party", "samyukta socialist party"],
    ["tharasu makkal mandaram", "tharasu makkal mandram"],
    ["thayaga marumalrchi kazhagam", "thayaka marumalarchi kazhagam"],
  ].map(([variant = "", usual = ""]) => [comparable(variant), comparable(usual)]),
);

export const isMisspelt = (name: string | null): boolean =>
  name !== null && SPELLING_VARIANTS.has(comparable(name));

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

export const otherAbbreviations = (key: string): ReadonlyArray<string> =>
  [
    ...[...RENAMED_ABBREVIATIONS].map(([abbreviation, later]) => ({ abbreviation, later })),
    ...RENAMED_WITH_NAME,
  ]
    .filter(({ later }) => key === `abbr:${later}`)
    .map(({ abbreviation }) => abbreviation);

export const nameKey = (fullName: string): string => `name:${normalisePartyName(fullName)}`;

export const checkSameParty = (key: string, storedName: string | null, readName: string | null) => {
  if (storedName === null || readName === null) return;
  if (usualSpelling(storedName) === usualSpelling(readName)) return;
  ingestFail(
    `party ${key} is stored as ${JSON.stringify(storedName)} but this file names it ${JSON.stringify(readName)}. If ECI reused the abbreviation, add it to REUSED_ABBREVIATIONS; if it is the same party spelt differently, add it to SPELLING_VARIANTS (apps/api/src/ingest/party-identity.ts)`,
  );
};
