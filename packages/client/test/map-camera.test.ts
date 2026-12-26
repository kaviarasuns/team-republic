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
} from "../src/index.ts";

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
