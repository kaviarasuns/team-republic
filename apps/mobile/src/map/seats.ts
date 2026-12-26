import type { Box, Point } from "@team-republic/client";

export interface SeatShape {
  readonly ac: number;
  readonly path: string;
  readonly box: Box;
  readonly rings: ReadonlyArray<ReadonlyArray<Point>>;
}

const ringsOf = (path: string): ReadonlyArray<ReadonlyArray<Point>> =>
  path
    .split("Z")
    .filter((ring) => ring !== "")
    .map((ring) =>
      ring
        .slice(1)
        .split("L")
        .map((pair) => {
          const [x, y] = pair.split(" ").map(Number);
          return { x: x ?? Number.NaN, y: y ?? Number.NaN };
        }),
    );

export const seatShapes = (paths: Readonly<Record<number, string>>): ReadonlyArray<SeatShape> =>
  Object.entries(paths).map(([ac, path]) => {
    const rings = ringsOf(path);
    const xs = rings.flat().map((point) => point.x);
    const ys = rings.flat().map((point) => point.y);
    return {
      ac: Number(ac),
      path,
      rings,
      box: {
        left: Math.min(...xs),
        top: Math.min(...ys),
        right: Math.max(...xs),
        bottom: Math.max(...ys),
      },
    };
  });

const crossesRay = (point: Point, from: Point, to: Point): boolean =>
  from.y > point.y !== to.y > point.y &&
  point.x < ((to.x - from.x) * (point.y - from.y)) / (to.y - from.y) + from.x;

const isInside = (point: Point, seat: SeatShape): boolean => {
  const { box } = seat;
  if (point.x < box.left || point.x > box.right || point.y < box.top || point.y > box.bottom) {
    return false;
  }
  let inside = false;
  for (const ring of seat.rings) {
    ring.forEach((to, index) => {
      const from = ring[index === 0 ? ring.length - 1 : index - 1];
      if (from !== undefined && crossesRay(point, from, to)) inside = !inside;
    });
  }
  return inside;
};

export const seatAt = (seats: ReadonlyArray<SeatShape>, point: Point): number | null =>
  seats.find((seat) => isInside(point, seat))?.ac ?? null;
