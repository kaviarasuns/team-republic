import { describe, expect, it } from "@effect/vitest";
import { tamilSeatName } from "../../src/districts/tamil-seat-name.ts";

describe("tamilSeatName", () => {
  it.each([
    ["பொன்னேரி (தனி)", "பொன்னேரி"],
    ["ஏற்காடு (ப.கு.)", "ஏற்காடு"],
    ["சேந்தமங்கலம் (ST)", "சேந்தமங்கலம்"],
    ["சேலம் (மேற்கு)", "சேலம் (மேற்கு)"],
  ])("shows %s as %s", (printed, shown) => {
    expect(tamilSeatName(printed)).toBe(shown);
  });
});
