import type { Affidavit, CandidateId, ResultRow, SourceDocumentId } from "@team-republic/contracts";
import { describe, expect, it } from "vitest";
import {
  ageAndSex,
  comparedCandidates,
  comparedInAddress,
  hasUncheckedFigure,
} from "../src/lib/compare.ts";

const source = {
  sourceDocumentId: "doc" as SourceDocumentId,
  publisher: "Test Publisher",
  title: "Synthetic fixture",
  url: "https://example.test/fixture",
  sheet: null,
  row: null,
  page: null,
};

const row = (rank: number): ResultRow => ({
  candidateId: `cand-${rank}` as CandidateId,
  name: { en: `Candidate ${rank}`, ta: null },
  party: null,
  generalVotes: null,
  postalVotes: null,
  totalVotes: 1000 - rank,
  voteShare: 10,
  rank,
  isWinner: rank === 1,
  source,
  photo: null,
  declared: null,
});

const list = [1, 2, 3, 4, 5, 6].map(row);
const ranks = (address: string | undefined) =>
  comparedCandidates(list, address).chosen.map(({ rank }) => rank);

describe("comparedCandidates", () => {
  it("starts with the first four of the list when the address names nobody", () => {
    expect(ranks(undefined)).toEqual([1, 2, 3, 4]);
    expect(comparedCandidates(list.slice(0, 2), undefined).chosen).toHaveLength(2);
  });

  it("keeps an emptied choice empty", () => {
    expect(comparedCandidates(list, "")).toEqual({ chosen: [], missing: 0 });
  });

  it("keeps the list's order, whatever order the address has", () => {
    const address = comparedInAddress([list[5]!, list[0]!, list[2]!].map((r) => r.candidateId));
    expect(ranks(address)).toEqual([1, 3, 6]);
  });

  it("counts ids that no longer exist and never puts someone else in their place", () => {
    expect(comparedCandidates(list, "cand-2.gone.cand-4.old")).toEqual({
      chosen: [list[1], list[3]],
      missing: 2,
    });
  });

  it("counts a repeated id once and stops at four", () => {
    expect(ranks("cand-2.cand-2")).toEqual([2]);
    expect(ranks("cand-6.cand-5.cand-4.cand-3.cand-2")).toEqual([2, 3, 4, 5]);
  });
});

describe("ageAndSex", () => {
  it("reads every way the reports print sex", () => {
    for (const sex of ["M", "MALE", "male", "Male"]) {
      expect(ageAndSex({ age: 52, sex }, "en")).toBe("52 · Male");
    }
    for (const sex of ["F", "FEMALE", "female"]) {
      expect(ageAndSex({ age: 52, sex }, "ta")).toBe("52 · பெண்");
    }
    expect(ageAndSex({ age: 40, sex: "THIRD" }, "en")).toBe("40 · Third gender");
    expect(ageAndSex({ age: 40, sex: "O" }, "en")).toBe("40 · Other");
  });

  it("shows an unknown spelling as printed and never fills in what is missing", () => {
    expect(ageAndSex({ age: null, sex: "TG" }, "en")).toBe("TG");
    expect(ageAndSex({ age: null, sex: "M" }, "en")).toBe("Male");
    expect(ageAndSex({ age: 40, sex: null }, "en")).toBe("40");
    expect(ageAndSex({ age: null, sex: null }, "en")).toBeNull();
  });
});

describe("hasUncheckedFigure", () => {
  const unread: Extract<Affidavit, { status: "available" }> = {
    status: "available",
    assets: null,
    liabilities: null,
    reviewed: false,
    document: source,
    education: null,
    criminalCases: { status: "not_read" },
    details: null,
  };

  it("is true only when a figure is shown that staff have not checked", () => {
    expect(hasUncheckedFigure({ status: "not_available" })).toBe(false);
    expect(hasUncheckedFigure(unread)).toBe(false);
    expect(hasUncheckedFigure({ ...unread, liabilities: { rupees: 0, source } })).toBe(true);
    const none = { ...unread, criminalCases: { status: "none_declared", source } as const };
    expect(hasUncheckedFigure(none)).toBe(true);
    expect(hasUncheckedFigure({ ...none, reviewed: true })).toBe(false);
  });
});
