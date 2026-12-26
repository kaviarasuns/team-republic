import { ringsOf, type SeatCollection, type SeatFeature } from "./boundaries.ts";

const METRES_PER_DEGREE = 111_320;
const SMALLEST_MARGIN = 200;
const MARGIN_SHARE_OF_SEAT_SIZE = 0.05;
const ROUGHEST_ACCURACY = 5_000;
const MOST_CHOICES = 5;

export interface Place {
  readonly longitude: number;
  readonly latitude: number;
  readonly accuracy: number;
}

export type Located =
  | { readonly kind: "seats"; readonly seats: ReadonlyArray<number>; readonly nearEdge: boolean }
  | { readonly kind: "imprecise" }
  | { readonly kind: "outside" };

interface Edge {
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
}

const edgesOf = (feature: SeatFeature): ReadonlyArray<Edge> =>
  ringsOf(feature).flatMap((ring) =>
    ring.flatMap((to, index): ReadonlyArray<Edge> => {
      const from = ring[index - 1];
      return from === undefined ? [] : [{ x1: from[0], y1: from[1], x2: to[0], y2: to[1] }];
    }),
  );

const metresPerDegreeEast = (latitude: number): number =>
  METRES_PER_DEGREE * Math.cos((latitude * Math.PI) / 180);

const distanceToEdge = ({ longitude, latitude }: Place, { x1, y1, x2, y2 }: Edge): number => {
  const perDegreeEast = metresPerDegreeEast(latitude);
  const x = (x1 - longitude) * perDegreeEast;
  const y = (y1 - latitude) * METRES_PER_DEGREE;
  const dx = (x2 - x1) * perDegreeEast;
  const dy = (y2 - y1) * METRES_PER_DEGREE;
  const length = dx * dx + dy * dy;
  const along = length === 0 ? 0 : Math.min(1, Math.max(0, -(x * dx + y * dy) / length));
  return Math.hypot(x + along * dx, y + along * dy);
};

const distanceToNearest = (place: Place, edges: ReadonlyArray<Edge>): number =>
  edges.reduce((least, edge) => Math.min(least, distanceToEdge(place, edge)), Infinity);

const isInside = ({ longitude, latitude }: Place, edges: ReadonlyArray<Edge>): boolean =>
  edges.reduce(
    (inside, { x1, y1, x2, y2 }) =>
      y1 > latitude !== y2 > latitude && longitude < x1 + ((latitude - y1) / (y2 - y1)) * (x2 - x1)
        ? !inside
        : inside,
    false,
  );

const borderMargin = (edges: ReadonlyArray<Edge>): number => {
  const squareDegrees = Math.abs(
    edges.reduce((sum, { x1, y1, x2, y2 }) => sum + (x1 * y2 - x2 * y1) / 2, 0),
  );
  const latitude = edges[0]?.y1 ?? 0;
  const size = Math.sqrt(squareDegrees * METRES_PER_DEGREE * metresPerDegreeEast(latitude));
  return Math.max(SMALLEST_MARGIN, MARGIN_SHARE_OF_SEAT_SIZE * size);
};

const edgesOfOneSeatOnly = (edges: ReadonlyArray<Edge>): ReadonlyArray<Edge> => {
  const once = new Map<string, Edge>();
  for (const edge of edges) {
    const key = [`${edge.x1},${edge.y1}`, `${edge.x2},${edge.y2}`].sort().join(" ");
    if (!once.delete(key)) once.set(key, edge);
  }
  return [...once.values()];
};

export const seatLocator = ({ features }: SeatCollection): ((place: Place) => Located) => {
  const seats = features.map((feature) => {
    const edges = edgesOf(feature);
    return { seat: feature.properties.seat, edges, margin: borderMargin(edges) };
  });
  const stateEdge = edgesOfOneSeatOnly(seats.flatMap(({ edges }) => edges));

  return (place) => {
    const near = seats
      .map(({ seat, edges, margin }) => ({
        seat,
        distance: isInside(place, edges) ? 0 : distanceToNearest(place, edges),
        reach: place.accuracy + margin,
      }))
      .filter(({ distance, reach }) => distance <= reach)
      .sort((a, b) => a.distance - b.distance);
    const [closest] = near;
    if (closest === undefined) return { kind: "outside" };
    if (place.accuracy > ROUGHEST_ACCURACY || near.length > MOST_CHOICES) {
      return { kind: "imprecise" };
    }
    return {
      kind: "seats",
      seats: near.map(({ seat }) => seat),
      nearEdge: distanceToNearest(place, stateEdge) <= closest.reach,
    };
  };
};
