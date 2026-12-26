import type { ElectionRecords, SeatRecord } from "@team-republic/contracts";
import { describe, expect, it } from "vitest";
import { partyRecordText, placeName, seatRecordText } from "../src/lib/records.ts";

const constituency = (en: string, district: string | null) => ({
  name: { en, ta: null },
  district: district === null ? null : { en: district, ta: null },
});

const seat = (name: string, figures: object, value: number, place = 1) => ({
  place,
  value,
  figures,
  election: { house: "assembly", kind: "general", year: 2016, name: { en: "Test poll", ta: null } },
  constituency: constituency(name, null),
  winner: { name: { en: "Somebody", ta: null }, party: null },
  source: { title: "Report 10", url: "https://example.test/report" },
});

const record = (kind: string, seats: ReadonlyArray<object>, sinceYear = 1967) =>
  ({ kind, sinceYear, seats }) as unknown as SeatRecord;

const span = {
  house: "assembly",
  firstYear: 1967,
  lastYear: 2026,
  turnoutLeftOut: [],
} as const;

describe("seatRecordText", () => {
  it("says what the record is, where, when, among which elections and from which report", () => {
    const lead = { type: "lead", winnerVotes: 501, runnerUpVotes: 500 };
    const text = seatRecordText(
      span,
      record("closest-win", [seat("Alpha", lead, 1), seat("Beta", lead, 2, 2)]),
      "en",
    );
    expect(text).toBe(
      [
        "Closest win: 1 vote",
        "Alpha, 2016",
        "The winner got 501 votes and the runner-up 500.",
        "",
        "Tamil Nadu Assembly general elections, 1967–2026",
        "Source: Election Commission of India, Test poll, Report 10",
        "Team Republic",
      ].join("\n"),
    );
  });

  it("names every place that shares the record, the first year with the figure and no person", () => {
    const age = { type: "count" };
    const text = seatRecordText(
      span,
      record("oldest-winner", [seat("Alpha", age, 80), seat("Beta", age, 80)], 2006),
      "ta",
    );
    expect(text).toContain("Alpha, 2016");
    expect(text).toContain("Beta, 2016");
    expect(text).toContain("2006–2026");
    expect(text).not.toContain("Somebody");
    expect(text).not.toMatch(/https?:|www\./);
  });
});

describe("partyRecordText", () => {
  it("says none instead of a bare zero", () => {
    const records = {
      ...span,
      partyChanges: {
        years: [2011, 2016],
        seatsCompared: 39,
        differentEveryTime: [],
        sameEveryTime: [],
      },
    } as unknown as ElectionRecords;
    const text = partyRecordText(records, "same-party", "en");
    expect(text).toContain("The same party every time: 0 constituencies");
    expect(text).toContain("In none of 39 constituencies");
    expect(text).toContain("2011–2016");
  });
});

describe("placeName", () => {
  it("adds the district only when it says more than the seat's name", () => {
    const named = (en: string, district: string | null) =>
      placeName(constituency(en, district) as Parameters<typeof placeName>[0], "en");
    expect(named("TIRUPPATTUR", "Sivaganga")).toBe("TIRUPPATTUR (Sivaganga)");
    expect(named("KARUR", "Karur")).toBe("KARUR");
    expect(named("PENNAGARAM", null)).toBe("PENNAGARAM");
  });
});
