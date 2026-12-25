import { describe, expect, it } from "vitest";
import { LOK_SABHA_ELECTION_IDS, yearsOnTheSameMap } from "../../src/lok-sabha/election.ts";

describe("yearsOnTheSameMap", () => {
  const years = LOK_SABHA_ELECTION_IDS.map((id) => Number(id.slice(-4))).sort((a, b) => a - b);
  const sameMapAs = (year: number) => {
    const { from, to } = yearsOnTheSameMap(year);
    return years.filter((other) => other >= from && other <= to);
  };

  it.each([
    [[1967, 1971]],
    [[1977, 1980, 1984, 1989, 1991, 1996, 1998, 1999, 2004]],
    [[2009, 2014, 2019, 2024]],
  ])("groups %j", (group) => {
    for (const year of group) expect(sameMapAs(year)).toEqual(group);
  });
});
