import { and, eq, or, type SQLWrapper, sql } from "drizzle-orm";
import { nameKey } from "../db/name-key.ts";
import * as t from "../db/schema.ts";

const MAX_WORDS = 8;

export const searchWords = (query: string): ReadonlyArray<string> =>
  [...new Set(query.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [])].slice(0, MAX_WORDS);

export const isInitial = (word: string): boolean => Array.from(word).length === 1;

const hasWord = (text: SQLWrapper, word: string) =>
  sql`coalesce(${text} ~* ${`\\m${word}\\M`}, false)`;

const startsAWord = (text: SQLWrapper, word: string) =>
  isInitial(word) ? hasWord(text, word) : sql`coalesce(${text} ~* ${`\\m${word}`}, false)`;

const names = [t.candidate.nameEn, t.candidate.nameTa];
const places = [
  t.constituency.nameEn,
  t.constituency.nameTa,
  t.acDistrict.acNameTa,
  t.lokSabhaSeatName.nameTa,
];

const inName = (word: string) => {
  const spelled = names.map((name) => startsAWord(name, word));
  if (isInitial(word)) return or(...spelled);
  const key = nameKey(sql`${word}::text`);
  return or(sql`(length(${key}) > 1 and strpos(${t.candidate.nameKey}, ${key}) > 0)`, ...spelled);
};

const inPlace = (word: string) => or(...places.map((place) => startsAWord(place, word)));

export const candidateMatches = (words: ReadonlyArray<string>) =>
  and(
    eq(t.candidacy.status, "result"),
    or(...words.filter((word) => !isInitial(word)).map(inName)),
    ...words.map((word) => or(inName(word), inPlace(word))),
  );

const everyWord = (
  words: ReadonlyArray<string>,
  matches: (text: SQLWrapper, word: string) => SQLWrapper,
) =>
  sql`${and(...words.map((word) => or(...[...names, ...places].map((text) => sql`${matches(text, word)}`))))} desc`;

export const closestSpellingFirst = (words: ReadonlyArray<string>) => [
  everyWord(words, hasWord),
  everyWord(words, startsAWord),
];
