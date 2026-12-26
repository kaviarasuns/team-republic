import {
  isTamil,
  isTamilInitial,
  tamilInitialLetters,
  tamilKeyPattern,
} from "@team-republic/contracts";
import { and, eq, or, type SQLWrapper, sql } from "drizzle-orm";
import { nameKey, nameKeyWords } from "../db/name-key.ts";
import * as t from "../db/schema.ts";

const MAX_WORDS = 8;

const JOINERS = /[\u200b-\u200d]/gu;

export const searchWords = (query: string): ReadonlyArray<string> =>
  [
    ...new Set(
      query
        .replace(JOINERS, "")
        .normalize("NFC")
        .toLowerCase()
        .match(/[\p{L}\p{M}\p{N}]+/gu) ?? [],
    ),
  ].slice(0, MAX_WORDS);

export const isInitial = (word: string): boolean =>
  Array.from(word).length === 1 || isTamilInitial(word);

const WORD_END = "\\M";

const hasWord = (text: SQLWrapper, word: string) =>
  sql`coalesce(${text} ~* ${`\\m${word}${WORD_END}`}, false)`;

const startsAWord = (text: SQLWrapper, word: string) =>
  isInitial(word) ? hasWord(text, word) : sql`coalesce(${text} ~* ${`\\m${word}`}, false)`;

const hasTamilInitial = (text: SQLWrapper, word: string) => {
  const letters = tamilInitialLetters(word);
  return letters === null
    ? undefined
    : sql`coalesce(${text} ~* ${`\\m[${letters}][aeiou]?${WORD_END}`}, false)`;
};

const soundsLikeAWord = (text: SQLWrapper, word: string, end: string) => {
  const pattern = isInitial(word) ? null : tamilKeyPattern(word);
  return or(
    hasTamilInitial(text, word),
    pattern === null
      ? undefined
      : sql`coalesce(${nameKeyWords(text)} ~ ${`\\m${pattern}${end}`}, false)`,
  );
};

interface Columns {
  readonly english: ReadonlyArray<SQLWrapper>;
  readonly tamil: ReadonlyArray<SQLWrapper>;
}

const names: Columns = { english: [t.candidate.nameEn], tamil: [t.candidate.nameTa] };
const places: Columns = {
  english: [t.constituency.nameEn],
  tamil: [t.constituency.nameTa, t.acDistrict.acNameTa, t.lokSabhaSeatName.nameTa],
};

const anyHasWord = ({ english, tamil }: Columns, word: string) =>
  isTamil(word)
    ? or(
        ...tamil.map((text) => hasWord(text, word)),
        ...english.map((text) => soundsLikeAWord(text, word, WORD_END)),
      )
    : or(...[...english, ...tamil].map((text) => hasWord(text, word)));

const anyStartsAWord = ({ english, tamil }: Columns, word: string) =>
  isTamil(word)
    ? or(
        ...tamil.map((text) => startsAWord(text, word)),
        ...english.map((text) => soundsLikeAWord(text, word, "")),
      )
    : or(...[...english, ...tamil].map((text) => startsAWord(text, word)));

const inName = (word: string) => {
  if (isInitial(word)) return anyStartsAWord(names, word);
  if (isTamil(word)) {
    const pattern = tamilKeyPattern(word);
    return or(
      pattern === null ? undefined : sql`${t.candidate.nameKey} ~ ${pattern}`,
      ...names.tamil.map((name) => startsAWord(name, word)),
      ...names.english.map((name) => hasTamilInitial(name, word)),
    );
  }
  const key = nameKey(sql`${word}::text`);
  return or(
    sql`(length(${key}) > 1 and strpos(${t.candidate.nameKey}, ${key}) > 0)`,
    anyStartsAWord(names, word),
  );
};

export const candidateMatches = (words: ReadonlyArray<string>) =>
  and(
    eq(t.candidacy.status, "result"),
    or(...words.filter((word) => !isInitial(word)).map(inName)),
    ...words.map((word) => or(inName(word), anyStartsAWord(places, word))),
  );

const everyWord = (
  words: ReadonlyArray<string>,
  matches: (columns: Columns, word: string) => SQLWrapper | undefined,
) => sql`${and(...words.map((word) => or(matches(names, word), matches(places, word))))} desc`;

export const closestSpellingFirst = (words: ReadonlyArray<string>) => [
  everyWord(words, anyHasWord),
  everyWord(words, anyStartsAWord),
];
