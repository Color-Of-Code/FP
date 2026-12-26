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

type LabelRun = readonly [EdgePolyline[number], EdgePolyline[number]];

function selectLabelRun(pts: EdgePolyline, nearSource: boolean): LabelRun {
  const pairs = adjacentPairs(pts);
  const runs = nearSource ? pairs.slice(0, 1) : pairs;
  return maxBy(runs, ([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]))
    ?? requireAt(runs, 0);
}

/** Put the label above a horizontal run or beside a vertical one. */
function positionOnLabelRun([a, b]: LabelRun) {
  const dx = b[0] - a[0];
  const x = (a[0] + b[0]) / 2;
  const y = (a[1] + b[1]) / 2;
  return Math.abs(dx) < 0.5
    ? { x: x + 4, y, "text-anchor": "start" }
    : { x, y: y - 6, "text-anchor": "middle" };
}

export function edgeLabelPosition(pts: EdgePolyline, nearSource: boolean) {
  return positionOnLabelRun(selectLabelRun(pts, nearSource));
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
  run: LabelRun, label: string, blockers: readonly LabelBlocker[], x: number, y: number,
): number {
  if (run[0][0] !== run[1][0]) return y;
  const wireX = run[0][0];
  const textRight = x + edgeLabelWidth(label);
  const halfHeight = EDGE_LABEL;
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
  run: LabelRun, label: string, wires: readonly LabelBlocker[], x: number, y: number,
): number {
  if (run[0][1] !== run[1][1]) return x;
  const halfWidth = edgeLabelWidth(label) / 2;
  const halfHeight = EDGE_LABEL / 2;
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
  const run = selectLabelRun(pts, nearSource);
  const position = positionOnLabelRun(run);
  const vertical = position["text-anchor"] === "start";
  const x = clearHorizontalLabelX(pts, label, bounds, position.x, position.y);
  return {
    ...position,
    x: vertical ? x : clearHorizontalLabelFromWires(run, label, wires, x, position.y),
    y: vertical ? clearVerticalLabelY(run, label, [...blockers, ...wires], position.x, position.y) : position.y,
  };
}
