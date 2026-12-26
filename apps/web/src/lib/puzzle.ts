import { labels, type Locale, localizedName } from "@team-republic/client";
import type { ConstituencySummary } from "@team-republic/contracts";
import type { SeatCollection, SeatFeature } from "./boundaries.ts";
import { SEAT_COUNT, seatOfDay } from "./daily-puzzle.ts";
import {
  type Direction,
  directionTo,
  distanceKm,
  type Point,
  seatCentre,
} from "./puzzle-geometry.ts";

export const MAX_GUESSES = 6;
export const HINT_AFTER = 3;
export const SQUARES = 5;

export interface PuzzleSeat {
  readonly constituency: ConstituencySummary;
  readonly feature: SeatFeature;
  readonly centre: Point;
}

export interface PuzzleBook {
  readonly seats: ReadonlyMap<number, PuzzleSeat>;
  readonly longestKm: number;
}

export const puzzleBook = (
  constituencies: ReadonlyArray<ConstituencySummary>,
  { features }: SeatCollection,
): PuzzleBook => {
  const shapes = new Map(features.map((feature) => [feature.properties.seat, feature]));
  const seats = constituencies.flatMap((constituency) => {
    const feature = shapes.get(constituency.number);
    return feature === undefined ? [] : [{ constituency, feature, centre: seatCentre(feature) }];
  });
  let longestKm = 0;
  for (const a of seats) {
    for (const b of seats) longestKm = Math.max(longestKm, distanceKm(a.centre, b.centre));
  }
  return { seats: new Map(seats.map((seat) => [seat.constituency.number, seat])), longestKm };
};

export type Clue =
  | { readonly found: true; readonly percent: 100 }
  | {
      readonly found: false;
      readonly km: number;
      readonly direction: Direction;
      readonly percent: number;
    };

export const clueFor = (guess: PuzzleSeat, answer: PuzzleSeat, longestKm: number): Clue => {
  if (guess.constituency.number === answer.constituency.number)
    return { found: true, percent: 100 };
  const km = distanceKm(guess.centre, answer.centre);
  return {
    found: false,
    km: Math.max(1, Math.round(km)),
    direction: directionTo(guess.centre, answer.centre),
    percent: Math.min(99, Math.floor(100 * (1 - km / longestKm))),
  };
};

export const filledSquares = (percent: number): number => Math.floor((percent * SQUARES) / 100);

export const isOver = (guesses: ReadonlyArray<number>, answer: number): boolean =>
  guesses.includes(answer) || guesses.length >= MAX_GUESSES;

export type Games = Readonly<Record<string, ReadonlyArray<number>>>;

const isGuessList = (value: unknown): value is ReadonlyArray<number> =>
  Array.isArray(value) &&
  value.length > 0 &&
  value.length <= MAX_GUESSES &&
  value.every((seat) => Number.isInteger(seat) && seat >= 1 && seat <= SEAT_COUNT);

export const parseGames = (stored: string | null): Games => {
  if (stored === null) return {};
  try {
    const value: unknown = JSON.parse(stored);
    if (typeof value !== "object" || value === null) return {};
    return Object.fromEntries(
      Object.entries(value).filter(
        (entry): entry is [string, ReadonlyArray<number>] =>
          /^[1-9]\d*$/.test(entry[0]) && isGuessList(entry[1]),
      ),
    );
  } catch {
    return {};
  }
};

export interface PlayRecord {
  readonly played: number;
  readonly found: number;
  readonly daysInARow: number;
  readonly longestRun: number;
  readonly foundIn: ReadonlyArray<number>;
}

export const recordOf = (games: Games, today: number): PlayRecord => {
  const finished = Object.entries(games)
    .map(([day, guesses]) => ({ day: Number(day), guesses, answer: seatOfDay(Number(day)) }))
    .filter(({ guesses, answer }) => isOver(guesses, answer))
    .sort((a, b) => a.day - b.day);
  let run = 0;
  let longestRun = 0;
  let previous: number | null = null;
  for (const { day } of finished) {
    run = previous !== null && day === previous + 1 ? run + 1 : 1;
    longestRun = Math.max(longestRun, run);
    previous = day;
  }
  const foundIn = Array.from(
    { length: MAX_GUESSES },
    (_, index) =>
      finished.filter(({ guesses, answer }) => guesses.indexOf(answer) === index).length,
  );
  return {
    played: finished.length,
    found: foundIn.reduce((sum, count) => sum + count, 0),
    daysInARow: previous !== null && previous >= today - 1 ? run : 0,
    longestRun,
    foundIn,
  };
};

const ARROWS: { readonly [key in Direction]: string } = {
  n: "⬆️",
  ne: "↗️",
  e: "➡️",
  se: "↘️",
  s: "⬇️",
  sw: "↙️",
  w: "⬅️",
  nw: "↖️",
};

export const shareText = (day: number, clues: ReadonlyArray<Clue>, locale: Locale): string => {
  const L = labels[locale];
  const found = clues.some((clue) => clue.found);
  const lines = clues.map((clue) => {
    const filled = filledSquares(clue.percent);
    return `${"🟦".repeat(filled)}${"⬜".repeat(SQUARES - filled)} ${clue.found ? "✅" : ARROWS[clue.direction]}`;
  });
  return [
    `${L.appName} · ${L.play.name} #${day} · ${found ? clues.length : "X"}/${MAX_GUESSES}`,
    ...lines,
  ].join("\n");
};

const plainText = (text: string): string =>
  text
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, "");

const SOUNDS_ALIKE: ReadonlyArray<readonly [RegExp, string]> = [
  [/([tdbkgs])h/g, "$1"],
  [/zh/g, "l"],
  [/ee/g, "i"],
  [/oo/g, "u"],
  [/(.)\1/gu, "$1"],
];

const spokenText = (text: string): string =>
  SOUNDS_ALIKE.reduce(
    (result, [pattern, replacement]) => result.replace(pattern, replacement),
    plainText(text),
  );

export const searchSeats = <T extends Pick<ConstituencySummary, "name" | "district">>(
  seats: ReadonlyArray<T>,
  query: string,
): ReadonlyArray<T> => {
  if (plainText(query) === "") return seats;
  const place = (texts: ReadonlyArray<string | null | undefined>): number => {
    const places = texts.flatMap((text) =>
      typeof text === "string"
        ? [plainText(text).indexOf(plainText(query)), spokenText(text).indexOf(spokenText(query))]
        : [],
    );
    if (places.includes(0)) return 0;
    return places.some((index) => index > 0) ? 1 : 2;
  };
  return seats
    .map((seat) => {
      const byName = place([seat.name.en, seat.name.ta]);
      const inDistrict = place([seat.district?.en, seat.district?.ta]) < 2;
      return { seat, rank: byName < 2 ? byName : inDistrict ? 2 : 3 };
    })
    .filter(({ rank }) => rank < 3)
    .sort((a, b) => a.rank - b.rank)
    .map(({ seat }) => seat);
};

export const seatsByName = (
  book: PuzzleBook,
  locale: Locale,
): ReadonlyArray<ConstituencySummary> => {
  const { compare } = new Intl.Collator(locale === "ta" ? "ta-IN" : "en-IN");
  const name = (seat: ConstituencySummary) => localizedName(seat.name, locale) ?? "";
  return [...book.seats.values()]
    .map(({ constituency }) => constituency)
    .sort((a, b) => compare(name(a), name(b)));
};
