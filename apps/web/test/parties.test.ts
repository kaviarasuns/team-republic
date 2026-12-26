import type {
  Election,
  PartyElectionResult,
  PartyListing,
  PartySeat,
} from "@team-republic/contracts";
import { describe, expect, it } from "vitest";
import {
  axisTop,
  findParties,
  highestShare,
  inListOrder,
  missingSeats,
  shareExtremes,
  shareText,
} from "../src/lib/parties.ts";

const listing = (
  abbreviation: string,
  en: string | null,
  seatsWon = 0,
  otherAbbreviations: ReadonlyArray<string> = [],
) =>
  ({
    party: { id: abbreviation, abbreviation, name: { en, ta: null } },
    otherAbbreviations,
    symbol: null,
    tallies: [{ house: "assembly", seatsWon }],
  }) as unknown as PartyListing;

const parties = [
  listing("TDMK", "Thamizh Desiya Munnetra Kazhagam"),
  listing("DMK", "Dravida Munnetra Kazhagam", 3),
  listing("CPIM", "Communist Party of India (Marxist-Leninist) Red Star"),
  listing("CPI(M)", "Communist Party of India (Marxist)", 1, ["CPM"]),
  listing("ADMK", "All India Anna Dravida Munnetra Kazhagam", 9, ["AIADMK", "ADK"]),
  listing("KMK", null),
];

const found = (query: string) => findParties(parties, query).map(({ party }) => party.abbreviation);

describe("party list", () => {
  it("puts parties that won a seat first, each group from A to Z", () => {
    expect(inListOrder(parties).map(({ party }) => party.abbreviation)).toEqual([
      "ADMK",
      "CPI(M)",
      "DMK",
      "CPIM",
      "KMK",
      "TDMK",
    ]);
  });

  it("puts an exact abbreviation before the parties that only contain it", () => {
    expect(found("dmk")).toEqual(["DMK", "ADMK", "TDMK"]);
  });

  it("finds a party by an abbreviation that another report prints", () => {
    expect(found("AIADMK")).toEqual(["ADMK"]);
    expect(found("c.p.m")).toEqual(["CPI(M)"]);
  });

  it("matches every word of a name, in any order", () => {
    expect(found("dravida anna")).toEqual(["ADMK"]);
    expect(found("திமுக")).toEqual(["DMK"]);
  });
});

const result = (year: number, voteShare: number | null, seatsInReport = 234) =>
  ({
    election: { id: `${year}`, year, house: "assembly" } as Election,
    seatsInReport,
    result: voteShare === null ? null : { voteShare },
  }) as unknown as PartyElectionResult;

describe("party chart", () => {
  it("fits the axis to the highest share", () => {
    expect(axisTop([result(2016, 0.79), result(2021, null)])).toBe(1);
    expect(axisTop([result(2016, 48.58)])).toBe(50);
  });

  it("finds the highest share across gaps", () => {
    expect(highestShare([result(2011, null), result(2016, 0), result(2021, 3)])?.year).toBe(2021);
  });

  it("knows how many seats a report has no result for", () => {
    expect(missingSeats(result(2016, 1, 232))).toBe(2);
    expect(missingSeats(result(2021, 1))).toBe(0);
  });

  it("never shows votes as 0%", () => {
    expect(shareText(5, 0, "en")).toBe("< 0.01%");
    expect(shareText(0, 0, "en")).toBe("0.00%");
  });
});

describe("shareExtremes", () => {
  const seats = (count: number) =>
    Array.from({ length: count }, (_, index) => ({ voteShare: index }) as PartySeat);
  const shares = (rows: ReadonlyArray<PartySeat>) => rows.map(({ voteShare }) => voteShare);

  it("lists every seat when the two ends would overlap", () => {
    expect(shares(shareExtremes(seats(3)).all)).toEqual([2, 1, 0]);
  });

  it("adds the five highest and the five lowest to a longer list", () => {
    const { all, highest, lowest } = shareExtremes(seats(11));
    expect(all).toHaveLength(11);
    expect(shares(highest)).toEqual([10, 9, 8, 7, 6]);
    expect(shares(lowest)).toEqual([0, 1, 2, 3, 4]);
  });
});
