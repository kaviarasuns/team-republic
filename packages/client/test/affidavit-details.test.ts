import type { AffidavitCell, AffidavitSection } from "@team-republic/contracts";
import { describe, expect, it } from "vitest";
import { cellNote, sectionSummary, summaryDiffers } from "../src/affidavit-details.ts";

const cell = (rupees: number | null, holder: AffidavitCell["holder"] = "self"): AffidavitCell => ({
  holder,
  rupees,
  note: null,
  property: null,
});
const section = (
  parts: ReadonlyArray<AffidavitCell>,
  total: ReadonlyArray<AffidavitCell> | null,
  kind: AffidavitSection["kind"] = "movable",
): AffidavitSection => ({
  kind,
  rows: [{ kind: "cash", page: 5, cells: parts }],
  total: total === null ? null : { page: 6, cells: total },
});

describe("sectionSummary", () => {
  it("shows the printed total and says when the items do not add up to it", () => {
    expect(sectionSummary(section([cell(100)], [cell(100)]))).toEqual({
      total: 100,
      partsDiffer: false,
    });
    expect(sectionSummary(section([cell(100)], [cell(900)]))).toEqual({
      total: 900,
      partsDiffer: true,
    });
  });

  it("compares each family member on their own", () => {
    const parts = [cell(100), cell(50, "spouse")];
    const swapped = [cell(50), cell(100, "spouse")];
    expect(sectionSummary(section(parts, swapped)).partsDiffer).toBe(true);
  });

  it("uses the items when the form prints no total or a nil one", () => {
    expect(sectionSummary(section([cell(100)], null)).total).toBe(100);
    expect(sectionSummary(section([cell(100)], []))).toEqual({ total: 100, partsDiffer: true });
  });

  it("never shows an unread amount as nil", () => {
    expect(sectionSummary({ ...section([], [cell(null)], "disputed"), rows: [] }).total).toBeNull();
    expect(sectionSummary(section([cell(100), cell(null, "spouse")], null)).total).toBeNull();
  });
});

describe("summaryDiffers", () => {
  const details = (movable: number | null, immovable: number, loans: number) => ({
    income: null,
    statements: [],
    sections: [
      section([], [cell(movable)]),
      section([], [cell(immovable)], "immovable"),
      section([], [cell(loans)], "liabilities"),
    ],
  });

  it("compares assets and loans with the summary, but only when both are read", () => {
    const detailed = details(100, 200, 50);
    expect(summaryDiffers(detailed, { assets: 300, loans: 50 })).toBe(false);
    expect(summaryDiffers(detailed, { assets: 400, loans: 50 })).toBe(true);
    expect(summaryDiffers(detailed, { assets: 300, loans: 0 })).toBe(true);
    expect(summaryDiffers(detailed, { assets: null, loans: null })).toBe(false);
    expect(summaryDiffers(details(null, 200, 50), { assets: 400, loans: 50 })).toBe(false);
  });
});

describe("cellNote", () => {
  it("describes a property in words", () => {
    const property = { count: 2, area: "3.5 acres", inherited: "none" as const };
    expect(cellNote({ ...cell(100), property }, "en")).toBe(
      "2 properties, 3.5 acres, not inherited",
    );
    expect(cellNote(cell(100), "en")).toBeNull();
  });
});
