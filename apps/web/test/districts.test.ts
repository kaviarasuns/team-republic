import type { District } from "@team-republic/contracts";
import { districtSlug } from "@team-republic/contracts";
import { describe, expect, it } from "vitest";
import { findDistricts, inNameOrder } from "../src/lib/districts.ts";

const district = (
  en: string,
  ta: string,
  seats: ReadonlyArray<readonly [string, string]>,
): District => ({
  slug: districtSlug(en),
  name: { en, ta },
  seats: seats.map(([seatEn, seatTa], index) => ({
    number: index + 1,
    name: { en: seatEn, ta: seatTa },
    reservation: "GEN",
  })),
});

const districts = [
  district("Tiruchirappalli", "திருச்சிராப்பள்ளி", [["Srirangam", "திருவரங்கம்"]]),
  district("Erode", "ஈரோடு", [
    ["Erode (East)", "ஈரோடு (கிழக்கு)"],
    ["Bhavani", "பவானி"],
    ["Bhavanisagar", "பவானிசாகர்"],
  ]),
  district("The Nilgiris", "நீலகிரி", [["Coonoor", "குன்னூர்"]]),
];

const find = (query: string) =>
  findDistricts(districts, query).map((found) => [
    found.district.slug,
    found.seats.map(({ name }) => name.en),
  ]);

describe("districtSlug", () => {
  it("makes a readable address, and leaves one as it is", () => {
    expect(districtSlug("The Nilgiris")).toBe("the-nilgiris");
    expect(districtSlug("the-nilgiris")).toBe("the-nilgiris");
  });
});

describe("findDistricts", () => {
  it("shows every district before anything is typed", () => {
    expect(find("").map(([slug]) => slug)).toEqual(["tiruchirappalli", "erode", "the-nilgiris"]);
  });

  it("finds a district in English, in Tamil, and by a common other name or spelling", () => {
    expect(find("erod")).toEqual([["erode", []]]);
    expect(find("ஈரோடு")).toEqual([["erode", []]]);
    expect(find("Trichy")).toEqual([["tiruchirappalli", []]]);
    expect(find("Thiruchirapalli")).toEqual([["tiruchirappalli", []]]);
    expect(find("ஊட்டி")).toEqual([["the-nilgiris", []]]);
  });

  it("finds a district by its constituencies and names the ones that match", () => {
    expect(find("bhavani")).toEqual([["erode", ["Bhavani", "Bhavanisagar"]]]);
    expect(find("குன்னூர்")).toEqual([["the-nilgiris", ["Coonoor"]]]);
    expect(find("nowhere")).toEqual([]);
  });
});

describe("inNameOrder", () => {
  it("follows the alphabet of the language shown", () => {
    const names = (locale: "en" | "ta") => inNameOrder(districts, locale).map(({ slug }) => slug);
    expect(names("en")).toEqual(["erode", "the-nilgiris", "tiruchirappalli"]);
    expect(names("ta")).toEqual(["erode", "tiruchirappalli", "the-nilgiris"]);
  });
});
