import { adjacentPairs, requireAt } from "../lib/fp.ts";
import type { EdgePolyline, RoutedEdge } from "../layout/types.ts";
import { ARROW_DEPTH, CORNER_RADIUS, isNoteAttachment, type GEdge } from "../types.ts";

export type WirePoint = EdgePolyline[number];

export interface PreparedWireSegment {
  readonly a: WirePoint;
  readonly b: WirePoint;
}

export interface WireCorner {
  readonly before: WirePoint;
  readonly after: WirePoint;
}

export interface PreparedWire {
  readonly edge: GEdge;
  readonly path: EdgePolyline;
  readonly points: EdgePolyline;
  readonly corners: readonly (WireCorner | undefined)[];
  readonly segments: readonly PreparedWireSegment[];
}

export function shortenEnd(
  pts: readonly (readonly [number, number])[],
  depth: number,
): [number, number][] {
  if (pts.length < 2) return pts.map(p => [p[0], p[1]] as [number, number]);
  const [px, py] = requireAt(pts, pts.length - 2);
  const [ex, ey] = requireAt(pts, pts.length - 1);
  const dx = ex - px;
  const dy = ey - py;
  const len = Math.hypot(dx, dy) || 1;
  const k = Math.max(0, len - depth) / len;
  return [
    ...pts.slice(0, -1).map(p => [p[0], p[1]] as [number, number]),
    [px + dx * k, py + dy * k],
  ];
}

function roundedCorner(
  a: WirePoint,
  b: WirePoint,
  c: WirePoint,
  radius: number,
): { before: WirePoint; after: WirePoint } | undefined {
  const ix = b[0] - a[0];
  const iy = b[1] - a[1];
  const ox = c[0] - b[0];
  const oy = c[1] - b[1];
  if (Math.abs(ix * oy - iy * ox) < 0.01) return undefined;
  const input = Math.hypot(ix, iy);
  const output = Math.hypot(ox, oy);
  const r = Math.min(radius, input / 2, output / 2);
  return {
    before: [b[0] - ix / input * r, b[1] - iy / input * r],
    after: [b[0] + ox / output * r, b[1] + oy / output * r],
  };
}

function cornersOf(
  pts: EdgePolyline,
  radius: number,
): PreparedWire["corners"] {
  return pts.map((point, i) => {
    const prev = pts[i - 1];
    const next = pts[i + 1];
    return radius > 0 && prev && next
      ? roundedCorner(prev, point, next, radius)
      : undefined;
  });
}

export function prepareWire(wire: RoutedEdge): PreparedWire {
  const note = isNoteAttachment(wire.edge);
  const points = note
    ? [...wire.path]
    : shortenEnd(wire.path, ARROW_DEPTH);
  const corners = cornersOf(points, note ? 0 : CORNER_RADIUS);
  const segments = adjacentPairs(points).map(([a0, b], i) => ({
    a: corners[i]?.after ?? a0,
    b: corners[i + 1]?.before ?? b,
  }));
  return { edge: wire.edge, path: wire.path, points, corners, segments };
}
