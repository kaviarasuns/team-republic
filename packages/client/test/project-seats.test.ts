import { describe, expect, it } from "vitest";
import { projectSeats, type SeatBoundary } from "../src/index.ts";

const square = (seat: number, west: number, south: number): SeatBoundary => ({
  seat,
  geometry: {
    type: "Polygon",
    coordinates: [
      [
        [west, south],
        [west + 1, south],
        [west + 1, south + 1],
        [west, south + 1],
        [west, south],
      ],
    ],
  },
});

describe("projectSeats", () => {
  it("puts north at the top and west at the left, sharing edges between neighbours", () => {
    const { width, paths } = projectSeats([square(2, 1, 0), square(1, 0, 0)]);
    expect(width).toBe(1000);
    expect([...paths]).toEqual([
      [1, "M0 500.03L500 500.03L500 0L0 0Z"],
      [2, "M500 500.03L1000 500.03L1000 0L500 0Z"],
    ]);
  });
});
