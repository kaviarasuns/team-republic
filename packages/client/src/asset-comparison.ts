import type { Money, ResultRow } from "@team-republic/contracts";

const COMPARED_CANDIDATES = 4;

export interface AssetComparison {
  readonly candidates: ReadonlyArray<ResultRow>;
  readonly largestRupees: number;
  readonly hasUnreviewed: boolean;
}

const figures = ({ declared }: ResultRow): ReadonlyArray<Money> =>
  [declared?.assets, declared?.liabilities].filter((money) => money != null);

export const compareAssets = (results: ReadonlyArray<ResultRow>): AssetComparison | null => {
  const candidates = [...results].sort((a, b) => a.rank - b.rank).slice(0, COMPARED_CANDIDATES);
  const withFigures = candidates.filter((row) => figures(row).length > 0);
  if (withFigures.length < 2) return null;
  return {
    candidates,
    largestRupees: Math.max(...withFigures.flatMap(figures).map((money) => money.rupees)),
    hasUnreviewed: withFigures.some((row) => row.declared?.reviewed === false),
  };
};

export const barPercent = (rupees: number, largestRupees: number): number =>
  largestRupees <= 0 ? 0 : (rupees / largestRupees) * 100;
