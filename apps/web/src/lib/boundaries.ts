import { projectSeats, type SeatBoundary } from "@team-republic/client";
import type { House } from "@team-republic/contracts";
import * as Effect from "effect/Effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import * as Atom from "effect/reactivity/Atom";

const FILES: Readonly<Record<House, { readonly url: string; readonly key: "ac" | "pc" }>> = {
  assembly: { url: "/maps/tn-ac-2008.geojson", key: "ac" },
  lok_sabha: { url: "/maps/tn-pc-2008.geojson", key: "pc" },
};

export const BOUNDARIES_SOURCE = {
  name: "DataMeet",
  url: "https://github.com/datameet/maps/tree/master/assembly-constituencies",
  licence: "CC BY 2.5 IN",
} as const;

export type Position = readonly [number, number];

export interface SeatFeature {
  readonly type: "Feature";
  readonly properties: { readonly seat: number; readonly lokSabhaSeat: number };
  readonly geometry: SeatBoundary["geometry"];
}

export interface SeatCollection {
  readonly type: "FeatureCollection";
  readonly features: readonly SeatFeature[];
}

const toSeatFeature = (value: unknown, key: "ac" | "pc"): SeatFeature => {
  const feature = value as {
    properties?: { ac?: unknown; pc?: unknown };
    geometry?: { type?: unknown };
  } | null;
  const seat = feature?.properties?.[key];
  const lokSabhaSeat = feature?.properties?.pc;
  const type = feature?.geometry?.type;
  if (
    typeof seat !== "number" ||
    typeof lokSabhaSeat !== "number" ||
    (type !== "Polygon" && type !== "MultiPolygon")
  ) {
    throw new Error("Boundaries file has a feature without a seat number or polygon");
  }
  return {
    type: "Feature",
    properties: { seat, lokSabhaSeat },
    geometry: feature?.geometry as SeatFeature["geometry"],
  };
};

export const loadBoundaries = async (
  house: House,
  signal?: AbortSignal,
): Promise<SeatCollection> => {
  const { url, key } = FILES[house];
  const response = await fetch(url, signal === undefined ? {} : { signal });
  if (!response.ok) throw new Error(`Boundaries request failed: HTTP ${response.status}`);
  const body = (await response.json()) as { type?: unknown; features?: unknown };
  if (body.type !== "FeatureCollection" || !Array.isArray(body.features)) {
    throw new Error("Boundaries file is not a GeoJSON FeatureCollection");
  }
  return {
    type: "FeatureCollection",
    features: body.features.map((feature) => toSeatFeature(feature, key)),
  };
};

const boundariesAtom = Atom.family((house: House) =>
  Atom.make(Effect.tryPromise((signal) => loadBoundaries(house, signal))),
);

export const assemblyBoundariesAtom = boundariesAtom("assembly");

export const seatShapesAtom = Atom.family((house: House) =>
  Atom.readable(
    (get) =>
      AsyncResult.map(get(boundariesAtom(house)), ({ features }) =>
        projectSeats(
          features.map(({ properties, geometry }) => ({ seat: properties.seat, geometry })),
        ),
      ),
    (refresh) => refresh(boundariesAtom(house)),
  ),
);

export const ringsOf = ({ geometry }: SeatFeature): readonly (readonly Position[])[] =>
  geometry.type === "Polygon" ? geometry.coordinates : geometry.coordinates.flat();
