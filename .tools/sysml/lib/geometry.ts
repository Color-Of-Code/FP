import type { Side } from "../model/graph.ts";

export type Point = readonly [number, number];
export type Vec = readonly [number, number];

export const SIDE_OUTWARD: Readonly<Record<Side, Vec>> = {
  UP: [0, -1],
  DOWN: [0, 1],
  LEFT: [-1, 0],
  RIGHT: [1, 0],
};

/** Positive offsets move right on horizontal sides and down on vertical sides. */
export const SIDE_TANGENT: Readonly<Record<Side, Vec>> = {
  UP: [1, 0],
  DOWN: [1, 0],
  LEFT: [0, 1],
  RIGHT: [0, 1],
};

const OPPOSITE_SIDE: Readonly<Record<Side, Side>> = {
  UP: "DOWN",
  DOWN: "UP",
  LEFT: "RIGHT",
  RIGHT: "LEFT",
};

export const oppositeSide = (side: Side): Side => OPPOSITE_SIDE[side];

export interface Bounds {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

export type Box = Bounds;

export interface Size {
  readonly w: number;
  readonly h: number;
}

export interface CenteredBox extends Size {
  readonly x: number;
  readonly y: number;
}

export interface Insets {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

export type SizedPoint = CenteredBox;

export const pad = (box: CenteredBox, padding: number | Insets): CenteredBox => {
  const { top, right, bottom, left } = typeof padding === "number"
    ? { top: padding, right: padding, bottom: padding, left: padding }
    : padding;
  return {
    x: box.x + (right - left) / 2,
    y: box.y + (bottom - top) / 2,
    w: box.w + left + right,
    h: box.h + top + bottom,
  };
};

export const square = (center: Point, size: number): CenteredBox => ({
  x: center[0],
  y: center[1],
  w: size,
  h: size,
});

export const translate = (box: CenteredBox, delta: Vec): CenteredBox => ({
  x: box.x + delta[0],
  y: box.y + delta[1],
  w: box.w,
  h: box.h,
});

export const resizeHeight = <T extends CenteredBox>(box: T, height: number): T => ({
  ...box,
  h: height,
});

export const anchor = (box: CenteredBox, side: Side, offset = 0): Point => {
  const [nx, ny] = SIDE_OUTWARD[side];
  const [tx, ty] = SIDE_TANGENT[side];
  return [
    box.x + nx * box.w / 2 + tx * offset,
    box.y + ny * box.h / 2 + ty * offset,
  ];
};

export const alignAt = (
  box: CenteredBox,
  side: Side,
  target: Point,
  offset = 0,
): CenteredBox => {
  const current = anchor(box, side, offset);
  return translate(box, [target[0] - current[0], target[1] - current[1]]);
};

export const boxOf = (node: CenteredBox): Bounds => ({
  x0: node.x - node.w / 2,
  y0: node.y - node.h / 2,
  x1: node.x + node.w / 2,
  y1: node.y + node.h / 2,
});

export const segmentBox = (a: Point, b: Point, padding = 0): Bounds => ({
  x0: Math.min(a[0], b[0]) - padding,
  y0: Math.min(a[1], b[1]) - padding,
  x1: Math.max(a[0], b[0]) + padding,
  y1: Math.max(a[1], b[1]) + padding,
});

export const grow = (box: Bounds, by: number): Bounds => ({
  x0: box.x0 - by,
  y0: box.y0 - by,
  x1: box.x1 + by,
  y1: box.y1 + by,
});

export const clearanceBounds = (boxes: readonly Bounds[], clearance: number): Bounds[] =>
  boxes.map(box => grow(box, clearance));

export const inside = (box: Bounds, area: Bounds): boolean =>
  box.x0 >= area.x0 && box.x1 <= area.x1 && box.y0 >= area.y0 && box.y1 <= area.y1;

export const overlap = (a: Bounds, b: Bounds): boolean =>
  a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

export const union = (boxes: readonly [Bounds, ...Bounds[]]): Bounds =>
  boxes.reduce((bounds, box) => ({
    x0: Math.min(bounds.x0, box.x0),
    y0: Math.min(bounds.y0, box.y0),
    x1: Math.max(bounds.x1, box.x1),
    y1: Math.max(bounds.y1, box.y1),
  }), boxes[0]);

export const centreOf = (point: Pick<CenteredBox, "x" | "y">): Point => [point.x, point.y];

export const withAxis = (point: Point, axis: 0 | 1, value: number): Point =>
  axis === 0 ? [value, point[1]] : [point[0], value];
