import type { ConstituencyOutcome, Party, PartyId } from "@team-republic/contracts";
import { describe, expect, it } from "vitest";
import {
  featuredParties,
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
