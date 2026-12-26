import { EDGE_LABEL, EDGE_LABEL_CHAR_W, EDGE_LABEL_PAD } from "../types.ts";
import { adjacentPairs, maxBy, requireAt } from "../lib/fp.ts";
import { placeInFreeIntervals, type Interval } from "../lib/intervals.ts";
import type { EdgePolyline } from "./types.ts";

export const edgeLabelWidth = (text: string): number =>
  Math.ceil(text.length * EDGE_LABEL_CHAR_W) + EDGE_LABEL_PAD;

export interface LabelBlocker {
  readonly x0: number;
  readonly x1: number;
  readonly y0: number;
  readonly y1: number;
}

/** Put the label above a horizontal run or beside a vertical one. */
export function edgeLabelPosition(pts: EdgePolyline, nearSource: boolean) {
  const pairs = adjacentPairs(pts);
  const segments = (nearSource ? pairs.slice(0, 1) : pairs).map(([a, b]) => ({
    dx: b[0] - a[0],
    len: Math.hypot(b[0] - a[0], b[1] - a[1]),
    x: (a[0] + b[0]) / 2,
    y: (a[1] + b[1]) / 2,
  }));
  const best = maxBy(segments, s => s.len) ?? requireAt(segments, 0);
  return Math.abs(best.dx) < 0.5
    ? { x: best.x + 4, y: best.y, "text-anchor": "start" }
    : { x: best.x, y: best.y - 6, "text-anchor": "middle" };
}

function clearHorizontalLabelX(
  pts: EdgePolyline, label: string, bounds: readonly LabelBlocker[], x: number, y: number,
): number {
  const [ax, ay] = requireAt(pts, 0);
  const [bx, by] = requireAt(pts, 1);
  if (pts.length !== 2 || ay !== by) return x;

  const halfWidth = edgeLabelWidth(label) / 2;
  const left = Math.min(ax, bx);
  const right = Math.max(ax, bx);
  const obstacles = bounds
    .filter(bounds => bounds.y0 - 5 - EDGE_LABEL < y && y < bounds.y1 + 5 + EDGE_LABEL)
    .map(bounds => [bounds.x0, bounds.x1] as Interval);
  if (!obstacles.some(([start, end]) => start < x + halfWidth + EDGE_LABEL
    && end > x - halfWidth - EDGE_LABEL)) return x;
  return placeInFreeIntervals(
    [left, right], obstacles, x, halfWidth + EDGE_LABEL, "closest-midpoint", { includePoints: true },
  ) ?? x;
}

function clearVerticalLabelY(
  pts: EdgePolyline, label: string, blockers: readonly LabelBlocker[], x: number, y: number,
): number {
  const wireX = x - 4;
  const textRight = x + edgeLabelWidth(label);
  const halfHeight = EDGE_LABEL;
  const run = adjacentPairs(pts).find(([a, b]) =>
    a[0] === wireX && b[0] === wireX && Math.min(a[1], b[1]) <= y && y <= Math.max(a[1], b[1]));
  if (!run) return y;
  const [top, bottom] = [Math.min(run[0][1], run[1][1]), Math.max(run[0][1], run[1][1])];
  const bands = blockers.filter(b => b.x0 < textRight && wireX < b.x1 && b.y0 < bottom && top < b.y1);
  if (!bands.some(b => b.y0 < y + halfHeight && y - halfHeight < b.y1)) return y;

  return placeInFreeIntervals(
    [top, bottom],
    bands.map(b => [b.y0, b.y1] as Interval),
    y,
    halfHeight,
    "widest",
  ) ?? y;
}

function clearHorizontalLabelFromWires(
  pts: EdgePolyline, label: string, wires: readonly LabelBlocker[], x: number, y: number,
): number {
  const wireY = y + 6;
  const halfWidth = edgeLabelWidth(label) / 2;
  const halfHeight = EDGE_LABEL / 2;
  const run = adjacentPairs(pts).find(([a, b]) =>
    a[1] === wireY && b[1] === wireY && Math.min(a[0], b[0]) <= x && x <= Math.max(a[0], b[0]));
  if (!run) return x;
  const [left, right] = [Math.min(run[0][0], run[1][0]), Math.max(run[0][0], run[1][0])];
  const bands = wires.filter(w => w.y0 < y + halfHeight && y - halfHeight < w.y1 && w.x0 < right && left < w.x1);
  if (!bands.some(w => w.x0 < x + halfWidth && x - halfWidth < w.x1)) return x;
  return placeInFreeIntervals(
    [left, right], bands.map(w => [w.x0, w.x1] as Interval), x, halfWidth, "closest", { includePoints: true },
  ) ?? x;
}

export function positionEdgeLabel(
  pts: EdgePolyline,
  label: string,
  nearSource: boolean,
  bounds: readonly LabelBlocker[],
  blockers: readonly LabelBlocker[],
  wires: readonly LabelBlocker[] = [],
) {
  const position = edgeLabelPosition(pts, nearSource);
  const vertical = position["text-anchor"] === "start";
  const x = clearHorizontalLabelX(pts, label, bounds, position.x, position.y);
  return {
    ...position,
    x: vertical ? x : clearHorizontalLabelFromWires(pts, label, wires, x, position.y),
    y: vertical ? clearVerticalLabelY(pts, label, [...blockers, ...wires], position.x, position.y) : position.y,
  };
}
