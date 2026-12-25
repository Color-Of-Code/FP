import { isControlFlow, isNoteAttachment, type GEdge, ARROW_DEPTH, CORNER_RADIUS } from "../types.ts";
import type { RoutedEdge } from "../layout/types.ts";
import { adjacentPairs, requireAt } from "../lib/fp.ts";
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

type Point = RoutedEdge["path"][number];

interface WireRun {
  wire: number;
  segment: number;
  a: Point;
  b: Point;
  dashed: boolean;
}

interface CrossingPoint {
  x: number;
  y: number;
}

const isDashed = (edge: GEdge): boolean => isNoteAttachment(edge) || isControlFlow(edge);

const between = (value: number, a: number, b: number, inset: number): boolean =>
  value > Math.min(a, b) + inset && value < Math.max(a, b) - inset;

function findCrossingPoint(horizontal: WireRun, vertical: WireRun): CrossingPoint | undefined {
  const x = vertical.a[0];
  const y = horizontal.a[1];
  return horizontal.wire !== vertical.wire &&
    between(x, horizontal.a[0], horizontal.b[0], 0) &&
    between(y, vertical.a[1], vertical.b[1], 0)
    ? { x, y }
    : undefined;
}

function jumpCandidate(
  over: WireRun,
  under: WireRun,
  point: CrossingPoint,
  horizontal: boolean,
): WireCrossing | undefined {
  const axis = horizontal ? 0 : 1;
  const across = horizontal ? 1 : 0;
  const alongValue = horizontal ? point.x : point.y;
  const acrossValue = horizontal ? point.y : point.x;
  if (!between(alongValue, over.a[axis], over.b[axis], JUMP_RADIUS)) return undefined;
  const directions = horizontal ? ([-1, 1] as const) : ([1, -1] as const);
  const bulge = directions.find((sign) =>
    between(acrossValue + sign * JUMP_RADIUS, under.a[across], under.b[across], UNDERPASS_HALF_GAP),
  );
  return bulge === undefined
    ? undefined
    : {
        x: point.x,
        y: point.y,
        over: over.wire,
        under: under.wire,
        segment: over.segment,
        horizontal,
        bulge,
      };
}

function decideCrossingPair(horizontal: WireRun, vertical: WireRun): WireCrossing | undefined {
  const point = findCrossingPoint(horizontal, vertical);
  if (!point) return undefined;

  const candidate = (isHorizontal: boolean) =>
    jumpCandidate(
      isHorizontal ? horizontal : vertical,
      isHorizontal ? vertical : horizontal,
      point,
      isHorizontal,
    );
  return horizontal.dashed === vertical.dashed
    ? (candidate(true) ?? candidate(false))
    : candidate(horizontal.dashed);
}

function removeCrowdedJumps(crossings: readonly WireCrossing[]): WireCrossing[] {
  return crossings.filter((crossing, i) =>
    crossings.every(
      (other, j) =>
        i === j || Math.hypot(crossing.x - other.x, crossing.y - other.y) > 2 * JUMP_RADIUS,
    ),
  );
}

export function wireCrossings(wires: readonly RoutedEdge[]): WireCrossing[] {
  const runs = wires.flatMap(({ edge, path }, wire) => {
    const points = isNoteAttachment(edge) ? path : shortenEnd(path, ARROW_DEPTH);
    const corners = cornersOf(points, isNoteAttachment(edge) ? 0 : CORNER_RADIUS);
    return adjacentPairs(points).map(([a0, end], segment): WireRun => {
      const a = corners[segment]?.after ?? a0;
      const b = corners[segment + 1]?.before ?? end;
      return { wire, segment, a, b, dashed: isDashed(edge) };
    });
  });
  const horizontal = runs.filter(({ a, b }) => a[1] === b[1]);
  const vertical = runs.filter(({ a, b }) => a[0] === b[0]);
  const candidates = horizontal.flatMap((h) =>
    vertical.flatMap((v) => {
      const crossing = decideCrossingPair(h, v);
      return crossing ? [crossing] : [];
    }),
  );
  return removeCrowdedJumps(candidates);
}
