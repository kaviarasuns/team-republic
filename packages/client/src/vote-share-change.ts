import type { Election, PartySeatResult, SeatVoteShareChange } from "@team-republic/contracts";
import { isOnMap, type LegendRow } from "./election-map.ts";
import { formatPercent, formatPoints, labels, type Locale } from "./i18n.ts";

export type ComparedSeat = SeatVoteShareChange & { readonly change: number };

export interface ComparedYears {
  readonly current: number;
  readonly previous: number;
}

export const CHANGE_EDGES = [1, 5, 15] as const;

export const GAIN_COLORS = ["#cbbfe6", "#8f79c4", "#4f2f94"] as const;

export const LOSS_COLORS = ["#f5cd92", "#cf8527", "#824200"] as const;

export const LITTLE_CHANGE_COLOR = "#ecebe6";

export const NOT_CONTESTED_COLOR = "#a8a7a0";

export const NO_COMPARISON_COLOR = "#5e5d58";

export const hasEarlierMapElection = (
  elections: ReadonlyArray<Election>,
  election: Election,
): boolean =>
  isOnMap(election) &&
  elections.some(
    (earlier) =>
      earlier.house === election.house && isOnMap(earlier) && earlier.year < election.year,
  );

type SeatStatus = "compared" | "neither" | "not_now" | "not_before" | "none_now" | "none_before";

const seatStatus = ({ current, previous }: SeatVoteShareChange): SeatStatus => {
  if (current.status === "no_result") return "none_now";
  if (previous.status === "no_result") return "none_before";
  if (current.status === "contested") {
    return previous.status === "contested" ? "compared" : "not_before";
  }
  return previous.status === "contested" ? "not_now" : "neither";
};

const changeSize = (change: number): number =>
  CHANGE_EDGES.filter((edge) => Math.abs(change) >= edge).length;

const signedSize = (change: number): number =>
  change < 0 ? -changeSize(change) : changeSize(change);

const sizeColor = (size: number): string =>
  (size > 0 ? GAIN_COLORS[size - 1] : LOSS_COLORS[-size - 1]) ?? LITTLE_CHANGE_COLOR;

export const changeColor = (seat: SeatVoteShareChange): string => {
  if (seat.change !== null) return sizeColor(signedSize(seat.change));
  const status = seatStatus(seat);
  return status === "none_now" || status === "none_before"
    ? NO_COMPARISON_COLOR
    : NOT_CONTESTED_COLOR;
};

const sizeLabel = (size: number, locale: Locale): string => {
  const L = labels[locale];
  const from = CHANGE_EDGES[Math.abs(size) - 1];
  const to = CHANGE_EDGES[Math.abs(size)];
  if (from === undefined) return L.changeUnder(CHANGE_EDGES[0]);
  const sign = size > 0 ? "+" : "−";
  return to === undefined
    ? L.changeOrMore(`${sign}${from}`)
    : L.changeBetween(`${sign}${from}`, `${sign}${to}`);
};

export const missingChangeText = (
  seat: SeatVoteShareChange,
  years: ComparedYears,
  locale: Locale,
): string | null => {
  const L = labels[locale];
  switch (seatStatus(seat)) {
    case "compared":
      return null;
    case "neither":
      return L.didNotContestEither(years.previous, years.current);
    case "not_now":
      return L.didNotContest(years.current);
    case "not_before":
      return L.didNotContest(years.previous);
    case "none_now":
      return L.noResultIn(years.current);
    case "none_before":
      return L.noResultIn(years.previous);
  }
};

export const changeLegend = (
  seats: ReadonlyArray<SeatVoteShareChange>,
  years: ComparedYears,
  locale: Locale,
): ReadonlyArray<LegendRow> => {
  const largest = CHANGE_EDGES.length;
  const sizes = Array.from({ length: largest * 2 + 1 }, (_, index) => largest - index);
  const scale = sizes.map((size) => ({
    key: `size-${size}`,
    label: sizeLabel(size, locale),
    color: sizeColor(size),
    seats: seats.filter((seat) => seat.change !== null && signedSize(seat.change) === size).length,
  }));
  const missing = new Map<string, LegendRow>();
  for (const seat of seats) {
    const label = missingChangeText(seat, years, locale);
    if (label === null) continue;
    const row = missing.get(label) ?? { key: label, label, color: changeColor(seat), seats: 0 };
    missing.set(label, { ...row, seats: row.seats + 1 });
  }
  return [
    ...scale,
    ...[...missing.values()].sort(
      (a, b) =>
        Number(a.color === NO_COMPARISON_COLOR) - Number(b.color === NO_COMPARISON_COLOR) ||
        b.seats - a.seats,
    ),
  ];
};

const isCompared = (seat: SeatVoteShareChange): seat is ComparedSeat => seat.change !== null;

export const comparedSeats = (
  seats: ReadonlyArray<SeatVoteShareChange>,
): ReadonlyArray<ComparedSeat> => seats.filter(isCompared);

export const BIGGEST_CHANGES_SHOWN = 5;

export const biggestChanges = (seats: ReadonlyArray<SeatVoteShareChange>) => {
  const compared = comparedSeats(seats);
  const byNumber = (a: ComparedSeat, b: ComparedSeat) =>
    a.constituency.number - b.constituency.number;
  return {
    gains: compared
      .filter((seat) => seat.change > 0)
      .sort((a, b) => b.change - a.change || byNumber(a, b))
      .slice(0, BIGGEST_CHANGES_SHOWN),
    losses: compared
      .filter((seat) => seat.change < 0)
      .sort((a, b) => a.change - b.change || byNumber(a, b))
      .slice(0, BIGGEST_CHANGES_SHOWN),
  };
};

export const partyResultText = (result: PartySeatResult, year: number, locale: Locale): string => {
  switch (result.status) {
    case "contested":
      return formatPercent(result.voteShare, locale);
    case "not_contested":
      return labels[locale].didNotContest(year);
    case "no_result":
      return labels[locale].noResultIn(year);
  }
};

export const changeText = (change: number, locale: Locale): string =>
  labels[locale].points(formatPoints(change, locale));
