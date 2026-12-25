import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

interface Shapes {
  readonly features: ReadonlyArray<{
    readonly properties: Readonly<Record<string, number>>;
    readonly geometry: { readonly type: string; readonly coordinates: unknown };
  }>;
}

type Ring = ReadonlyArray<readonly [number, number]>;

const read = (name: string) =>
  JSON.parse(readFileSync(new URL(`../public/maps/${name}`, import.meta.url), "utf8")) as Shapes;

const ringArea = (ring: Ring) =>
  Math.abs(
    ring.slice(1).reduce((sum, [x, y], index) => {
      const [px, py] = ring[index]!;
      return sum + (px * y - x * py) / 2;
    }, 0),
  );

const area = (shapes: Shapes) =>
  shapes.features
    .flatMap(({ geometry }) =>
      geometry.type === "Polygon"
        ? [geometry.coordinates as ReadonlyArray<Ring>]
        : (geometry.coordinates as ReadonlyArray<ReadonlyArray<Ring>>),
    )
    .reduce(
      (sum, [outer, ...holes]) =>
        sum + ringArea(outer!) - holes.reduce((inner, hole) => inner + ringArea(hole), 0),
      0,
    );

describe("boundary files", () => {
  it("number every seat once", () => {
    const numbers = (name: string, key: string) =>
      read(name)
        .features.map((feature) => feature.properties[key])
        .sort((a, b) => a! - b!);
    expect(numbers("tn-ac-2008.geojson", "ac")).toEqual(
      Array.from({ length: 234 }, (_, i) => i + 1),
    );
    expect(numbers("tn-pc-2008.geojson", "pc")).toEqual(
      Array.from({ length: 39 }, (_, i) => i + 1),
    );
  });

  it("cover the same land with both kinds of seat", () => {
    const ratio = area(read("tn-pc-2008.geojson")) / area(read("tn-ac-2008.geojson"));
    expect(ratio).toBeCloseTo(1, 3);
  });
});
