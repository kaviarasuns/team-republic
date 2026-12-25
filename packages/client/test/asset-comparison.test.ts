import type {
  CandidateId,
  DeclaredTotals,
  ResultRow,
  SourceDocumentId,
} from "@team-republic/contracts";
import { describe, expect, it } from "vitest";
import { barPercent, compareAssets } from "../src/asset-comparison.ts";

const source = {
  sourceDocumentId: "doc" as SourceDocumentId,
  publisher: "Test Publisher",
  title: "Synthetic fixture",
  url: "https://example.test/fixture",
  sheet: null,
  row: null,
  page: null,
};
const money = (rupees: number | null) => (rupees === null ? null : { rupees, source });
const declared = (
  assets: number | null,
  liabilities: number | null,
  reviewed = false,
): DeclaredTotals => ({
  assets: money(assets),
  liabilities: money(liabilities),
  reviewed,
  document: source,
});
const row = (rank: number, totals: DeclaredTotals | null): ResultRow => ({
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
  declared: totals,
});

describe("compareAssets", () => {
  it("keeps the top four in vote order, not in order of wealth", () => {
    const comparison = compareAssets([
      row(5, declared(9_000, null)),
      row(3, declared(300, 0)),
      row(1, declared(100, 50)),
      row(4, null),
      row(2, declared(null, null)),
    ]);
    expect(comparison?.candidates.map((candidate) => candidate.rank)).toEqual([1, 2, 3, 4]);
    expect(comparison?.largestRupees).toBe(300);
  });

  it("measures assets and loans on one scale", () => {
    const comparison = compareAssets([row(1, declared(100, 400)), row(2, declared(200, null))]);
    expect(comparison?.largestRupees).toBe(400);
  });

  it("needs figures from at least two candidates", () => {
    expect(compareAssets([])).toBeNull();
    expect(compareAssets([row(1, null), row(2, null)])).toBeNull();
    expect(compareAssets([row(1, declared(100, 50)), row(2, declared(null, null))])).toBeNull();
    expect(compareAssets([row(1, declared(null, 50)), row(2, declared(100, null))])).not.toBeNull();
  });

  it("says when a shown figure has not been checked by staff", () => {
    const checked = [row(1, declared(100, 50, true)), row(2, declared(200, 0, true))];
    expect(compareAssets(checked)?.hasUnreviewed).toBe(false);
    expect(compareAssets([...checked, row(3, declared(null, null))])?.hasUnreviewed).toBe(false);
    expect(compareAssets([...checked, row(3, declared(5, null))])?.hasUnreviewed).toBe(true);
  });
});

describe("barPercent", () => {
  it("scales to the largest amount and copes with everyone declaring nil", () => {
    expect(barPercent(50, 200)).toBe(25);
    expect(barPercent(0, 0)).toBe(0);
  });
});
