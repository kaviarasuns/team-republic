import { describe, expect, it } from "vitest";
import { parseSeatNumber } from "../src/lib/my-seat.ts";

describe("parseSeatNumber", () => {
  it.each([
    ["25", 25],
    ["234", 234],
    [null, null],
    ["", null],
    ["0", null],
    ["-3", null],
    ["2.5", null],
    ["5f0c9a4e-0000-4000-8000-000000000000", null],
  ])("reads %j as %j", (stored, seat) => {
    expect(parseSeatNumber(stored)).toBe(seat);
  });
});
