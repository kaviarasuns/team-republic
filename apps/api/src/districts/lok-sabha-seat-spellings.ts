import { ingestFail } from "../ingest/errors.ts";
import type { LokSabhaSeatEntry } from "./parse-lok-sabha-seats.ts";

export const LOK_SABHA_SEAT_SPELLINGS = [
  { number: 5, printed: "ஸ்ரீபெரும்புதூர்", used: "ஸ்ரீபெரும்பதூர்" },
  { number: 10, printed: "தர்மபுரி", used: "தருமபுரி" },
  { number: 31, printed: "சிவகங்கா", used: "சிவகங்கை" },
] as const;

export interface PlaceName {
  readonly en: string;
  readonly ta: string;
}

export const withSiteSpellings = (
  entries: ReadonlyArray<LokSabhaSeatEntry>,
  places: ReadonlyArray<PlaceName>,
): ReadonlyArray<LokSabhaSeatEntry> => {
  const byEnglishName = new Map(places.map((place) => [place.en.toLowerCase(), place.ta]));
  return entries.map((entry) => {
    const spelling = LOK_SABHA_SEAT_SPELLINGS.find((listed) => listed.number === entry.number);
    if (spelling !== undefined && spelling.printed !== entry.nameTa) {
      ingestFail(
        `Lok Sabha seat ${entry.number}: the Tamil page prints "${entry.nameTa}" where "${spelling.printed}" is listed`,
      );
    }
    const nameTa = spelling?.used ?? entry.nameTa;
    const place = byEnglishName.get(entry.nameEn.toLowerCase());
    if (place !== undefined && place !== nameTa) {
      ingestFail(
        `${entry.nameEn} is "${nameTa}" as Lok Sabha seat ${entry.number} and "${place}" as an Assembly seat or district`,
      );
    }
    return { ...entry, nameTa };
  });
};
