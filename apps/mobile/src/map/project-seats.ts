type Position = readonly [number, number];

export interface BoundaryFeature {
  readonly properties: { readonly ac: number };
  readonly geometry:
    | { readonly type: "Polygon"; readonly coordinates: ReadonlyArray<ReadonlyArray<Position>> }
    | {
        readonly type: "MultiPolygon";
        readonly coordinates: ReadonlyArray<ReadonlyArray<ReadonlyArray<Position>>>;
      };
}

export interface ProjectedSeats {
  readonly width: number;
  readonly height: number;
  readonly paths: ReadonlyMap<number, string>;
}

const MAP_WIDTH = 1000;

const mercator = ([longitude, latitude]: Position): Position => [
  (longitude * Math.PI) / 180,
  -Math.log(Math.tan(Math.PI / 4 + (latitude * Math.PI) / 360)),
];

const round = (value: number): number => Math.round(value * 100) / 100;

export const projectSeats = (features: ReadonlyArray<BoundaryFeature>): ProjectedSeats => {
  const seats = features.map((feature) => ({
    ac: feature.properties.ac,
    rings: (feature.geometry.type === "Polygon"
      ? feature.geometry.coordinates
      : feature.geometry.coordinates.flat()
    ).map((ring) => ring.map(mercator)),
  }));
  const points = seats.flatMap((seat) => seat.rings.flat());
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  const unitsPerRadian = MAP_WIDTH / (Math.max(...xs) - left);

  const pathOf = (ring: ReadonlyArray<Position>) =>
    `M${ring
      .slice(0, -1)
      .map(([x, y]) => `${round((x - left) * unitsPerRadian)} ${round((y - top) * unitsPerRadian)}`)
      .join("L")}Z`;

  return {
    width: MAP_WIDTH,
    height: round((Math.max(...ys) - top) * unitsPerRadian),
    paths: new Map(
      seats
        .map(({ ac, rings }) => [ac, rings.map(pathOf).join("")] as const)
        .sort(([left], [right]) => left - right),
    ),
  };
};
