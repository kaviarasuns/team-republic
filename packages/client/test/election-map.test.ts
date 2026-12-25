import type { ConstituencyOutcome, Party, PartyId, Election } from "@team-republic/contracts";
import { describe, expect, it } from "vitest";
import {
  featuredParties,
  isOnMap,
  LOK_SABHA_COLOR,
  lokSabhaFeaturedParties,
  marginLegend,
  marginPercent,
  NO_RESULT_COLOR,
  OTHER_COLOR,
  PARTY_SLOTS,
  partyLegend,
} from "../src/election-map.ts";

const party = (id: string) =>
  ({ id: id as PartyId, abbreviation: id, name: { en: `Party ${id}`, ta: null } }) as Party;

const outcome = (
  winner: Party | "independent" | null,
  marginShare: number | null,
  margin: number | null = 100,
) =>
  ({
    winner: winner === null ? null : { party: winner === "independent" ? null : winner },
    margin,
    marginShare,
  }) as unknown as ConstituencyOutcome;

describe("isOnMap", () => {
  it.each([
    ["assembly", 2006, false],
    ["assembly", 2011, true],
    ["lok_sabha", 2004, false],
    ["lok_sabha", 2009, true],
  ] as const)("%s %i: %s", (house, year, expected) => {
    expect(isOnMap({ house, year, kind: "general" } as Election)).toBe(expected);
  });
});

describe("lokSabhaFeaturedParties", () => {
  const seats = (...ids: ReadonlyArray<string>) =>
    ids.map((id, index) => ({ party: party(id), seats: 100 - index }));

  it("keeps the Assembly map's colours and gives the free one to the next party", () => {
    const colors = lokSabhaFeaturedParties(seats("A", "B", "C", "D"), seats("B", "D", "A", "E"));
    expect([...colors]).toEqual([
      ["A", PARTY_SLOTS[0]],
      ["B", PARTY_SLOTS[1]],
      ["D", LOK_SABHA_COLOR],
    ]);
  });

  it("adds no fourth colour", () => {
    const colors = lokSabhaFeaturedParties(seats("A", "B", "C"), seats("D", "C", "B", "A"));
    expect([...colors.keys()]).toEqual(["A", "B", "C"]);
  });
});

describe("partyLegend", () => {
  it("counts seats per party, most first, and greys everyone outside the featured parties", () => {
    const featured = featuredParties([{ party: party("A"), seats: 9 }]);
    const rows = partyLegend(
      [
        outcome(party("B"), 1),
        outcome(party("A"), 1),
        outcome(party("A"), 1),
        outcome("independent", 1),
        outcome(null, null),
      ],
      featured,
      "en",
    );
    expect(rows[0]).toMatchObject({ key: "A", color: PARTY_SLOTS[0], seats: 2 });
    expect(rows.find((row) => row.key === "B")).toMatchObject({ color: OTHER_COLOR, seats: 1 });
    expect(rows.find((row) => row.key === "independent")).toMatchObject({ color: OTHER_COLOR });
    expect(rows.find((row) => row.key === "none")).toMatchObject({ color: NO_RESULT_COLOR });
  });
});

describe("marginLegend", () => {
  it("puts a share on a bin edge in the higher bin and lists missing results last", () => {
    const rows = marginLegend(
      [
        outcome(party("A"), 1.99),
        outcome(party("A"), 2),
        outcome(party("A"), 60),
        outcome(null, null),
      ],
      "en",
    );
    expect(rows.map((row) => row.seats)).toEqual([1, 1, 0, 0, 1, 1]);
    expect(rows.at(-1)?.color).toBe(NO_RESULT_COLOR);
  });

  it("leaves out the missing row when every seat has a result", () => {
    expect(marginLegend([outcome(party("A"), 3)], "en")).toHaveLength(5);
  });
});

describe("marginPercent", () => {
  it("never shows a narrow win as a tie", () => {
    expect(marginPercent(outcome(party("A"), 0, 1), "en")).toMatch(/^< 0\.01/);
  });
});
