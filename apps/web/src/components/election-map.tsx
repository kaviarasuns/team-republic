import "maplibre-gl/dist/maplibre-gl.css";
import {
  AttributionControl,
  type ExpressionSpecification,
  type GeoJSONSourceSpecification,
  Map as MapLibreMap,
  type MapLayerMouseEvent,
  type MapMouseEvent,
  NavigationControl,
  setWorkerUrl,
} from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { type SeatCollection, TAMIL_NADU_BOUNDS } from "../lib/boundaries.ts";
import { HIGHLIGHT_COLOR, NO_RESULT_COLOR, SURFACE_COLOR } from "../lib/map-colors.ts";

setWorkerUrl(workerUrl);

const SOURCE = "seats";
const FILL_LAYER = "seat-fill";

const fillColor = (fills: ReadonlyMap<number, string>): ExpressionSpecification | string =>
  fills.size === 0
    ? NO_RESULT_COLOR
    : ([
        "match",
        ["get", "ac"],
        ...[...fills].flat(),
        NO_RESULT_COLOR,
      ] as unknown as ExpressionSpecification);

export function ElectionMap({
  boundaries,
  fills,
  selected,
  onSelect,
  onReady,
  renderTooltip,
  attribution,
  label,
}: {
  readonly boundaries: SeatCollection;
  readonly fills: ReadonlyMap<number, string>;
  readonly selected: number | null;
  readonly onSelect: (ac: number | null) => void;
  readonly onReady: (map: MapLibreMap | null) => void;
  readonly renderTooltip: (ac: number) => ReactNode;
  readonly attribution: string;
  readonly label: string;
}) {
  const container = useRef<HTMLDivElement>(null);
  const tooltip = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const callbacks = useRef({ onSelect, onReady });
  callbacks.current = { onSelect, onReady };

  useEffect(() => {
    const element = container.current;
    if (element === null) return;
    const instance = new MapLibreMap({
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
    });
    instance.touchZoomRotate.disableRotation();
    instance.keyboard.disableRotation();
    instance.addControl(new NavigationControl({ showCompass: false }), "top-right");
    instance.addControl(new AttributionControl({ compact: true, customAttribution: attribution }));

    let hoveredAc: number | null = null;
    const setHover = (ac: number | null) => {
      if (hoveredAc !== null) {
        instance.setFeatureState({ source: SOURCE, id: hoveredAc }, { hover: false });
      }
      hoveredAc = ac;
      if (ac !== null) instance.setFeatureState({ source: SOURCE, id: ac }, { hover: true });
      setHovered(ac);
    };

    instance.on("load", () => {
      instance.addSource(SOURCE, {
        type: "geojson",
        data: boundaries as unknown as GeoJSONSourceSpecification["data"],
        promoteId: "ac",
      });
      instance.addLayer({
        id: FILL_LAYER,
        type: "fill",
        source: SOURCE,
        paint: { "fill-color": NO_RESULT_COLOR },
      });
      instance.addLayer({
        id: "seat-borders",
        type: "line",
        source: SOURCE,
        paint: { "line-color": SURFACE_COLOR, "line-width": 0.75 },
      });
      instance.addLayer({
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
      setMap(instance);
      callbacks.current.onReady(instance);
    });

    instance.on("mousemove", FILL_LAYER, (event: MapLayerMouseEvent) => {
      const id = event.features?.[0]?.id;
      if (typeof id !== "number") return;
      if (id !== hoveredAc) setHover(id);
      instance.getCanvas().style.cursor = "pointer";
      tooltip.current?.style.setProperty("translate", `${event.point.x}px ${event.point.y - 12}px`);
    });
    instance.on("mouseleave", FILL_LAYER, () => {
      setHover(null);
      instance.getCanvas().style.cursor = "";
    });
    instance.on("click", (event: MapMouseEvent) => {
      const id = instance.queryRenderedFeatures(event.point, { layers: [FILL_LAYER] })[0]?.id;
      callbacks.current.onSelect(typeof id === "number" ? id : null);
    });

    return () => {
      callbacks.current.onReady(null);
      setMap(null);
      instance.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    map?.setPaintProperty(FILL_LAYER, "fill-color", fillColor(fills));
  }, [map, fills]);

  const previousSelected = useRef<number | null>(null);
  useEffect(() => {
    if (map === null) return;
    const previous = previousSelected.current;
    if (previous !== null && previous !== selected) {
      map.setFeatureState({ source: SOURCE, id: previous }, { selected: false });
    }
    if (selected !== null)
      map.setFeatureState({ source: SOURCE, id: selected }, { selected: true });
    previousSelected.current = selected;
  }, [map, selected]);

  const tooltipContent = hovered === null ? null : renderTooltip(hovered);

  return (
    <div className="absolute inset-0">
      <div ref={container} role="region" aria-label={label} className="h-full w-full" />
      <div
        ref={tooltip}
        className="pointer-events-none absolute top-0 left-0 z-10 hidden [@media(hover:hover)]:block"
        hidden={tooltipContent === null}
      >
        <div className="max-w-64 -translate-x-1/2 -translate-y-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm shadow-md">
          {tooltipContent}
        </div>
      </div>
    </div>
  );
}
