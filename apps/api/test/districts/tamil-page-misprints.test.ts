import { describe, expect, it } from "@effect/vitest";
import type { AcListRow } from "../../src/districts/parse-ac-list.ts";
import { correctTamilPage } from "../../src/districts/tamil-page-misprints.ts";

const row = (fields: Partial<AcListRow>): AcListRow => ({
  serial: 1,
  districtNumber: 1,
  districtName: "வடபுலம்",
  acNumber: 1,
  acName: "ஆல்பா",
  electors: { male: 1, female: 1, thirdGender: 0, total: 2 },
  ...fields,
});

describe("correctTamilPage", () => {
  it("corrects the listed names and leaves the others as printed", () => {
    const rows = correctTamilPage([
      row({}),
      row({ districtNumber: 8, districtName: "செஞ்சி", acNumber: 70, acName: "Gingee" }),
    ]);
    expect(rows.map((entry) => [entry.districtName, entry.acName])).toEqual([
      ["வடபுலம்", "ஆல்பா"],
      ["விழுப்புரம்", "செஞ்சி"],
    ]);
  });

  it("stops when the page no longer prints the misprint", () => {
    expect(() => correctTamilPage([row({ districtNumber: 8, districtName: "விழுப்புரம்" })])).toThrow(
      /where the misprint "செஞ்சி" is listed/,
    );
  });
});
