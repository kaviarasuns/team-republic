import type {
  ConstituencyOutcome,
  Election,
  House,
  PartyId,
  PartySeats,
} from "@team-republic/contracts";
import { formatPercent, labels, type Locale, partyText } from "./i18n.ts";

export const FIRST_MAP_YEAR: Readonly<Record<House, number>> = { assembly: 2011, lok_sabha: 2009 };

export type MapLayer = "party" | "margin";

export const isOnTodaysBoundaries = (election: Election): boolean =>
  election.year >= FIRST_MAP_YEAR[election.house];

export const isOnMap = (election: Election): boolean =>
  election.kind === "general" && isOnTodaysBoundaries(election);

export const PARTY_SLOTS = ["#2a78d6", "#eb6834", "#1baf7a"] as const;

export const LOK_SABHA_COLOR = "#a03c78";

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

export const lokSabhaFeaturedParties = (
  assemblySeats: ReadonlyArray<PartySeats>,
  lokSabhaSeats: ReadonlyArray<PartySeats>,
): ReadonlyMap<PartyId, string> => {
  const won = new Set(lokSabhaSeats.map((entry) => entry.party.id));
  const colors = new Map([...featuredParties(assemblySeats)].filter(([party]) => won.has(party)));
  const next = lokSabhaSeats.find((entry) => !colors.has(entry.party.id));
  if (colors.size < PARTY_SLOTS.length && next !== undefined) {
    colors.set(next.party.id, LOK_SABHA_COLOR);
  }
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

export const winnerPartyLabel = (outcome: ConstituencyOutcome, locale: Locale): string => {
  if (outcome.winner === null) return labels[locale].noResult;
  const party = outcome.winner.party;
  return party === null ? labels[locale].independent : partyText(party, locale);
};

export const marginPercent = (
  outcome: Pick<ConstituencyOutcome, "margin" | "marginShare">,
  locale: Locale,
): string => {
  const share = outcome.marginShare ?? 0;
  if (share === 0 && outcome.margin !== null && outcome.margin > 0) {
    return `< ${formatPercent(0.01, locale)}`;
  }
  return formatPercent(share, locale);
};

export interface LegendRow {
  readonly key: string;
  readonly label: string;
  readonly color: string;
  readonly seats: number;
}

export const partyLegend = (
  outcomes: ReadonlyArray<ConstituencyOutcome>,
  featured: ReadonlyMap<PartyId, string>,
  locale: Locale,
): ReadonlyArray<LegendRow> => {
  const rows = new Map<string, LegendRow>();
  for (const outcome of outcomes) {
    const key = outcome.winner === null ? "none" : (outcome.winner.party?.id ?? "independent");
    const row = rows.get(key) ?? {
      key,
      label: winnerPartyLabel(outcome, locale),
      color: partyColor(outcome, featured),
      seats: 0,
    };
    rows.set(key, { ...row, seats: row.seats + 1 });
  }
  return [...rows.values()].sort((a, b) => b.seats - a.seats || a.label.localeCompare(b.label));
};

export const marginLegend = (
  outcomes: ReadonlyArray<ConstituencyOutcome>,
  locale: Locale,
): ReadonlyArray<LegendRow> => {
  const seatsWith = (color: string) =>
    outcomes.filter((outcome) => marginColor(outcome) === color).length;
  const rows = MARGIN_BINS.map((bin, index) => ({
    key: bin.color,
    label: marginBinLabel(index),
    color: bin.color,
    seats: seatsWith(bin.color),
  }));
  const missing = seatsWith(NO_RESULT_COLOR);
  return missing === 0
    ? rows
    : [
        ...rows,
        { key: "none", label: labels[locale].noResult, color: NO_RESULT_COLOR, seats: missing },
      ];
};
