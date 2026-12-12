import type { ConstituencyOutcome, PartyId, PartySeats } from "@team-republic/contracts";

export const PARTY_SLOTS = ["#2a78d6", "#eb6834", "#1baf7a"] as const;

export const OTHER_COLOR = "#c3c2b7";

export const NO_RESULT_COLOR = "#ecebe6";

export const SURFACE_COLOR = "#fcfcfb";

export const HIGHLIGHT_COLOR = "#0b0b0b";

export const featuredParties = (
  seatTotals: ReadonlyArray<PartySeats>,
): ReadonlyMap<PartyId, string> => {
  const colors = new Map<PartyId, string>();
  seatTotals.slice(0, PARTY_SLOTS.length).forEach((entry, index) => {
    const color = PARTY_SLOTS[index];
    if (color !== undefined) colors.set(entry.party.id, color);
  });
  return colors;
};

export const partyColor = (
  outcome: ConstituencyOutcome,
  featured: ReadonlyMap<PartyId, string>,
): string => {
  if (outcome.winner === null) return NO_RESULT_COLOR;
  const party = outcome.winner.party;
  return (party === null ? undefined : featured.get(party.id)) ?? OTHER_COLOR;
};

export const MARGIN_BINS: ReadonlyArray<{ readonly below: number; readonly color: string }> = [
  { below: 2, color: "#b7d3f6" },
  { below: 5, color: "#86b6ef" },
  { below: 10, color: "#5598e7" },
  { below: 20, color: "#2a78d6" },
  { below: Number.POSITIVE_INFINITY, color: "#184f95" },
];

export const marginColor = (outcome: ConstituencyOutcome): string => {
  const share = outcome.marginShare;
  if (share === null) return NO_RESULT_COLOR;
  return (MARGIN_BINS.find((bin) => share < bin.below) ?? MARGIN_BINS[MARGIN_BINS.length - 1])!
    .color;
};

export const marginBinLabel = (index: number): string => {
  const bin = MARGIN_BINS[index];
  const lower = index === 0 ? null : MARGIN_BINS[index - 1]?.below;
  if (bin === undefined) return "";
  if (lower === null || lower === undefined) return `< ${bin.below}%`;
  if (bin.below === Number.POSITIVE_INFINITY) return `≥ ${lower}%`;
  return `${lower}–${bin.below}%`;
};
