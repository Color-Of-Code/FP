export type Point = readonly [number, number];
export type Vec = readonly [number, number];

export interface Box {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

export interface SizedPoint {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface Segment {
  readonly a: Point;
  readonly b: Point;
  readonly box: Box;
}

export const boxOf = (node: SizedPoint): Box => ({
  x0: node.x - node.w / 2,
  y0: node.y - node.h / 2,
  x1: node.x + node.w / 2,
  y1: node.y + node.h / 2,
});

export const segmentBox = (a: Point, b: Point, padding = 0): Box => ({
  x0: Math.min(a[0], b[0]) - padding,
  y0: Math.min(a[1], b[1]) - padding,
  x1: Math.max(a[0], b[0]) + padding,
  y1: Math.max(a[1], b[1]) + padding,
});

export const segments = (points: readonly Point[], padding = 0): readonly Segment[] =>
  points.slice(1).map((b, i) => {
    const a = points[i];
    if (!a) throw new RangeError("Cannot form a segment without a start point");
    return { a, b, box: segmentBox(a, b, padding) };
  });

export const grow = (box: Box, by: number): Box => ({
  x0: box.x0 - by,
  y0: box.y0 - by,
  x1: box.x1 + by,
  y1: box.y1 + by,
});

export const inside = (box: Box, area: Box): boolean =>
  box.x0 >= area.x0 && box.x1 <= area.x1 && box.y0 >= area.y0 && box.y1 <= area.y1;

export const overlap = (a: Box, b: Box): boolean =>
  a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

export const centreOf = (point: Pick<SizedPoint, "x" | "y">): Point => [point.x, point.y];

export const withAxis = (point: Point, axis: 0 | 1, value: number): Point =>
  axis === 0 ? [value, point[1]] : [point[0], value];
