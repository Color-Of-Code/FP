import { type GEdge, ARROW_DEPTH, CORNER_RADIUS } from "../types.ts";
import type { EdgePolyline } from "../layout/types.ts";
import { requireAt } from "../lib/fp.ts";
import { JUMP_RADIUS, UNDERPASS_HALF_GAP, cornersOf, shortenEnd } from "./wires.ts";

export interface WireCrossing {
  x: number;
  y: number;
  over: number;
  under: number;
  segment: number;
  horizontal: boolean;
  bulge: 1 | -1;
}

const isDashed = (edge: GEdge): boolean => Boolean(edge.isNoteAttachment) || !edge.isObjectFlow;

export function wireCrossings(edges: readonly GEdge[], paths: readonly EdgePolyline[]): WireCrossing[] {
  const runs = paths.flatMap((pts, wire) => {
    const edge = requireAt(edges, wire);
    const points = edge.isNoteAttachment ? pts : shortenEnd(pts, ARROW_DEPTH);
    const corners = cornersOf(points, edge.isNoteAttachment ? 0 : CORNER_RADIUS);
    return points.slice(1).map((end, segment) => {
      const a = corners[segment]?.after ?? requireAt(points, segment);
      const b = corners[segment + 1]?.before ?? end;
      return { wire, segment, a, b, dashed: isDashed(edge) };
    });
  });
  const between = (value: number, a: number, b: number, inset: number) =>
    value > Math.min(a, b) + inset && value < Math.max(a, b) - inset;
  const horizontal = runs.filter(({ a, b }) => a[1] === b[1]);
  const vertical = runs.filter(({ a, b }) => a[0] === b[0]);
  const crosses = horizontal.flatMap(h => vertical.flatMap(v => {
    const x = v.a[0], y = h.a[1];
    if (h.wire === v.wire || !between(x, h.a[0], h.b[0], 0) || !between(y, v.a[1], v.b[1], 0)) return [];
    const candidate = (isHorizontal: boolean): WireCrossing | undefined => {
      const over = isHorizontal ? h : v, under = isHorizontal ? v : h;
      const axis = isHorizontal ? 0 : 1, across = isHorizontal ? 1 : 0;
      const alongValue = isHorizontal ? x : y, acrossValue = isHorizontal ? y : x;
      if (!between(alongValue, over.a[axis], over.b[axis], JUMP_RADIUS)) return undefined;
      // Prefer up for a horizontal hop and right for a vertical one.
      const directions = isHorizontal ? [-1, 1] as const : [1, -1] as const;
      const bulge = directions.find(sign => between(acrossValue + sign * JUMP_RADIUS,
        under.a[across], under.b[across], UNDERPASS_HALF_GAP));
      return bulge === undefined ? undefined
        : { x, y, over: over.wire, under: under.wire, segment: over.segment, horizontal: isHorizontal, bulge };
    };
    const crossing = h.dashed === v.dashed
      ? candidate(true) ?? candidate(false)
      : candidate(h.dashed);
    return crossing ? [crossing] : [];
  }));
  return crosses.filter((cross, i) => crosses.every((other, j) =>
    i === j || Math.hypot(cross.x - other.x, cross.y - other.y) > 2 * JUMP_RADIUS));
}
