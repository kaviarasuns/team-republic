export interface Size {
  readonly width: number;
  readonly height: number;
}

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

export interface Camera {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
}

const MAX_ZOOM = 40;
const EDGE_PADDING_PX = 16;
const SEAT_SHARE_OF_VIEW = 0.35;

export const wholeMapScale = (map: Size, view: Size): number =>
  Math.min(
    Math.max(view.width - 2 * EDGE_PADDING_PX, 1) / map.width,
    Math.max(view.height - 2 * EDGE_PADDING_PX, 1) / map.height,
  );

const clampAxis = (centre: number, mapLength: number, viewLength: number, scale: number) => {
  const half = viewLength / 2 / scale;
  const padding = EDGE_PADDING_PX / scale;
  const lowest = half - padding;
  const highest = mapLength - half + padding;
  return lowest >= highest ? mapLength / 2 : Math.min(Math.max(centre, lowest), highest);
};

export const clampCamera = (camera: Camera, map: Size, view: Size): Camera => {
  const smallest = wholeMapScale(map, view);
  const scale = Math.min(Math.max(camera.scale, smallest), smallest * MAX_ZOOM);
  return {
    x: clampAxis(camera.x, map.width, view.width, scale),
    y: clampAxis(camera.y, map.height, view.height, scale),
    scale,
  };
};

export const wholeMap = (map: Size, view: Size): Camera =>
  clampCamera({ x: map.width / 2, y: map.height / 2, scale: 0 }, map, view);

export const toMapPoint = (camera: Camera, view: Size, point: Point): Point => ({
  x: camera.x + (point.x - view.width / 2) / camera.scale,
  y: camera.y + (point.y - view.height / 2) / camera.scale,
});

export const panBy = (camera: Camera, map: Size, view: Size, dx: number, dy: number): Camera =>
  clampCamera(
    { ...camera, x: camera.x - dx / camera.scale, y: camera.y - dy / camera.scale },
    map,
    view,
  );

export const zoomAt = (
  camera: Camera,
  map: Size,
  view: Size,
  factor: number,
  focal: Point = { x: view.width / 2, y: view.height / 2 },
): Camera => {
  const smallest = wholeMapScale(map, view);
  const scale = Math.min(Math.max(camera.scale * factor, smallest), smallest * MAX_ZOOM);
  const anchor = toMapPoint(camera, view, focal);
  return clampCamera(
    {
      x: anchor.x - (focal.x - view.width / 2) / scale,
      y: anchor.y - (focal.y - view.height / 2) / scale,
      scale,
    },
    map,
    view,
  );
};

export const focusOn = (box: Box, map: Size, view: Size): Camera =>
  clampCamera(
    {
      x: (box.left + box.right) / 2,
      y: (box.top + box.bottom) / 2,
      scale: Math.min(
        (view.width * SEAT_SHARE_OF_VIEW) / (box.right - box.left),
        (view.height * SEAT_SHARE_OF_VIEW) / (box.bottom - box.top),
      ),
    },
    map,
    view,
  );

export const viewBoxOf = (camera: Camera, view: Size): string => {
  const width = view.width / camera.scale;
  const height = view.height / camera.scale;
  return `${camera.x - width / 2} ${camera.y - height / 2} ${width} ${height}`;
};
