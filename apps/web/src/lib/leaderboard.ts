import { labels, localizedName, type Locale } from "@team-republic/client";
import {
  type ConstituencyOutcome,
  isTamil,
  type LocalizedName,
  type Party,
} from "@team-republic/contracts";
import { matchesQuery } from "./directory.ts";
import { matchesTamil } from "./tamil-search.ts";

export const MEASURES = ["votes", "share", "lead", "margin"] as const;

export type Measure = (typeof MEASURES)[number];

export type Order = "desc" | "asc";

export type WonSeat = ConstituencyOutcome & {
  readonly winner: NonNullable<ConstituencyOutcome["winner"]>;
};

export interface RankedMla {
  readonly place: number | null;
  readonly seat: WonSeat;
}

const measured = ({ winner, margin, totalVotes }: WonSeat, measure: Measure): number | null => {
  switch (measure) {
    case "votes":
      return winner.totalVotes;
    case "share":
      return totalVotes === 0 ? null : winner.totalVotes / totalVotes;
    case "lead":
      return margin;
    case "margin":
      return margin === null || totalVotes === 0 ? null : margin / totalVotes;
  }
};

export const wonSeats = (outcomes: ReadonlyArray<ConstituencyOutcome>): ReadonlyArray<WonSeat> =>
  outcomes.filter((outcome): outcome is WonSeat => outcome.winner !== null);

export const rankMlas = (
  seats: ReadonlyArray<WonSeat>,
  measure: Measure,
  order: Order,
): ReadonlyArray<RankedMla> => {
  const direction = order === "asc" ? 1 : -1;
  const byNumber = seats.toSorted((a, b) => a.constituency.number - b.constituency.number);
  const known = byNumber
    .flatMap((seat) => {
      const value = measured(seat, measure);
      return value === null ? [] : [{ seat, value }];
    })
    .sort((a, b) => direction * (a.value - b.value));
  let place = 0;
  const ranked = known.map(({ seat, value }, index) => {
    if (value !== known[index - 1]?.value) place = index + 1;
    return { place, seat };
  });
  const unknown = byNumber.filter((seat) => measured(seat, measure) === null);
  return [...ranked, ...unknown.map((seat) => ({ place: null, seat }))];
};

export const matchesMla = (seat: WonSeat, query: string, locale: Locale): boolean => {
  const { name, party } = seat.winner;
  const { name: place, district } = seat.constituency;
  return (
    matchesQuery(seat.constituency, query, locale) ||
    matchesPerson(name, party, query, locale, [place.ta, district?.ta ?? null])
  );
};

const independentInTamil = [labels.ta.independent, labels.ta.independentShort];

export const matchesPerson = (
  name: LocalizedName,
  party: Party | null,
  query: string,
  locale: Locale,
  tamilPlaces: ReadonlyArray<string | null> = [],
): boolean => {
  if (isTamil(query)) {
    return matchesTamil(query, {
      english: [name.en],
      tamil: [name.ta, ...tamilPlaces, ...(party === null ? independentInTamil : [])],
      party: party && { abbreviation: party.abbreviation, name: party.name.en },
    });
  }
  const texts =
    party === null
      ? [labels[locale].independent, labels[locale].independentShort]
      : [party.abbreviation, party.name.en, party.name.ta];
  return [localizedName(name, locale), name.en, name.ta, ...texts].some(
    (text) => text !== null && text.toLowerCase().includes(query),
  );
};
