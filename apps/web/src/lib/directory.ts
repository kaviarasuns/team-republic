import { localizedName, type Locale } from "@team-republic/client";
import type {
  ConstituencyId,
  ConstituencyOutcome,
  ConstituencySummary,
} from "@team-republic/contracts";

/** Which reserved seats the list shows. General seats only appear under "all". */
export type ReservationFilter = "all" | "SC" | "ST";

/**
 * How the list is grouped: by district when every seat has one, otherwise by
 * the first letter of the name. The ECI files carry no district, so letters
 * are the fallback until a district source is chosen.
 */
export type GroupKind = "district" | "letter";

export interface SeatGroup {
  /** Stable across locales, used for element ids. */
  readonly key: string;
  readonly label: string;
  readonly seats: ReadonlyArray<ConstituencyOutcome>;
}

export const groupKind = (seats: ReadonlyArray<ConstituencyOutcome>): GroupKind =>
  seats.length > 0 && seats.every((seat) => seat.constituency.district !== null)
    ? "district"
    : "letter";

/** Matches a search on the AC number (from its start), or on the name in either language. */
export const matchesQuery = (
  constituency: ConstituencySummary,
  query: string,
  locale: Locale,
): boolean => {
  if (query === "") return true;
  if (/^\d+$/.test(query)) return String(constituency.number).startsWith(query);
  const names = [
    constituency.name.en,
    constituency.name.ta,
    localizedName(constituency.name, locale),
    constituency.district?.en ?? null,
    constituency.district?.ta ?? null,
  ];
  return names.some((name) => name !== null && name.toLowerCase().includes(query));
};

export const filterSeats = (
  seats: ReadonlyArray<ConstituencyOutcome>,
  query: string,
  reservation: ReservationFilter,
  locale: Locale,
): ReadonlyArray<ConstituencyOutcome> =>
  seats.filter(
    (seat) =>
      (reservation === "all" || seat.constituency.reservation === reservation) &&
      matchesQuery(seat.constituency, query, locale),
  );

const collator = (locale: Locale) => new Intl.Collator(locale === "ta" ? "ta-IN" : "en-IN");

/**
 * The letter a name is filed under: the first letter, upper-cased. A Tamil
 * letter is filed under its base letter without the vowel sign ("கா" under
 * "க"), the way Tamil indexes are read.
 */
export const fileLetter = (name: string, locale: Locale): string => {
  const letter = Array.from(name.trim().replace(/^[^\p{L}\p{N}]+/u, ""))[0] ?? "#";
  return letter.toLocaleUpperCase(locale === "ta" ? "ta-IN" : "en-IN");
};

/**
 * Groups seats for the directory. Districts keep the order of their lowest AC
 * number (roughly north to south) with seats in AC order; letters are sorted
 * alphabetically with seats by name.
 */
export const groupSeats = (
  seats: ReadonlyArray<ConstituencyOutcome>,
  kind: GroupKind,
  locale: Locale,
): ReadonlyArray<SeatGroup> => {
  const groups = new Map<string, { key: string; label: string; seats: ConstituencyOutcome[] }>();
  const name = (seat: ConstituencyOutcome) => localizedName(seat.constituency.name, locale) ?? "";

  if (kind === "district") {
    const byNumber = [...seats].sort((a, b) => a.constituency.number - b.constituency.number);
    for (const seat of byNumber) {
      const district = seat.constituency.district;
      if (district === null) continue;
      const key = district.en ?? district.ta ?? "";
      const group = groups.get(key) ?? {
        key,
        label: localizedName(district, locale) ?? key,
        seats: [],
      };
      group.seats.push(seat);
      groups.set(key, group);
    }
    return [...groups.values()];
  }

  const compare = collator(locale).compare;
  const byName = [...seats].sort((a, b) => compare(name(a), name(b)));
  for (const seat of byName) {
    const letter = fileLetter(name(seat), locale);
    const group = groups.get(letter) ?? { key: letter, label: letter, seats: [] };
    group.seats.push(seat);
    groups.set(letter, group);
  }
  return [...groups.values()].sort((a, b) => compare(a.label, b.label));
};

/**
 * The seat `delta` places away from `current` in `order`, or null at either
 * end or when `current` is not in the list.
 */
export const stepSeat = (
  order: ReadonlyArray<ConstituencyId>,
  current: ConstituencyId,
  delta: number,
): ConstituencyId | null => {
  const index = order.indexOf(current);
  if (index < 0) return null;
  return order[index + delta] ?? null;
};
