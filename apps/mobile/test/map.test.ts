/// <reference types="node" />
import { projectSeats, type SeatBoundary } from "@team-republic/client";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { MAP_SIZE, SEAT_PATHS } from "../src/map/seat-shapes.gen";
import { seatAt, seatShapes } from "../src/map/seats";

describe("seat shapes", () => {
  it("matches the committed shapes, so they cannot drift from the web map's boundaries", () => {
    const { features } = JSON.parse(
      readFileSync(new URL("../../web/public/maps/tn-ac-2008.geojson", import.meta.url), "utf8"),
    ) as {
      readonly features: ReadonlyArray<{
        readonly properties: { readonly ac: number };
        readonly geometry: SeatBoundary["geometry"];
      }>;
    };
    const { width, height, paths } = projectSeats(
      features.map(({ properties, geometry }) => ({ seat: properties.ac, geometry })),
    );
    expect({ width, height }).toEqual(MAP_SIZE);
    expect(Object.fromEntries(paths)).toEqual(SEAT_PATHS);
  });
});

describe("seatAt", () => {
  const seats = seatShapes({
    1: "M0 0L10 0L10 10L0 10Z",
    2: "M10 0L20 0L20 10L10 0Z",
    3: "M30 0L40 0L40 10L30 10ZM50 0L60 0L60 10L50 10Z",
  });

  it("finds the seat under a point, including a seat's detached part", () => {
    expect(seatAt(seats, { x: 5, y: 5 })).toBe(1);
    expect(seatAt(seats, { x: 35, y: 5 })).toBe(3);
    expect(seatAt(seats, { x: 55, y: 5 })).toBe(3);
  });

  it("finds nothing outside every seat, even inside a seat's bounding box", () => {
    expect(seatAt(seats, { x: 45, y: 5 })).toBeNull();
    expect(seatAt(seats, { x: 11, y: 9 })).toBeNull();
  });
});
