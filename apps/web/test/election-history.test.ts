import { OTHER_COLOR } from "@team-republic/client";
import type { ElectionId, ElectionOverview, House, Party, PartyId } from "@team-republic/contracts";
import { describe, expect, it } from "vitest";
import { historyColors, seatSegments } from "../src/lib/election-history.ts";

const party = (id: string): Party => ({
  id: id as PartyId,
  abbreviation: id,
  name: { en: id, ta: null },
});

const overview = (
  house: House,
  year: number,
  seats: ReadonlyArray<readonly [string | null, number]>,
): ElectionOverview => ({
  election: {
    id: `${house}-${year}` as ElectionId,
    house,
    kind: "general",
    year,
    name: { en: null, ta: null },
  },
  houseSeats: 234,
  seatsWithResult: 234,
  seatsWon: seats.map(([id, count]) => ({ party: id === null ? null : party(id), seats: count })),
  turnout: null,
});

const recent = overview("assembly", 2016, [
  ["A", 100],
  ["B", 90],
  ["C", 30],
  ["D", 2],
]);

describe("historyColors", () => {
  it("gives parties the colours they have on the maps, whatever they won before 2009", () => {
    const old = overview("assembly", 1967, [["OLD", 200]]);
    const lokSabha = overview("lok_sabha", 2014, [
      ["A", 20],
      ["D", 15],
    ]);
    const colors = historyColors([recent, lokSabha, old]);
    expect([...colors.keys()]).toEqual(["A", "B", "C", "D"]);
    expect(new Set(colors.values()).size).toBe(4);
  });
});

describe("seatSegments", () => {
  const named = (row: ElectionOverview) =>
    seatSegments(row, historyColors([recent])).map((segment) => [
      typeof segment.party === "string" ? segment.party : segment.party.id,
      segment.seats,
    ]);

  it("names the top three and every coloured party, and adds up the rest", () => {
    const row = overview("assembly", 1980, [
      ["X", 100],
      ["Y", 80],
      ["Z", 30],
      ["W", 10],
      ["C", 8],
      [null, 6],
    ]);
    expect(named(row)).toEqual([
      ["X", 100],
      ["Y", 80],
      ["Z", 30],
      ["C", 8],
      ["others", 16],
    ]);
    expect(seatSegments(row, historyColors([recent])).at(-1)?.color).toBe(OTHER_COLOR);
  });

  it("names a single remaining party or independent instead of calling it others", () => {
    expect(named(recent).at(-1)).toEqual(["D", 2]);
    expect(
      named(
        overview("assembly", 1980, [
          ["A", 5],
          ["B", 4],
          ["C", 3],
          [null, 1],
        ]),
      ).at(-1),
    ).toEqual(["independent", 1]);
  });
});
