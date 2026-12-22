/// <reference types="node" />
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import {
  type Camera,
  focusOn,
  panBy,
  type Point,
  type Size,
  toMapPoint,
  viewBoxOf,
  wholeMap,
  zoomAt,
} from "../src/map/camera";
import { type BoundaryFeature, projectSeats } from "../src/map/project-seats";
import { MAP_SIZE, SEAT_PATHS } from "../src/map/seat-shapes.gen";
import { seatAt, seatShapes } from "../src/map/seats";

const square = (ac: number, west: number, south: number): BoundaryFeature => ({
  properties: { ac },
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

  it("matches the committed shapes, so they cannot drift from the web map's boundaries", () => {
    const { features } = JSON.parse(
      readFileSync(new URL("../../web/public/maps/tn-ac-2008.geojson", import.meta.url), "utf8"),
    ) as { readonly features: ReadonlyArray<BoundaryFeature> };
    const { width, height, paths } = projectSeats(features);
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

describe("camera", () => {
  const map: Size = { width: 1000, height: 1400 };
  const view: Size = { width: 400, height: 500 };
  const start = wholeMap(map, view);
  const toScreen = (camera: Camera, point: Point): Point => ({
    x: (point.x - camera.x) * camera.scale + view.width / 2,
    y: (point.y - camera.y) * camera.scale + view.height / 2,
  });

  it("starts with the whole map centred inside the view", () => {
    expect([start.x, start.y]).toEqual([500, 700]);
    const corner = toScreen(start, { x: map.width, y: map.height });
    expect(corner.x).toBeLessThanOrEqual(view.width);
    expect(corner.y).toBeLessThanOrEqual(view.height);
    const [, , width, height] = viewBoxOf(start, view).split(" ").map(Number);
    expect(width! / height!).toBeCloseTo(view.width / view.height);
  });

  it("keeps the map point under the fingers in place while zooming", () => {
    const focal = { x: 220, y: 260 };
    const before = toMapPoint(start, view, focal);
    const zoomed = zoomAt(start, map, view, 8, focal);
    const after = toMapPoint(zoomed, view, focal);
    expect(zoomed.scale).toBeCloseTo(start.scale * 8);
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
  });

  it("does not zoom out past the whole map or in without limit", () => {
    expect(zoomAt(start, map, view, 0.1)).toEqual(start);
    expect(zoomAt(start, map, view, 1e6).scale).toBeCloseTo(start.scale * 40);
  });

  it("moves with the finger and stops at the map's edge", () => {
    const zoomed = zoomAt(start, map, view, 8);
    const moved = panBy(zoomed, map, view, 40, -20);
    expect(moved.x).toBeCloseTo(zoomed.x - 40 / zoomed.scale);
    expect(moved.y).toBeCloseTo(zoomed.y + 20 / zoomed.scale);
    const edge = toScreen(panBy(zoomed, map, view, 1e6, 1e6), { x: 0, y: 0 });
    expect(edge.x).toBeCloseTo(16);
    expect(edge.y).toBeCloseTo(16);
  });

  it("centres a picked seat and leaves its neighbours visible", () => {
    const camera = focusOn({ left: 600, top: 300, right: 640, bottom: 330 }, map, view);
    expect([camera.x, camera.y]).toEqual([620, 315]);
    expect(40 * camera.scale).toBeCloseTo(view.width * 0.35);
  });
});
