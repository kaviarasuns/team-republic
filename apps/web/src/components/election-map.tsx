import {
  type Camera,
  clampCamera,
  focusOn,
  HIGHLIGHT_COLOR,
  labels,
  type Locale,
  NO_RESULT_COLOR,
  panBy,
  type Point,
  type ProjectedSeats,
  type Size,
  SURFACE_COLOR,
  viewBoxOf,
  wholeMap,
  zoomAt,
} from "@team-republic/client";
import {
  memo,
  type PointerEvent,
  type ReactNode,
  type Ref,
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
} from "react";

const BUTTON_ZOOM = 1.8;
const KEY_STEP_PX = 60;
const DRAG_STARTS_AT_PX = 6;

export interface SeatHover {
  readonly seat: number;
  readonly x: number;
  readonly y: number;
}

const SeatFills = memo(function SeatFills({
  shapes,
  fills,
}: {
  shapes: ProjectedSeats;
  fills: ReadonlyMap<number, string>;
}) {
  return (
    <g stroke={SURFACE_COLOR} strokeWidth={0.75}>
      {[...shapes.paths].map(([seat, path]) => (
        <path
          key={seat}
          data-map-seat={seat}
          d={path}
          fill={fills.get(seat) ?? NO_RESULT_COLOR}
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </g>
  );
});

const seatUnder = (target: EventTarget): number | null => {
  const seat = target instanceof SVGElement ? target.dataset.mapSeat : undefined;
  return seat === undefined ? null : Number(seat);
};

const pointIn = (
  element: Element | null,
  { clientX, clientY }: { readonly clientX: number; readonly clientY: number },
): Point => {
  const box = element?.getBoundingClientRect();
  return { x: clientX - (box?.left ?? 0), y: clientY - (box?.top ?? 0) };
};

const middle = (points: ReadonlyArray<Point>): Point => ({
  x: points.reduce((sum, { x }) => sum + x, 0) / points.length,
  y: points.reduce((sum, { y }) => sum + y, 0) / points.length,
});

const spread = ([a, b]: ReadonlyArray<Point>): number =>
  a === undefined || b === undefined ? 1 : Math.max(Math.hypot(a.x - b.x, a.y - b.y), 1);

export function ElectionMap({
  ref,
  shapes,
  fills,
  selected,
  focus,
  onSelect,
  onHover,
  locale,
}: {
  readonly ref: Ref<HTMLDivElement>;
  readonly shapes: ProjectedSeats;
  readonly fills: ReadonlyMap<number, string>;
  readonly selected: number | null;
  readonly focus: { readonly seat: number } | null;
  readonly onSelect: (seat: number | null) => void;
  readonly onHover: (hover: SeatHover | null) => void;
  readonly locale: Locale;
}) {
  const L = labels[locale];
  const helpId = useId();
  const svg = useRef<SVGSVGElement>(null);
  const [view, setView] = useState<Size>({ width: 1, height: 1 });
  const [camera, setCamera] = useState<Camera | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const shown = camera === null ? wholeMap(shapes, view) : clampCamera(camera, shapes, view);
  const isWhole = camera === null;

  const move = (next: (current: Camera) => Camera) =>
    setCamera((current) => {
      const whole = wholeMap(shapes, view);
      const moved = next(current === null ? whole : clampCamera(current, shapes, view));
      return moved.scale <= whole.scale ? null : moved;
    });
  const zoom = (factor: number, focal?: Point) =>
    move((current) => zoomAt(current, shapes, view, factor, focal));
  const pan = (dx: number, dy: number) => move((current) => panBy(current, shapes, view, dx, dy));

  const zoomWithWheel = useEffectEvent((event: WheelEvent) => {
    event.preventDefault();
    zoom(Math.exp(-event.deltaY / (event.ctrlKey ? 100 : 400)), pointIn(svg.current, event));
  });
  useEffect(() => {
    const element = svg.current;
    if (element === null) return;
    const onWheel = (event: WheelEvent) => zoomWithWheel(event);
    const observer = new ResizeObserver(() =>
      setView({ width: element.clientWidth, height: element.clientHeight }),
    );
    observer.observe(element);
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      observer.disconnect();
      element.removeEventListener("wheel", onWheel);
    };
  }, []);

  const focusSeat = useEffectEvent((seat: number) => {
    const path = svg.current?.querySelector<SVGPathElement>(`[data-map-seat="${seat}"]`);
    if (path === null || path === undefined) return;
    const { x, y, width, height } = path.getBBox();
    setCamera(focusOn({ left: x, top: y, right: x + width, bottom: y + height }, shapes, view));
  });
  useEffect(() => {
    if (focus !== null) focusSeat(focus.seat);
  }, [focus]);

  const fingers = useRef(new Map<number, Point>());
  const dragged = useRef(false);
  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const point = pointIn(event.currentTarget, event);
    const last = fingers.current.get(event.pointerId);
    if (last === undefined) {
      if (event.pointerType !== "mouse") return;
      const seat = seatUnder(event.target);
      setHovered(seat);
      onHover(seat === null ? null : { seat, ...point });
      return;
    }
    if (!dragged.current) {
      if (Math.hypot(point.x - last.x, point.y - last.y) < DRAG_STARTS_AT_PX) return;
      dragged.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      setHovered(null);
      onHover(null);
    }
    const before = [...fingers.current.values()];
    fingers.current.set(event.pointerId, point);
    const after = [...fingers.current.values()];
    const from = middle(before);
    const to = middle(after);
    if (after.length > 1) zoom(spread(after) / spread(before), from);
    pan(to.x - from.x, to.y - from.y);
  };
  const lift = (event: PointerEvent<SVGSVGElement>) => {
    fingers.current.delete(event.pointerId);
  };

  const outline = (seat: number | null, width: number): ReactNode =>
    seat === null ? null : (
      <path
        d={shapes.paths.get(seat)}
        fill="none"
        stroke={HIGHLIGHT_COLOR}
        strokeWidth={width}
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
        className="pointer-events-none"
      />
    );

  return (
    <div
      ref={ref}
      role="group"
      tabIndex={0}
      aria-label={L.map}
      aria-describedby={helpId}
      onKeyDown={(event) => {
        if (event.metaKey || event.ctrlKey || event.altKey) return;
        const action = {
          ArrowUp: () => pan(0, KEY_STEP_PX),
          ArrowDown: () => pan(0, -KEY_STEP_PX),
          ArrowLeft: () => pan(KEY_STEP_PX, 0),
          ArrowRight: () => pan(-KEY_STEP_PX, 0),
          "+": () => zoom(BUTTON_ZOOM),
          "=": () => zoom(BUTTON_ZOOM),
          "-": () => zoom(1 / BUTTON_ZOOM),
        }[event.key];
        if (action === undefined || (isWhole && event.key.startsWith("Arrow"))) return;
        event.preventDefault();
        action();
      }}
      className="absolute inset-0 -outline-offset-2"
    >
      <p id={helpId} className="sr-only">
        {L.mapHelp}
      </p>
      <svg
        ref={svg}
        aria-hidden
        viewBox={viewBoxOf(shown, view)}
        className={`size-full select-none ${isWhole ? "touch-pan-y" : "touch-none"} ${
          hovered === null ? "" : "cursor-pointer"
        }`}
        onPointerDown={(event) => {
          if (fingers.current.size === 0) dragged.current = false;
          fingers.current.set(event.pointerId, pointIn(event.currentTarget, event));
        }}
        onPointerMove={onPointerMove}
        onPointerUp={lift}
        onPointerCancel={lift}
        onPointerLeave={(event) => {
          lift(event);
          setHovered(null);
          onHover(null);
        }}
        onClick={(event) => {
          if (!dragged.current) onSelect(seatUnder(event.target));
        }}
      >
        <SeatFills shapes={shapes} fills={fills} />
        {outline(hovered, 1.5)}
        {outline(selected, 2.5)}
      </svg>
      <div className="absolute bottom-2 left-2 grid gap-1.5">
        <MapButton label={L.zoomIn} onClick={() => zoom(BUTTON_ZOOM)} path="M8 3v10M3 8h10" />
        <MapButton
          label={L.zoomOut}
          onClick={() => zoom(1 / BUTTON_ZOOM)}
          disabled={isWhole}
          path="M3 8h10"
        />
        <MapButton
          label={L.wholeState}
          onClick={() => setCamera(null)}
          disabled={isWhole}
          path="M6 2.5H2.5V6M10 2.5h3.5V6M6 13.5H2.5V10M10 13.5h3.5V10"
        />
      </div>
    </div>
  );
}

function MapButton({
  label,
  path,
  disabled = false,
  onClick,
}: {
  label: string;
  path: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-disabled={disabled}
      onClick={() => {
        if (!disabled) onClick();
      }}
      className="grid size-11 place-items-center rounded-lg bg-white text-neutral-800 shadow-card hover:bg-neutral-100 aria-disabled:text-neutral-400 aria-disabled:hover:bg-white"
    >
      <svg width="18" height="18" viewBox="0 0 16 16" fill="none" aria-hidden>
        <path
          d={path}
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}
