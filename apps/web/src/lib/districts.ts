import { localizedName, type Locale } from "@team-republic/client";
import type { District, DistrictSeat } from "@team-republic/contracts";
import { searchSeats } from "./puzzle.ts";

const ALSO_CALLED: Readonly<Record<string, ReadonlyArray<string>>> = {
  chennai: ["Madras"],
  coimbatore: ["Kovai", "கோவை"],
  dharmapuri: ["தர்மபுரி"],
  kancheepuram: ["Kanchi", "காஞ்சி"],
  kanniyakumari: ["Kanyakumari"],
  mayiladuthurai: ["Mayavaram", "மாயவரம்"],
  ramanathapuram: ["Ramnad"],
  ranipet: ["Ranipettai", "ராணிப்பேட்டை"],
  sivaganga: ["Sivagangai"],
  thanjavur: ["Tanjore", "Thanjai", "தஞ்சை"],
  "the-nilgiris": ["Neelagiri", "Ooty", "ஊட்டி", "உதகை"],
  thoothukudi: ["Tuticorin"],
  tiruchirappalli: ["Trichy", "திருச்சி"],
  tirunelveli: ["Nellai", "நெல்லை"],
};

export interface FoundDistrict {
  readonly district: District;
  readonly seats: ReadonlyArray<DistrictSeat>;
}

export const inNameOrder = (
  districts: ReadonlyArray<District>,
  locale: Locale,
): ReadonlyArray<District> => {
  const { compare } = new Intl.Collator(locale === "ta" ? "ta-IN" : "en-IN");
  const name = (district: District) => localizedName(district.name, locale) ?? "";
  return districts.toSorted((a, b) => compare(name(a), name(b)));
};

export const findDistricts = (
  districts: ReadonlyArray<District>,
  query: string,
): ReadonlyArray<FoundDistrict> => {
  const byName = searchSeats(
    districts.flatMap((district) => [
      { name: district.name, district: null, home: district },
      ...(ALSO_CALLED[district.slug] ?? []).map((other) => ({
        name: { en: other, ta: null },
        district: null,
        home: district,
      })),
    ]),
    query,
  ).map(({ home }) => home);
  const bySeat = searchSeats(
    districts.flatMap((district) =>
      district.seats.map((seat) => ({ name: seat.name, district: null, seat, home: district })),
    ),
    query,
  );
  const named = new Set(byName);
  return [...new Set([...byName, ...bySeat.map(({ home }) => home)])].map((district) => ({
    district,
    seats: named.has(district)
      ? []
      : bySeat.filter(({ home }) => home === district).map(({ seat }) => seat),
  }));
};
