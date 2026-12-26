import type { ConstituencyOutcome } from "@team-republic/contracts";
import { describe, expect, it } from "vitest";
import {
  matchesMla,
  type Measure,
  type Order,
  rankMlas,
  wonSeats,
} from "../src/lib/leaderboard.ts";

const outcome = (
  number: number,
  votes: number | null,
  totalVotes: number,
  margin: number | null,
  party: { abbreviation: string; name: { en: string; ta: null } } | null = null,
): ConstituencyOutcome =>
  ({
    constituency: {
      id: `ac-${number}`,
      number,
      name: { en: `Seat ${number}`, ta: `தொகுதி ${number}` },
      reservation: "GEN",
      district: { en: "Salem", ta: null },
    },
    winner:
      votes === null
        ? null
        : { name: { en: `Winner ${number}`, ta: null }, party, totalVotes: votes },
    totalVotes,
    margin,
    marginShare: null,
    isVacant: false,
  }) as unknown as ConstituencyOutcome;

const seats = wonSeats([
  outcome(3, 600, 1000, 300),
  outcome(1, 900, 3000, 300),
  outcome(2, 500, 800, 1),
  outcome(4, null, 0, null),
]);

const ranking = (measure: Measure, order: Order) =>
  rankMlas(seats, measure, order).map(({ place, seat }) => [place, seat.constituency.number]);

describe("rankMlas", () => {
  it("leaves out a seat with no winner", () => {
    expect(seats).toHaveLength(3);
  });

  it("ranks by each measure", () => {
    expect(ranking("votes", "desc")).toEqual([
      [1, 1],
      [2, 3],
      [3, 2],
    ]);
    expect(ranking("share", "desc")).toEqual([
      [1, 2],
      [2, 3],
      [3, 1],
    ]);
    expect(ranking("margin", "desc")).toEqual([
      [1, 3],
      [2, 1],
      [3, 2],
    ]);
  });

  it("gives equal results the same place, in seat order", () => {
    expect(ranking("lead", "desc")).toEqual([
      [1, 1],
      [1, 3],
      [3, 2],
    ]);
  });

  it("counts places from the lowest when the order is ascending", () => {
    expect(ranking("lead", "asc")).toEqual([
      [1, 2],
      [2, 1],
      [2, 3],
    ]);
  });

  it("separates shares that look equal after rounding", () => {
    const close = wonSeats([
      outcome(1, 50_000, 100_000, 20_001),
      outcome(2, 50_001, 100_000, 20_002),
    ]);
    expect(rankMlas(close, "margin", "desc").map(({ place }) => place)).toEqual([1, 2]);
  });

  it("puts a seat with no margin last, without a place", () => {
    const uncontested = wonSeats([outcome(1, 100, 100, null), outcome(2, 60, 100, 20)]);
    for (const order of ["asc", "desc"] as const) {
      expect(rankMlas(uncontested, "lead", order).map(({ place }) => place)).toEqual([1, null]);
    }
  });
});

describe("rankMlas with no votes recorded", () => {
  it("gives no place for a share of zero votes", () => {
    const empty = wonSeats([outcome(1, 0, 0, 0), outcome(2, 60, 100, 20)]);
    for (const measure of ["share", "margin"] as const) {
      expect(
        rankMlas(empty, measure, "desc").map(({ place, seat }) => [
          place,
          seat.constituency.number,
        ]),
      ).toEqual([
        [1, 2],
        [null, 1],
      ]);
    }
  });
});

describe("matchesMla", () => {
  const [seat] = wonSeats([
    outcome(7, 1, 2, 1, { abbreviation: "ABC", name: { en: "Example Party", ta: null } }),
  ]);
  const [independent] = wonSeats([outcome(8, 1, 2, 1)]);

  it.each(["winner 7", "seat 7", "தொகுதி", "salem", "abc", "example", "7"])("finds %s", (query) => {
    expect(matchesMla(seat!, query, "en")).toBe(true);
  });

  it("finds independents by that word, and nothing else by mistake", () => {
    expect(matchesMla(independent!, "independent", "en")).toBe(true);
    expect(matchesMla(seat!, "independent", "en")).toBe(false);
    expect(matchesMla(seat!, "madurai", "en")).toBe(false);
  });
});
