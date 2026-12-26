import { localizedName, type Locale } from "@team-republic/client";
import {
  type ConstituencyId,
  type ConstituencyOutcome,
  type ConstituencySummary,
  districtSlug,
} from "@team-republic/contracts";

export type ReservationFilter = "all" | "SC" | "ST";

export type GroupKind = "district" | "letter";

export interface SeatGroup {
  readonly key: string;
  readonly label: string;
  readonly districtSlug: string | null;
  readonly seats: ReadonlyArray<ConstituencyOutcome>;
}

export const groupKind = (seats: ReadonlyArray<ConstituencyOutcome>): GroupKind =>
  seats.length > 0 && seats.every((seat) => seat.constituency.district !== null)
    ? "district"
    : "letter";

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

export const fileLetter = (name: string, locale: Locale): string => {
  const letter = Array.from(name.trim().replace(/^[^\p{L}\p{N}]+/u, ""))[0] ?? "#";
  return letter.toLocaleUpperCase(locale === "ta" ? "ta-IN" : "en-IN");
};

export const groupSeats = (
  seats: ReadonlyArray<ConstituencyOutcome>,
  kind: GroupKind,
  locale: Locale,
): ReadonlyArray<SeatGroup> => {
  const groups = new Map<string, SeatGroup & { readonly seats: ConstituencyOutcome[] }>();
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
        districtSlug: district.en === null ? null : districtSlug(district.en),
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
    const group = groups.get(letter) ?? {
      key: letter,
      label: letter,
      districtSlug: null,
      seats: [],
    };
    group.seats.push(seat);
    groups.set(letter, group);
  }
  return [...groups.values()].sort((a, b) => compare(a.label, b.label));
};

export const stepSeat = (
  order: ReadonlyArray<ConstituencyId>,
  current: ConstituencyId,
  delta: number,
): ConstituencyId | null => {
  const index = order.indexOf(current);
  if (index < 0) return null;
  return order[index + delta] ?? null;
};
