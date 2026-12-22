import {
  HIGHLIGHT_COLOR,
  labels,
  type Locale,
  NO_RESULT_COLOR,
  SURFACE_COLOR,
} from "@team-republic/client";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { type LayoutChangeEvent, Pressable, Text, View } from "react-native";
import {
  GestureDetector,
  GestureHandlerRootView,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
  useTapGesture,
} from "react-native-gesture-handler";
import Svg, { G, Path } from "react-native-svg";

import {
  type Camera,
  clampCamera,
  focusOn,
  panBy,
  type Size,
  toMapPoint,
  viewBoxOf,
  wholeMap,
  wholeMapScale,
  zoomAt,
} from "./camera";
import { MAP_SIZE, SEAT_PATHS } from "./seat-shapes.gen";
import { seatAt, seatShapes } from "./seats";

const SEATS = seatShapes(SEAT_PATHS);
const BORDER_PX = 0.75;
const SELECTED_BORDER_PX = 2.5;
const BUTTON_ZOOM = 1.8;

const SeatFills = memo(function SeatFills({
  fills,
}: {
  readonly fills: ReadonlyMap<number, string>;
}) {
  return SEATS.map((seat) => (
    <Path key={seat.ac} d={seat.path} fill={fills.get(seat.ac) ?? NO_RESULT_COLOR} />
  ));
});

const MapButton = ({
  symbol,
  label,
  disabled,
  onPress,
}: {
  readonly symbol: string;
  readonly label: string;
  readonly disabled: boolean;
  readonly onPress: () => void;
}) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={label}
    accessibilityState={{ disabled }}
    disabled={disabled}
    onPress={onPress}
    className="h-11 w-11 items-center justify-center rounded-lg border border-neutral-300 bg-white active:bg-neutral-100"
  >
    <Text className={disabled ? "text-xl text-neutral-400" : "text-xl text-neutral-900"}>
      {symbol}
    </Text>
  </Pressable>
);

export interface SeatFocus {
  readonly ac: number;
  readonly key: number;
}

export const SeatMap = ({
  fills,
  selected,
  focus,
  onSelect,
  locale,
}: {
  readonly fills: ReadonlyMap<number, string>;
  readonly selected: number | null;
  readonly focus: SeatFocus | null;
  readonly onSelect: (ac: number | null) => void;
  readonly locale: Locale;
}) => {
  const L = labels[locale];
  const [view, setView] = useState<Size | null>(null);
  const [camera, setCamera] = useState<Camera | null>(null);

  const move = (next: (camera: Camera, view: Size) => Camera) =>
    setCamera((current) => (current === null || view === null ? current : next(current, view)));

  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width === 0 || height === 0) return;
    const size = { width, height };
    const wasWhole =
      camera === null || view === null || camera.scale <= wholeMapScale(MAP_SIZE, view);
    setView(size);
    setCamera(wasWhole ? wholeMap(MAP_SIZE, size) : clampCamera(camera, MAP_SIZE, size));
  };

  const focusedKey = useRef<number | null>(null);
  useEffect(() => {
    if (focus === null || view === null || focusedKey.current === focus.key) return;
    focusedKey.current = focus.key;
    const seat = SEATS.find((shape) => shape.ac === focus.ac);
    if (seat !== undefined) setCamera(focusOn(seat.box, MAP_SIZE, view));
  }, [focus, view]);

  const pan = usePanGesture({
    disableReanimated: true,
    minDistance: 6,
    averageTouches: true,
    onUpdate: (event) =>
      move((current, size) => panBy(current, MAP_SIZE, size, event.changeX, event.changeY)),
  });
  const pinch = usePinchGesture({
    disableReanimated: true,
    onUpdate: (event) =>
      move((current, size) =>
        zoomAt(current, MAP_SIZE, size, event.scaleChange, { x: event.focalX, y: event.focalY }),
      ),
  });
  const tap = useTapGesture({
    disableReanimated: true,
    maxDistance: 6,
    onActivate: (event) => {
      if (camera !== null && view !== null) {
        onSelect(seatAt(SEATS, toMapPoint(camera, view, event)));
      }
    },
  });
  const gesture = useSimultaneousGestures(pan, pinch, tap);

  const seatFills = useMemo(() => <SeatFills fills={fills} />, [fills]);
  const isWhole =
    camera === null || view === null || camera.scale <= wholeMapScale(MAP_SIZE, view) * 1.001;

  return (
    <View className="flex-1" style={{ backgroundColor: SURFACE_COLOR }}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <GestureDetector gesture={gesture}>
          <View
            accessible
            accessibilityRole="image"
            accessibilityLabel={L.map}
            collapsable={false}
            onLayout={onLayout}
            style={{ flex: 1, overflow: "hidden" }}
          >
            {camera !== null && view !== null ? (
              <Svg width={view.width} height={view.height} viewBox={viewBoxOf(camera, view)}>
                <G stroke={SURFACE_COLOR} strokeWidth={BORDER_PX / camera.scale}>
                  {seatFills}
                </G>
                {selected !== null ? (
                  <Path
                    d={SEAT_PATHS[selected] ?? ""}
                    fill="none"
                    stroke={HIGHLIGHT_COLOR}
                    strokeWidth={SELECTED_BORDER_PX / camera.scale}
                    strokeLinejoin="round"
                  />
                ) : null}
              </Svg>
            ) : null}
          </View>
        </GestureDetector>
      </GestureHandlerRootView>
      <View className="absolute right-3 top-3 gap-2">
        <MapButton
          symbol="+"
          label={L.zoomIn}
          disabled={false}
          onPress={() => move((current, size) => zoomAt(current, MAP_SIZE, size, BUTTON_ZOOM))}
        />
        <MapButton
          symbol="−"
          label={L.zoomOut}
          disabled={isWhole}
          onPress={() => move((current, size) => zoomAt(current, MAP_SIZE, size, 1 / BUTTON_ZOOM))}
        />
        <MapButton
          symbol="⤢"
          label={L.wholeState}
          disabled={isWhole}
          onPress={() => move((_, size) => wholeMap(MAP_SIZE, size))}
        />
      </View>
    </View>
  );
};
