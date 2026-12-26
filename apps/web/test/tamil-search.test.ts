import { describe, expect, it } from "vitest";
import { matchesTamil } from "../src/lib/tamil-search.ts";

const stalin = {
  english: ["M. K. Stalin"],
  tamil: ["கொளத்தூர்"],
  party: { abbreviation: "DMK", name: "Dravida Munnetra Kazhagam" },
};
const admk = {
  english: [],
  party: { abbreviation: "ADMK", name: "All India Anna Dravida Munnetra Kazhagam" },
};
const oldCongress = {
  english: [],
  party: { abbreviation: "NCO", name: "INDIAN NATIONAL CONGRESS (ORGANISATION)" },
};

describe("matchesTamil", () => {
  it.each(["ஸ்டாலின்", "ஸ்டா", "மு.க. ஸ்டாலின்", "கொளத்தூர்", "திமுக", "தி.மு.க.", "திமுக ஸ்டாலின்", "திராவிட"])(
    "%s finds a person by name, place or party",
    (query) => {
      expect(matchesTamil(query, stalin)).toBe(true);
    },
  );

  it.each(["அதிமுக", "பழனிசாமி", "திமுக பழனிசாமி", "ஐயா"])("%s does not", (query) => {
    expect(matchesTamil(query, stalin)).toBe(false);
  });

  it("keeps a short name apart from longer ones that end with it", () => {
    expect(matchesTamil("திமுக", admk)).toBe(false);
    expect(matchesTamil("அதிமுக", admk)).toBe(true);
  });

  it("knows English words that Tamil spells its own way", () => {
    expect(matchesTamil("காங்கிரஸ்", oldCongress)).toBe(true);
  });
});
