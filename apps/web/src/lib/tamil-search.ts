import {
  isTamil,
  nameKeyWords,
  tamilInitialLetters,
  tamilKeyPattern,
} from "@team-republic/contracts";

const SHORT_NAMES: Readonly<Record<string, ReadonlyArray<string>>> = {
  ADMK: ["அதிமுக", "அஇஅதிமுக"],
  AMMK: ["அமமுக"],
  AMMKMNKZ: ["அமமுக"],
  BJP: ["பாஜக", "பிஜேபி"],
  BSP: ["பிஎஸ்பி"],
  CPI: ["சிபிஐ"],
  "CPI(M)": ["சிபிஎம்"],
  DMDK: ["தேமுதிக"],
  DMK: ["திமுக"],
  IJK: ["ஐஜேகே"],
  INC: ["காங்கிரஸ்"],
  KMDK: ["கொமதேக"],
  MAMAK: ["மமக"],
  MDMK: ["மதிமுக"],
  MNM: ["மநீம"],
  NTK: ["நாதக"],
  PMK: ["பாமக"],
  SDPI: ["எஸ்டிபிஐ"],
  TAVK: ["தவாக"],
  "TMC(M)": ["தமாகா"],
  TVK: ["தவெக"],
  VCK: ["விசிக"],
};

const LOAN_WORDS: ReadonlyArray<readonly [RegExp, string]> = [
  [/\bcongress\b/i, "காங்கிரஸ்"],
  [/\bcommunist\b/i, "கம்யூனிஸ்ட்"],
  [/\bmarxist\b/i, "மார்க்சிஸ்ட்"],
  [/\bleague\b/i, "லீக்"],
  [/\bbahujan\b/i, "பகுஜன்"],
];

export interface PartyNames {
  readonly abbreviation: string | null;
  readonly name: string | null;
}

export const shortNamesInTamil = (abbreviation: string | null): ReadonlyArray<string> =>
  abbreviation === null ? [] : (SHORT_NAMES[abbreviation] ?? []);

const partyWords = ({ abbreviation, name }: PartyNames): ReadonlyArray<string> => [
  ...shortNamesInTamil(abbreviation),
  ...LOAN_WORDS.flatMap(([english, tamil]) => (english.test(name ?? "") ? [tamil] : [])),
];

export interface Searched {
  readonly english: ReadonlyArray<string | null>;
  readonly tamil?: ReadonlyArray<string | null>;
  readonly party?: PartyNames | null;
}

const startsAWord = (text: string, word: string): boolean =>
  text.split(/[^\p{L}\p{M}\p{N}]+/u).some((part) => part.startsWith(word));

const soundsLike = (word: string): ((key: string) => boolean) => {
  const initials = tamilInitialLetters(word);
  if (initials !== null) {
    const initial = new RegExp(`(?:^| )[${initials}][aeiou]?(?: |$)`);
    return (key) => initial.test(key);
  }
  const pattern = tamilKeyPattern(word);
  if (pattern === null) return () => false;
  const start = new RegExp(`(?:^| )${pattern}`);
  return (key) => start.test(key);
};

export const matchesTamil = (query: string, { english, tamil = [], party = null }: Searched) => {
  const texts = [...tamil, ...(party === null ? [] : partyWords(party))].filter(
    (text) => text !== null,
  );
  const key = [...english, party?.name ?? null]
    .filter((text) => text !== null)
    .map(nameKeyWords)
    .join(" ");
  const matches = (word: string): boolean =>
    texts.some((text) => startsAWord(text, word)) ||
    (isTamil(word) ? soundsLike(word)(key) : key.includes(nameKeyWords(word)));
  return query
    .split(/\s+/)
    .filter(Boolean)
    .every((typed) => {
      const pieces = typed.split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);
      return matches(pieces.join("")) || pieces.every(matches);
    });
};
