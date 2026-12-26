import type { SeatFeature } from "./boundaries.ts";

export type Point = readonly [number, number];

const EARTH_RADIUS_KM = 6371.0088;
const KM_PER_DEGREE = (EARTH_RADIUS_KM * Math.PI) / 180;

export const DIRECTIONS = ["n", "ne", "e", "se", "s", "sw", "w", "nw"] as const;

export type Direction = (typeof DIRECTIONS)[number];

const radians = (degrees: number): number => (degrees * Math.PI) / 180;

const polygons = ({ geometry }: SeatFeature) =>
  geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;

const ringMoments = (ring: ReadonlyArray<Point>, [originX, originY]: Point) => {
  let area = 0;
  let momentX = 0;
  let momentY = 0;
  ring.forEach(([lng, lat], index) => {
    const [nextLng, nextLat] = ring[index + 1] ?? [lng, lat];
    const [x, y, nextX, nextY] = [
      lng - originX,
      lat - originY,
      nextLng - originX,
      nextLat - originY,
    ];
    const cross = x * nextY - nextX * y;
    area += cross / 2;
    momentX += ((x + nextX) * cross) / 6;
    momentY += ((y + nextY) * cross) / 6;
  });
  const sign = Math.sign(area);
  return { area: area * sign, momentX: momentX * sign, momentY: momentY * sign };
};

export const seatCentre = (feature: SeatFeature): Point => {
  const origin = polygons(feature)[0]?.[0]?.[0] ?? [0, 0];
  let area = 0;
  let momentX = 0;
  let momentY = 0;
  for (const rings of polygons(feature)) {
    rings.forEach((ring, index) => {
      const sign = index === 0 ? 1 : -1;
      const moments = ringMoments(ring, origin);
      area += sign * moments.area;
      momentX += sign * moments.momentX;
      momentY += sign * moments.momentY;
    });
  }
  return [origin[0] + momentX / area, origin[1] + momentY / area];
};

export const distanceKm = ([lngA, latA]: Point, [lngB, latB]: Point): number => {
  const [a, b] = [radians(latA), radians(latB)];
  const haversine =
    Math.sin((b - a) / 2) ** 2 +
    Math.cos(a) * Math.cos(b) * Math.sin(radians(lngB - lngA) / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(haversine));
};

export const directionTo = ([lngA, latA]: Point, [lngB, latB]: Point): Direction => {
  const [a, b, turn] = [radians(latA), radians(latB), radians(lngB - lngA)];
  const bearing = Math.atan2(
    Math.sin(turn) * Math.cos(b),
    Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(turn),
  );
  return DIRECTIONS.at(Math.round(bearing / (Math.PI / 4))) ?? "n";
};

export interface Frame {
  readonly width: number;
  readonly height: number;
  readonly padding: number;
}

export interface Projection {
  readonly project: (point: Point) => Point;
  readonly unitsPerKm: number;
  readonly widthKm: number;
  readonly heightKm: number;
}

export const fitFrame = (
  features: ReadonlyArray<SeatFeature>,
  { width, height, padding }: Frame,
): Projection => {
  const points = features.flatMap((feature) => polygons(feature).flat(2));
  const lngs = points.map(([lng]) => lng);
  const lats = points.map(([, lat]) => lat);
  const [west, east] = [Math.min(...lngs), Math.max(...lngs)];
  const [south, north] = [Math.min(...lats), Math.max(...lats)];
  const middle: Point = [(west + east) / 2, (south + north) / 2];
  const kmPerLng = KM_PER_DEGREE * Math.cos(radians(middle[1]));
  const widthKm = (east - west) * kmPerLng;
  const heightKm = (north - south) * KM_PER_DEGREE;
  const unitsPerKm = Math.min((width - 2 * padding) / widthKm, (height - 2 * padding) / heightKm);
  return {
    project: ([lng, lat]) => [
      width / 2 + (lng - middle[0]) * kmPerLng * unitsPerKm,
      height / 2 - (lat - middle[1]) * KM_PER_DEGREE * unitsPerKm,
    ],
    unitsPerKm,
    widthKm,
    heightKm,
  };
};

export const seatPath = (feature: SeatFeature, { project }: Projection): string =>
  polygons(feature)
    .flat()
    .map((ring) => {
      const corners = ring.slice(0, -1).map((point) => project(point).map((n) => n.toFixed(1)));
      return `M${corners.join("L")}Z`;
    })
    .join("");

const SCALE_STEPS = [1, 2, 5, 10, 20, 50] as const;

export const scaleBarKm = (unitsPerKm: number, longest: number): number =>
  SCALE_STEPS.findLast((km) => km * unitsPerKm <= longest) ?? SCALE_STEPS[0];

export const spreadApart = (
  points: ReadonlyArray<Point>,
  gap: number,
  { width, height }: Pick<Frame, "width" | "height">,
): ReadonlyArray<Point> => {
  const inside = (value: number, size: number) =>
    Math.min(Math.max(value, gap / 2), size - gap / 2);
  const placed = points.map(([x, y]) => ({ x: inside(x, width), y: inside(y, height) }));
  for (let round = 0; round < 100; round += 1) {
    placed.forEach((a, index) => {
      placed.slice(index + 1).forEach((b) => {
        const distance = Math.hypot(b.x - a.x, b.y - a.y);
        if (distance >= gap) return;
        const angle = distance === 0 ? index : Math.atan2(b.y - a.y, b.x - a.x);
        const pushX = (Math.cos(angle) * (gap - distance)) / 2;
        const pushY = (Math.sin(angle) * (gap - distance)) / 2;
        a.x = inside(a.x - pushX, width);
        a.y = inside(a.y - pushY, height);
        b.x = inside(b.x + pushX, width);
        b.y = inside(b.y + pushY, height);
      });
    });
  }
  return placed.map(({ x, y }) => [x, y]);
};
