import type { ConstituencyOutcome, Election, ElectionMap } from "@team-republic/contracts";

export interface SeatResult {
  readonly election: Election;
  readonly outcome: ConstituencyOutcome;
}

export const latestAssemblyElections = (
  elections: ReadonlyArray<Election>,
): ReadonlyArray<Election> => {
  const general = elections.find(({ kind }) => kind === "general");
  if (general === undefined) return [];
  const byeElections = elections
    .filter(({ kind, year }) => kind === "bye" && year >= general.year)
    .sort((a, b) => a.id.localeCompare(b.id));
  return [general, ...byeElections];
};

export const latestSeatResults = (
  oldestFirst: ReadonlyArray<ElectionMap>,
): ReadonlyMap<number, SeatResult> =>
  new Map(
    oldestFirst.flatMap(({ election, constituencies }) =>
      constituencies.map(
        (outcome) => [outcome.constituency.number, { election, outcome }] as const,
      ),
    ),
  );
