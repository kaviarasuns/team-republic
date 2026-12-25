export interface VoteRow {
  readonly totalVotes: number;
}

export const constituencyTotal = (rows: ReadonlyArray<VoteRow>, notaVotes: number | null): number =>
  rows.reduce((sum, row) => sum + row.totalVotes, 0) + (notaVotes ?? 0);

export const voteShare = (votes: number, total: number): number =>
  total === 0 ? 0 : Math.round((votes / total) * 10_000) / 100;

export const shareChange = (current: number, previous: number): number =>
  Math.round((current - previous) * 100) / 100;

export const margin = (rows: ReadonlyArray<VoteRow>): number | null => {
  if (rows.length < 2) return null;
  const sorted = rows.map((row) => row.totalVotes).sort((a, b) => b - a);
  return sorted[0]! - sorted[1]!;
};
