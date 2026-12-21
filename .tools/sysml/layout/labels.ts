import { EDGE_LABEL, PIN_SZ, type GNode } from "../types.ts";
import { maxBy, requireAt, times } from "../lib/fp.ts";
import type { EdgePolyline } from "./types.ts";

export interface LabelBlocker {
  readonly x0: number;
  readonly x1: number;
  readonly y0: number;
  readonly y1: number;
}

/** Put the label above a horizontal run or beside a vertical one. */
export function edgeLabelPosition(pts: EdgePolyline, nearSource: boolean) {
  const segments = times(nearSource ? 1 : pts.length - 1, i => {
    const [ax, ay] = requireAt(pts, i);
    const [bx, by] = requireAt(pts, i + 1);
    return { dx: bx - ax, len: Math.hypot(bx - ax, by - ay), x: (ax + bx) / 2, y: (ay + by) / 2 };
  });
  const best = maxBy(segments, s => s.len) ?? requireAt(segments, 0);
  return Math.abs(best.dx) < 0.5
    ? { x: best.x + 4, y: best.y, "text-anchor": "start" }
    : { x: best.x, y: best.y - 6, "text-anchor": "middle" };
}

function clearHorizontalLabelX(
  pts: EdgePolyline, label: string, nodes: readonly GNode[], x: number, y: number,
): number {
  const [ax, ay] = requireAt(pts, 0);
  const [bx, by] = requireAt(pts, 1);
  if (pts.length !== 2 || ay !== by) return x;

  const halfWidth = label.length * 2.5;
  const left = Math.min(ax, bx);
  const right = Math.max(ax, bx);
  const obstacles = nodes.flatMap(n =>
    Math.abs(n.y - y) < n.h / 2 + 5 + EDGE_LABEL
      ? [{ left: n.x - n.w / 2 - PIN_SZ / 2, right: n.x + n.w / 2 + PIN_SZ / 2 }]
      : [],
  ).toSorted((a, b) => a.left - b.left);
  if (!obstacles.some(box => box.left < x + halfWidth + EDGE_LABEL
    && box.right > x - halfWidth - EDGE_LABEL)) return x;

  const { best } = [...obstacles, { left: right, right }].reduce<{ start: number; best: number }>(
    ({ start, best }, box) => {
      const end = Math.min(box.left, right);
      const center = (start + end) / 2;
      return {
        start: Math.max(start, box.right),
        best: end - start >= 2 * (halfWidth + EDGE_LABEL) && Math.abs(center - x) < Math.abs(best - x)
          ? center : best,
      };
    }, { start: left, best: Infinity });
  return Number.isFinite(best) ? best : x;
}

function clearVerticalLabelY(
  pts: EdgePolyline, label: string, blockers: readonly LabelBlocker[], x: number, y: number,
): number {
  const wireX = x - 4;
  const textRight = x + label.length * 5;
  const halfHeight = EDGE_LABEL;
  const run = pts.slice(1).map((b, i) => [requireAt(pts, i), b] as const).find(([a, b]) =>
    a[0] === wireX && b[0] === wireX && Math.min(a[1], b[1]) <= y && y <= Math.max(a[1], b[1]));
  if (!run) return y;
  const [top, bottom] = [Math.min(run[0][1], run[1][1]), Math.max(run[0][1], run[1][1])];
  const bands = blockers.filter(b => b.x0 < textRight && wireX < b.x1 && b.y0 < bottom && top < b.y1)
    .toSorted((a, b) => a.y0 - b.y0);
  if (!bands.some(b => b.y0 < y + halfHeight && y - halfHeight < b.y1)) return y;

  const { gaps, start } = bands.reduce<{ gaps: [number, number][]; start: number }>(
    ({ gaps, start }, b) => ({ gaps: [...gaps, [start, Math.max(start, b.y0)]], start: Math.max(start, b.y1) }),
    { gaps: [], start: top });
  const spans: readonly (readonly [number, number])[] = [...gaps, [start, bottom]];
  const widest = maxBy(spans, ([from, to]) => to - from);
  return widest && widest[1] - widest[0] >= 2 * halfHeight ? (widest[0] + widest[1]) / 2 : y;
}

function clearHorizontalLabelFromWires(
  pts: EdgePolyline, label: string, wires: readonly LabelBlocker[], x: number, y: number,
): number {
  const wireY = y + 6;
  const halfWidth = label.length * 2.5 + 2;
  const halfHeight = EDGE_LABEL / 2;
  const run = pts.slice(1).map((b, i) => [requireAt(pts, i), b] as const).find(([a, b]) =>
    a[1] === wireY && b[1] === wireY && Math.min(a[0], b[0]) <= x && x <= Math.max(a[0], b[0]));
  if (!run) return x;
  const [left, right] = [Math.min(run[0][0], run[1][0]), Math.max(run[0][0], run[1][0])];
  const bands = wires.filter(w => w.y0 < y + halfHeight && y - halfHeight < w.y1 && w.x0 < right && left < w.x1)
    .toSorted((a, b) => a.x0 - b.x0);
  if (!bands.some(w => w.x0 < x + halfWidth && x - halfWidth < w.x1)) return x;

  const { gaps, start } = bands.reduce<{ gaps: [number, number][]; start: number }>(
    ({ gaps, start }, w) => ({ gaps: [...gaps, [start, Math.max(start, w.x0)]], start: Math.max(start, w.x1) }),
    { gaps: [], start: left });
  const candidates = [...gaps, [start, right] as [number, number]]
    .filter(([from, to]) => to - from >= 2 * halfWidth)
    .map(([from, to]) => Math.min(Math.max(x, from + halfWidth), to - halfWidth));
  return candidates.length > 0 ? maxBy(candidates, c => -Math.abs(c - x))! : x;
}

export function positionEdgeLabel(
  pts: EdgePolyline,
  label: string,
  nearSource: boolean,
  nodes: readonly GNode[],
  blockers: readonly LabelBlocker[],
  wires: readonly LabelBlocker[] = [],
) {
  const position = edgeLabelPosition(pts, nearSource);
  const vertical = position["text-anchor"] === "start";
  const x = clearHorizontalLabelX(pts, label, nodes, position.x, position.y);
  return {
    ...position,
    x: vertical ? x : clearHorizontalLabelFromWires(pts, label, wires, x, position.y),
    y: vertical ? clearVerticalLabelY(pts, label, [...blockers, ...wires], position.x, position.y) : position.y,
  };
}
