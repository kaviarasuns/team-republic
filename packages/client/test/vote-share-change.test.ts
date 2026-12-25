import type { Election, PartySeatResult, SeatVoteShareChange } from "@team-republic/contracts";
import { describe, expect, it } from "vitest";
import {
  biggestChanges,
  changeColor,
  changeLegend,
  changeText,
  GAIN_COLORS,
  hasEarlierMapElection,
  LITTLE_CHANGE_COLOR,
  LOSS_COLORS,
  missingChangeText,
  NO_COMPARISON_COLOR,
  NOT_CONTESTED_COLOR,
} from "../src/vote-share-change.ts";

const years = { current: 2021, previous: 2016 };

const contested = { status: "contested", votes: 1, voteShare: 1 } as const;
const notContested = { status: "not_contested" } as const;
const noResult = { status: "no_result" } as const;

const seat = (
  number: number,
  change: number | null,
  current: PartySeatResult = contested,
  previous: PartySeatResult = contested,
) => ({ constituency: { number }, current, previous, change }) as SeatVoteShareChange;

describe("changeColor", () => {
  it("uses the same steps for gains and losses, with an edge in the larger step", () => {
    const colors = (sign: 1 | -1) =>
      [0, 0.99, 1, 4.99, 5, 14.99, 15, 60].map((size) => changeColor(seat(1, sign * size)));
    const expected = ([small, medium, large]: readonly [string, string, string]) => [
      LITTLE_CHANGE_COLOR,
      LITTLE_CHANGE_COLOR,
      small,
      small,
      medium,
      medium,
      large,
      large,
    ];
    expect(colors(1)).toEqual(expected(GAIN_COLORS));
    expect(colors(-1)).toEqual(expected(LOSS_COLORS));
  });

  it("keeps uncontested seats and missing results apart from every change", () => {
    expect(changeColor(seat(1, null, contested, notContested))).toBe(NOT_CONTESTED_COLOR);
    expect(changeColor(seat(1, null, notContested, notContested))).toBe(NOT_CONTESTED_COLOR);
    expect(changeColor(seat(1, null, notContested, noResult))).toBe(NO_COMPARISON_COLOR);
  });
});

describe("missingChangeText", () => {
  it("names the year that is missing", () => {
    const text = (current: PartySeatResult, previous: PartySeatResult) =>
      missingChangeText(seat(1, null, current, previous), years, "en");
    expect(text(notContested, contested)).toBe("Did not contest in 2021");
    expect(text(contested, notContested)).toBe("Did not contest in 2016");
    expect(text(notContested, notContested)).toBe("Did not contest in 2016 or 2021");
    expect(text(noResult, contested)).toBe("No result in 2021");
    expect(text(contested, noResult)).toBe("No result in 2016");
    expect(missingChangeText(seat(1, 2), years, "en")).toBeNull();
  });
});

describe("changeLegend", () => {
  it("counts every seat once, from the largest gain to the largest loss, then the missing", () => {
    const rows = changeLegend(
      [
        seat(1, 20),
        seat(2, 0.5),
        seat(3, -0.5),
        seat(4, -7),
        seat(5, null, contested, noResult),
        seat(6, null, contested, notContested),
      ],
      years,
      "en",
    );
    expect(rows.map((row) => [row.label, row.seats])).toEqual([
      ["+15 or more", 1],
      ["+5 to +15", 0],
      ["+1 to +5", 0],
      ["Less than 1 up or down", 2],
      ["−1 to −5", 0],
      ["−5 to −15", 1],
      ["−15 or more", 0],
      ["Did not contest in 2016", 1],
      ["No result in 2016", 1],
    ]);
  });
});

describe("biggestChanges", () => {
  it("lists five gains and five losses, largest first, without seats that did not change", () => {
    const { gains, losses } = biggestChanges([
      ...[1, 2, 3, 4, 5, 6].map((size) => seat(size, size)),
      seat(10, 0),
      seat(11, null, notContested),
      seat(12, -1),
      seat(13, -9),
    ]);
    expect(gains.map((row) => row.change)).toEqual([6, 5, 4, 3, 2]);
    expect(losses.map((row) => row.change)).toEqual([-9, -1]);
  });
});

describe("changeText", () => {
  it("always shows the direction, except for no change", () => {
    expect(changeText(4.5, "en")).toBe("+4.50 points");
    expect(changeText(-4.5, "en")).toBe("−4.50 points");
    expect(changeText(0, "en")).toBe("0.00 points");
  });
});

describe("hasEarlierMapElection", () => {
  const election = (
    year: number,
    kind: Election["kind"] = "general",
    house: Election["house"] = "assembly",
  ) => ({ house, year, kind }) as Election;

  it("needs an earlier general election on the 2008 boundaries", () => {
    const stored = [election(2006), election(2011), election(2016), election(2017, "bye")];
    expect(hasEarlierMapElection(stored, election(2011))).toBe(false);
    expect(hasEarlierMapElection(stored, election(2016))).toBe(true);
    expect(hasEarlierMapElection(stored, election(2017, "bye"))).toBe(false);
  });

  it("starts the Lok Sabha comparisons at 2014 and never counts the other house", () => {
    const lokSabha = (year: number) => election(year, "general", "lok_sabha");
    const stored = [lokSabha(2004), lokSabha(2009), lokSabha(2014), election(2011)];
    expect(hasEarlierMapElection(stored, lokSabha(2009))).toBe(false);
    expect(hasEarlierMapElection(stored, lokSabha(2014))).toBe(true);
    expect(hasEarlierMapElection([election(2011)], lokSabha(2014))).toBe(false);
  });
});
