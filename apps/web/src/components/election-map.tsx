import "maplibre-gl/dist/maplibre-gl.css";
import { HIGHLIGHT_COLOR, NO_RESULT_COLOR, SURFACE_COLOR } from "@team-republic/client";
import {
  AttributionControl,
  type GeoJSONSourceSpecification,
  Map as MapLibreMap,
  type MapLayerMouseEvent,
  type MapMouseEvent,
  NavigationControl,
  setWorkerUrl,
} from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import {
  type Bounds,
  seatBounds,
  type SeatCollection,
  TAMIL_NADU_BOUNDS,
} from "../lib/boundaries.ts";
import { useLabels } from "../lib/locale.tsx";

setWorkerUrl(workerUrl);

const SOURCE = "seats";
const FILL_LAYER = "seat-fill";

export interface SeatHover {
  readonly seat: number;
  readonly x: number;
  readonly y: number;
}

export function ElectionMap({
  boundaries,
  fills,
  selected,
  focus,
  onSelect,
  onHover,
  attribution,
}: {
  readonly boundaries: SeatCollection;
  readonly fills: ReadonlyMap<number, string>;
  readonly selected: number | null;
  readonly focus: { readonly seat: number } | null;
  readonly onSelect: (seat: number | null) => void;
  readonly onHover: (hover: SeatHover | null) => void;
  readonly attribution: string;
}) {
  const L = useLabels();
  const container = useRef<HTMLDivElement>(null);
  const [loadedMap, setLoadedMap] = useState<MapLibreMap | null>(null);
  const select = useEffectEvent(onSelect);
  const hover = useEffectEvent(onHover);

  useEffect(() => {
    const element = container.current;
    if (element === null) return;
    const map = new MapLibreMap({
      container: element,
      style: {
        version: 8,
        sources: {},
        layers: [
          { id: "surface", type: "background", paint: { "background-color": SURFACE_COLOR } },
        ],
      },
      bounds: TAMIL_NADU_BOUNDS as unknown as [[number, number], [number, number]],
      fitBoundsOptions: { padding: 16 },
      maxBounds: [
        [72, 5],
        [85, 16.5],
      ],
      attributionControl: false,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      renderWorldCopies: false,
      locale: {
        "Map.Title": L.map,
        "NavigationControl.ZoomIn": L.zoomIn,
        "NavigationControl.ZoomOut": L.zoomOut,
        "AttributionControl.ToggleAttribution": L.toggleSources,
      },
    });
    map.touchZoomRotate.disableRotation();
    map.keyboard.disableRotation();
    map.addControl(new NavigationControl({ showCompass: false }), "top-right");

    let hovered: number | null = null;
    const setHover = (seat: number | null) => {
      if (hovered !== null) map.setFeatureState({ source: SOURCE, id: hovered }, { hover: false });
      hovered = seat;
      if (seat !== null) map.setFeatureState({ source: SOURCE, id: seat }, { hover: true });
    };

    map.on("load", () => {
      map.addSource(SOURCE, {
        type: "geojson",
        data: boundaries as unknown as GeoJSONSourceSpecification["data"],
        promoteId: "seat",
      });
      map.addLayer({
        id: FILL_LAYER,
        type: "fill",
        source: SOURCE,
        paint: { "fill-color": ["coalesce", ["feature-state", "fill"], NO_RESULT_COLOR] },
      });
      map.addLayer({
        id: "seat-borders",
        type: "line",
        source: SOURCE,
        paint: { "line-color": SURFACE_COLOR, "line-width": 0.75 },
      });
      map.addLayer({
        id: "seat-highlight",
        type: "line",
        source: SOURCE,
        paint: {
          "line-color": HIGHLIGHT_COLOR,
          "line-width": [
            "case",
            ["boolean", ["feature-state", "selected"], false],
            2.5,
            ["boolean", ["feature-state", "hover"], false],
            1.5,
            0,
          ],
        },
      });
      setLoadedMap(map);
    });

    map.on("mousemove", FILL_LAYER, (event: MapLayerMouseEvent) => {
      const id = event.features?.[0]?.id;
      if (typeof id !== "number") return;
      if (id !== hovered) setHover(id);
      map.getCanvas().style.cursor = "pointer";
      hover({ seat: id, x: event.point.x, y: event.point.y });
    });
    map.on("mouseleave", FILL_LAYER, () => {
      setHover(null);
      map.getCanvas().style.cursor = "";
      hover(null);
    });
    map.on("click", (event: MapMouseEvent) => {
      const id = map.queryRenderedFeatures(event.point, { layers: [FILL_LAYER] })[0]?.id;
      select(typeof id === "number" ? id : null);
    });

    return () => {
      setLoadedMap(null);
      map.remove();
    };
  }, [boundaries, L]);

  useEffect(() => {
    if (loadedMap === null) return;
    const credit = new AttributionControl({ compact: true, customAttribution: attribution });
    loadedMap.addControl(credit);
    return () => {
      if (loadedMap.hasControl(credit)) loadedMap.removeControl(credit);
    };
  }, [loadedMap, attribution]);

  useEffect(() => {
    if (loadedMap === null) return;
    for (const feature of boundaries.features) {
      const seat = feature.properties.seat;
      loadedMap.setFeatureState(
        { source: SOURCE, id: seat },
        { fill: fills.get(seat) ?? NO_RESULT_COLOR },
      );
    }
  }, [loadedMap, fills, boundaries]);

  const previousSelected = useRef<number | null>(null);
  useEffect(() => {
    if (loadedMap === null) return;
    const previous = previousSelected.current;
    if (previous !== null && previous !== selected) {
      loadedMap.setFeatureState({ source: SOURCE, id: previous }, { selected: false });
    }
    if (selected !== null)
      loadedMap.setFeatureState({ source: SOURCE, id: selected }, { selected: true });
    previousSelected.current = selected;
  }, [loadedMap, selected]);

  useEffect(() => {
    if (loadedMap === null || focus === null) return;
    const bounds: Bounds | null = seatBounds(boundaries, focus.seat);
    if (bounds === null) return;
    loadedMap.fitBounds(bounds as unknown as [[number, number], [number, number]], {
      padding: 48,
      maxZoom: 10,
    });
  }, [loadedMap, focus, boundaries]);

  return (
    <div className="absolute inset-0">
      <div ref={container} className="h-full w-full font-sans!" />
    </div>
  );
}
