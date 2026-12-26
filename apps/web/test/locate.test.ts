import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import {
  loadBoundaries,
  type Position,
  ringsOf,
  type SeatCollection,
  type SeatFeature,
} from "../src/lib/boundaries.ts";
import { seatLocator } from "../src/lib/locate.ts";

const load = async (house: "assembly" | "lok_sabha") => {
  vi.stubGlobal("fetch", (url: string) =>
    Promise.resolve(new Response(readFileSync(new URL(`../public${url}`, import.meta.url)))),
  );
  return loadBoundaries(house);
};

const shapes = await load("assembly");
const lokSabhaShapes = await load("lok_sabha");

const locate = seatLocator(shapes);

const at = (latitude: number, longitude: number, accuracy = 20) =>
  locate({ latitude, longitude, accuracy });

const square = (seat: number, west: number, ...holes: Position[][]): SeatFeature => ({
  type: "Feature",
  properties: { seat, lokSabhaSeat: 1 },
  geometry: {
    type: "Polygon",
    coordinates: [
      [
        [west, 10],
        [west, 10.2],
        [west + 0.2, 10.2],
        [west + 0.2, 10],
        [west, 10],
      ],
      ...holes,
    ],
  },
});

const collection = (...features: SeatFeature[]): SeatCollection => ({
  type: "FeatureCollection",
  features,
});

const insidePoints = (feature: SeatFeature): ReadonlyArray<Position> => {
  const rings = ringsOf(feature);
  const latitudes = rings.flat().map(([, latitude]) => latitude);
  const south = Math.min(...latitudes);
  const height = Math.max(...latitudes) - south;
  return Array.from({ length: 25 }, (_, step) => south + (height * (step + 0.5)) / 25).flatMap(
    (latitude) => {
      const crossings = rings
        .flatMap((ring) =>
          ring.slice(1).flatMap(([x2, y2], index) => {
            const [x1, y1] = ring[index]!;
            return Math.min(y1, y2) <= latitude && latitude < Math.max(y1, y2)
              ? [x1 + ((latitude - y1) / (y2 - y1)) * (x2 - x1)]
              : [];
          }),
        )
        .sort((a, b) => a - b);
      return crossings.flatMap((west, index): Position[] => {
        const east = crossings[index + 1];
        return index % 2 === 1 || east === undefined || east - west < 1e-6
          ? []
          : [0.1, 0.5, 0.9].map((share) => [west + (east - west) * share, latitude]);
      });
    },
  );
};

describe("seatLocator", () => {
  it.each([
    ["Kapaleeshwarar temple, Mylapore", 13.0337, 80.2699, 25],
    ["Meenakshi temple, Madurai", 9.9195, 78.1193, 192],
    ["Ranganathaswamy temple, Srirangam", 10.8624, 78.6906, 139],
    ["Brihadisvara temple, Thanjavur", 10.7828, 79.1318, 174],
    ["Ramanathaswamy temple, Rameswaram", 9.2881, 79.3174, 211],
    ["Botanical garden, Ooty", 11.4186, 76.7113, 108],
  ])("finds %s", (_place, latitude, longitude, seat) => {
    const located = at(latitude, longitude);
    expect(located.kind === "seats" ? located.seats : []).toContain(seat);
  });

  it("puts the seat drawn around a point first, for points all over every seat", () => {
    const wrong = shapes.features.flatMap((feature) => {
      const points = insidePoints(feature);
      expect(points.length).toBeGreaterThan(50);
      return points.filter(([longitude, latitude]) => {
        const located = at(latitude, longitude);
        return located.kind !== "seats" || located.seats[0] !== feature.properties.seat;
      });
    });
    expect(wrong).toEqual([]);
  }, 30_000);

  it.each([
    ["the Bay of Bengal", 12.5, 81],
    ["Bengaluru", 12.9716, 77.5946],
    ["Thiruvananthapuram", 8.5241, 76.9366],
    ["Karaikal, Puducherry", 10.925, 79.83],
    ["a point with its coordinates swapped", 80.27, 13.03],
  ])("finds no seat in %s", (_place, latitude, longitude) => {
    expect(at(latitude, longitude)).toEqual({ kind: "outside" });
  });

  it("says when a point is near the edge of the state", () => {
    expect(at(13.0395, 80.2825)).toMatchObject({ nearEdge: true });
    expect(at(10.8624, 78.6906)).toMatchObject({ nearEdge: false });
  });

  it("offers the neighbour near a shared border, and only there", () => {
    const inPair = seatLocator(collection(square(1, 78), square(2, 78.2)));
    const seats = (longitude: number, accuracy: number) =>
      inPair({ latitude: 10.1, longitude, accuracy });
    expect(seats(78.1, 20)).toEqual({ kind: "seats", seats: [1], nearEdge: false });
    expect(seats(78.195, 20)).toEqual({ kind: "seats", seats: [1, 2], nearEdge: false });
    expect(seats(78.205, 20)).toEqual({ kind: "seats", seats: [2, 1], nearEdge: false });
    expect(seats(78.17, 20)).toMatchObject({ seats: [1] });
    expect(seats(78.17, 3_000)).toMatchObject({ seats: [1, 2] });
  });

  it("does not put a point in a hole inside the seat around it", () => {
    const hole: Position[] = [
      [78.05, 10.05],
      [78.15, 10.05],
      [78.15, 10.15],
      [78.05, 10.15],
      [78.05, 10.05],
    ];
    const place = { latitude: 10.1, longitude: 78.1, accuracy: 20 };
    expect(seatLocator(collection(square(1, 78, hole)))(place)).toEqual({ kind: "outside" });
  });

  it("does not guess from a rough location", () => {
    expect(at(13.0337, 80.2699, 25_000)).toEqual({ kind: "imprecise" });
    expect(at(13.0418, 80.2341, 4_000)).toEqual({ kind: "imprecise" });
  });
});

describe("the Lok Sabha seat of an Assembly seat", () => {
  it("is the one drawn around it", () => {
    const inLokSabha = seatLocator(lokSabhaShapes);
    const wrong = shapes.features.filter((feature) => {
      const points = insidePoints(feature);
      const [longitude, latitude] = points[Math.floor(points.length / 2)]!;
      const around = inLokSabha({ longitude, latitude, accuracy: 0 });
      return around.kind !== "seats" || around.seats[0] !== feature.properties.lokSabhaSeat;
    });
    expect(wrong.map(({ properties }) => properties)).toEqual([]);
  });
});
