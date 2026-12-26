import { readFileSync } from "node:fs";
import type { ConstituencyId, ConstituencySummary } from "@team-republic/contracts";
import { describe, expect, it } from "vitest";
import type { SeatCollection, SeatFeature } from "../src/lib/boundaries.ts";
import {
  msToNextPuzzle,
  puzzleDate,
  puzzleDay,
  SEAT_COUNT,
  seatOfDay,
} from "../src/lib/daily-puzzle.ts";
import {
  clueFor,
  filledSquares,
  type Games,
  parseGames,
  puzzleBook,
  type PuzzleSeat,
  recordOf,
  searchSeats,
  shareText,
} from "../src/lib/puzzle.ts";
import {
  directionTo,
  distanceKm,
  fitFrame,
  seatCentre,
  spreadApart,
} from "../src/lib/puzzle-geometry.ts";

const days = (from: number, count: number) => Array.from({ length: count }, (_, i) => from + i);

describe("the seat of the day", () => {
  it("changes at midnight in India, whatever the device's time zone", () => {
    expect(puzzleDay(Date.parse("2026-12-26T00:00:00+05:30"))).toBe(1);
    expect(puzzleDay(Date.parse("2026-12-26T18:29:59.999Z"))).toBe(1);
    expect(puzzleDay(Date.parse("2026-12-26T18:30:00Z"))).toBe(2);
    expect(puzzleDay(Date.parse("2026-12-26T13:30:00-05:00"))).toBe(2);
  });

  it("goes on counting over the new year and a leap day", () => {
    expect(puzzleDay(Date.parse("2026-12-31T23:59:59+05:30"))).toBe(6);
    expect(puzzleDay(Date.parse("2027-01-01T00:00:00+05:30"))).toBe(7);
    expect(puzzleDate(7).slice(0, 10)).toBe("2027-01-01");
    expect(
      puzzleDay(Date.parse("2028-03-01T12:00:00+05:30")) -
        puzzleDay(Date.parse("2028-02-28T12:00:00+05:30")),
    ).toBe(2);
  });

  it("counts down to midnight in India", () => {
    expect(msToNextPuzzle(Date.parse("2026-12-31T23:58:30+05:30"))).toBe(90_000);
    expect(msToNextPuzzle(Date.parse("2027-01-01T00:00:00+05:30"))).toBe(86_400_000);
  });

  it("shows every seat once in any 234 days in a row", () => {
    const every = days(1, SEAT_COUNT);
    for (const start of [1, 2, 100, 234, 1000]) {
      const seats = days(start, SEAT_COUNT).map(seatOfDay);
      expect(seats.toSorted((a, b) => a - b)).toEqual(every);
    }
  });

  it("never changes its order", () => {
    expect(days(1, 10).map(seatOfDay)).toEqual([94, 119, 64, 208, 76, 78, 63, 22, 84, 135]);
    expect(
      days(1, SEAT_COUNT).reduce((sum, day) => (sum * 31 + seatOfDay(day)) % 1_000_003, 0),
    ).toBe(823151);
  });
});

const box = (seat: number, west: number, south: number, size = 0.1): SeatFeature => ({
  type: "Feature",
  properties: { seat },
  geometry: {
    type: "Polygon",
    coordinates: [
      [
        [west, south],
        [west + size, south],
        [west + size, south + size],
        [west, south + size],
        [west, south],
      ],
    ],
  },
});

const summary = (
  number: number,
  en: string,
  ta: string,
  district: string,
): ConstituencySummary => ({
  id: `row-${number}` as ConstituencyId,
  number,
  name: { en, ta },
  reservation: "GEN",
  district: { en: district, ta: null },
});

describe("distance and direction", () => {
  it("matches the length of a degree", () => {
    expect(distanceKm([78, 10], [78, 11])).toBeCloseTo(111.195, 2);
    expect(distanceKm([78, 11], [79, 11])).toBeCloseTo(109.152, 2);
  });

  it("names the eight directions from the guess to the answer", () => {
    const from = [78, 11] as const;
    const around = [
      [78, 12],
      [79, 12],
      [79, 11],
      [79, 10],
      [78, 10],
      [77, 10],
      [77, 11],
      [77, 12],
    ] as const;
    expect(around.map((to) => directionTo(from, to))).toEqual([
      "n",
      "ne",
      "e",
      "se",
      "s",
      "sw",
      "w",
      "nw",
    ]);
  });

  it("weighs the parts of a seat by their area", () => {
    const parts: SeatFeature = {
      type: "Feature",
      properties: { seat: 1 },
      geometry: {
        type: "MultiPolygon",
        coordinates: [box(1, 78, 10, 0.2), box(1, 79, 10, 0.1)].flatMap(({ geometry }) =>
          geometry.type === "Polygon" ? [geometry.coordinates] : [],
        ),
      },
    };
    const [lng, lat] = seatCentre(parts);
    expect(lng).toBeCloseTo((4 * 78.1 + 79.05) / 5, 6);
    expect(lat).toBeCloseTo((4 * 10.1 + 10.05) / 5, 6);
  });

  it("draws a degree of longitude shorter than a degree of latitude", () => {
    const { widthKm, heightKm } = fitFrame([box(1, 78, 60, 1)], {
      width: 100,
      height: 100,
      padding: 0,
    });
    expect(widthKm / heightKm).toBeCloseTo(Math.cos((60.5 * Math.PI) / 180), 6);
  });

  it("moves crowded markers apart and keeps them on the map", () => {
    const corner = Array.from({ length: 6 }, (_, index) => [285, 30 + index] as const);
    const placed = spreadApart([...corner, [50, 200]], 20, { width: 290, height: 350 });
    placed.forEach(([x, y], index) => {
      expect(x).toBeLessThanOrEqual(280);
      expect(y).toBeGreaterThanOrEqual(10);
      for (const [otherX, otherY] of placed.slice(index + 1)) {
        expect(Math.hypot(otherX - x, otherY - y)).toBeGreaterThan(18);
      }
    });
    expect(placed.at(-1)).toEqual([50, 200]);
  });
});

describe("the real shapes", () => {
  const shapes: SeatCollection = JSON.parse(
    readFileSync(new URL("../public/maps/tn-ac-2008.geojson", import.meta.url), "utf8"),
    (key, value) => (key === "properties" ? { seat: value.ac } : value),
  );
  const book = puzzleBook(
    days(1, SEAT_COUNT).map((number) => summary(number, `Seat ${number}`, "தொகுதி", "District")),
    shapes,
  );

  it("can ask for every seat", () => {
    expect(days(1, SEAT_COUNT).every((day) => book.seats.has(seatOfDay(day)))).toBe(true);
  });

  it("gives 100% to the answer alone and never less than 0%", () => {
    const seats = [...book.seats.values()];
    const answer = seats[0]!;
    const percents = seats.map((guess) => clueFor(guess, answer, book.longestKm).percent);
    expect(percents.filter((percent) => percent === 100)).toHaveLength(1);
    expect(Math.min(...percents)).toBeGreaterThanOrEqual(0);
    expect(percents.filter((percent) => filledSquares(percent) === 5)).toHaveLength(1);
  });
});

const guessesFor = (day: number, wrong: number, isFound: boolean) => [
  ...days(1, SEAT_COUNT)
    .filter((seat) => seat !== seatOfDay(day))
    .slice(0, wrong),
  ...(isFound ? [seatOfDay(day)] : []),
];

describe("saved results", () => {
  it("ignores what it cannot read", () => {
    for (const broken of [null, "", "{", "null", "7", '"x"', "[[1]]"]) {
      expect(parseGames(broken)).toEqual({});
    }
    expect(
      parseGames('{"1":[5,6],"2":[0],"3":["a"],"4":[1,2,3,4,5,6,7],"x":[1],"5":[],"6":null}'),
    ).toEqual({ 1: [5, 6] });
  });

  it("counts days played in a row, found or not, and ends the run after a missed day", () => {
    const games: Games = {
      1: guessesFor(1, 0, true),
      2: guessesFor(2, 6, false),
      3: guessesFor(3, 2, true),
      5: guessesFor(5, 2, true),
      6: guessesFor(6, 1, false),
    };
    expect(recordOf(games, 6)).toEqual({
      played: 4,
      found: 3,
      daysInARow: 1,
      longestRun: 3,
      foundIn: [1, 0, 2, 0, 0, 0],
    });
    expect(recordOf(games, 7).daysInARow).toBe(0);
    expect(recordOf({}, 6).longestRun).toBe(0);
  });
});

describe("the shared text", () => {
  const seat = (number: number, west: number, south: number): PuzzleSeat => {
    const feature = box(number, west, south);
    return {
      constituency: summary(number, `Place ${number}`, `இடம் ${number}`, "Somewhere"),
      feature,
      centre: seatCentre(feature),
    };
  };
  const answer = seat(1, 78, 11);
  const guess = seat(2, 78, 10);

  it("shows squares and arrows without the answer or a web address", () => {
    const clues = [clueFor(guess, answer, 600), clueFor(answer, answer, 600)];
    expect(shareText(12, clues, "en")).toBe(
      "Team Republic · Thoguthi Puzzle #12 · 2/6\n🟦🟦🟦🟦⬜ ⬆️\n🟦🟦🟦🟦🟦 ✅",
    );
    for (const locale of ["en", "ta"] as const) {
      expect(shareText(12, clues, locale)).not.toMatch(/Place|இடம்|Somewhere|:\/\/|www/);
    }
  });

  it("says X when the answer was not found", () => {
    const clues = Array.from({ length: 6 }, () => clueFor(guess, answer, 600));
    expect(shareText(3, clues, "en")).toContain("X/6");
  });
});

describe("finding a seat to guess", () => {
  const seats = [
    summary(55, "HOSUR", "ஓசூர்", "Krishnagiri"),
    summary(224, "TIRUNELVELI", "திருநெல்வேலி", "Tirunelveli"),
    summary(27, "SHOZHINGANALLUR", "சோழிங்கநல்லூர்", "Chengalpattu"),
    summary(91, "VEERAPANDI", "வீரபாண்டி", "Salem"),
    summary(88, "SALEM (WEST)", "சேலம் (மேற்கு)", "Salem"),
    summary(226, "PALAYAMKOTTAI", "பாளையம்கோட்டை", "Tirunelveli"),
  ];
  const found = (query: string) => searchSeats(seats, query).map(({ number }) => number);

  it("matches part of a name in English or Tamil", () => {
    expect(found("hos")).toEqual([55]);
    expect(found("கோட்")).toEqual([226]);
    expect(found("சேலம் மேற்")).toEqual([88]);
    expect(found("")).toHaveLength(seats.length);
    expect(found("xyz")).toEqual([]);
  });

  it("accepts other common spellings, also half typed", () => {
    expect(found("Thirunelveli")[0]).toBe(224);
    expect(found("Solinganalur")).toEqual([27]);
    expect(found("shoz")).toEqual([27]);
    expect(found("ve")[0]).toBe(91);
  });

  it("puts a seat's own name before its district", () => {
    expect(found("salem")).toEqual([88, 91]);
    expect(found("tirunelveli")).toEqual([224, 226]);
  });
});
