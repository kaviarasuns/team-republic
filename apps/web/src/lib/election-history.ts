import {
  featuredParties,
  isOnMap,
  lokSabhaFeaturedParties,
  OTHER_COLOR,
} from "@team-republic/client";
import type {
  ElectionOverview,
  House,
  Party,
  PartyId,
  PartyPerformance,
  PartySeats,
} from "@team-republic/contracts";

const PARTIES_ALWAYS_NAMED = 3;

const COMPARED_PARTIES = 8;

const LARGE_PARTY_PERCENT = 3;

const LISTED_VOTE_PERCENT = 1;

export interface SeatSegment {
  readonly party: Party | "independent" | "others";
  readonly seats: number;
  readonly color: string;
}

const seatTotals = (
  elections: ReadonlyArray<ElectionOverview>,
  house: House,
): ReadonlyArray<PartySeats> => {
  const totals = new Map<PartyId, PartySeats>();
  for (const { election, seatsWon } of elections) {
    if (election.house !== house || !isOnMap(election)) continue;
    for (const { party, seats } of seatsWon) {
      if (party === null) continue;
      totals.set(party.id, { party, seats: (totals.get(party.id)?.seats ?? 0) + seats });
    }
  }
  return [...totals.values()].sort((a, b) => b.seats - a.seats);
};

export const historyColors = (
  elections: ReadonlyArray<ElectionOverview>,
): ReadonlyMap<PartyId, string> => {
  const assembly = seatTotals(elections, "assembly");
  return new Map([
    ...featuredParties(assembly),
    ...lokSabhaFeaturedParties(assembly, seatTotals(elections, "lok_sabha")),
  ]);
};

export const seatSegments = (
  { seatsWon }: ElectionOverview,
  colors: ReadonlyMap<PartyId, string>,
): ReadonlyArray<SeatSegment> => {
  const segments = seatsWon.map(({ party, seats }, index) => {
    const color = party === null ? undefined : colors.get(party.id);
    return {
      party: party ?? ("independent" as const),
      seats,
      color: color ?? OTHER_COLOR,
      isNamed: color !== undefined || index < PARTIES_ALWAYS_NAMED,
    };
  });
  const rest = segments.filter((segment) => !segment.isNamed);
  const shown = rest.length === 1 ? segments : segments.filter((segment) => segment.isNamed);
  const others = rest.reduce((sum, segment) => sum + segment.seats, 0);
  return [
    ...shown.map(({ party, seats, color }) => ({ party, seats, color })),
    ...(rest.length > 1 ? [{ party: "others" as const, seats: others, color: OTHER_COLOR }] : []),
  ];
};

export type RankedParty = PartyPerformance & { readonly party: Party };

export const rankedParties = (rows: ReadonlyArray<PartyPerformance>): ReadonlyArray<RankedParty> =>
  rows.filter((row): row is RankedParty => row.party !== null);

export const largestParties = (parties: ReadonlyArray<RankedParty>): ReadonlyArray<RankedParty> =>
  parties
    .filter((row) => Math.max(row.voteShare, row.seatShare) >= LARGE_PARTY_PERCENT)
    .toSorted((a, b) => b.votes - a.votes)
    .slice(0, COMPARED_PARTIES);

export const listedParties = (parties: ReadonlyArray<RankedParty>): ReadonlyArray<RankedParty> =>
  parties.filter((row) => row.seatsWon > 0 || row.voteShare >= LISTED_VOTE_PERCENT);
