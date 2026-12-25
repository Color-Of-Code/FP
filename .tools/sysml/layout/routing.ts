/**
 * Orthogonal wire routing helpers used when layout rewrites edges itself
 * (lane diagrams).  A wire leaves its source along the source's outward
 * direction and arrives at its target against the target's outward direction,
 * so an arrowhead always points into the border it touches.
 */

import { adjacentPairs, requireAt } from "../lib/fp.ts";
import { ARROW_APPROACH } from "../types.ts";

export type Point = readonly [number, number];
export type Vec = readonly [number, number];

/** A point on a node border together with the direction pointing away from that node. */
export interface Port {
  readonly point: Point;
  readonly outward: Vec;
}

export interface Box {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

const horizontal = (v: Vec): boolean => v[1] === 0;
const add = (p: Point, v: Vec, k: number): Point => [p[0] + v[0] * k, p[1] + v[1] * k];
const swap = (p: Point): Point => [p[1], p[0]];

/** Remove consecutive duplicates and middle points of straight runs. */
export function simplify(pts: readonly Point[]): Point[] {
  const dedup = pts.filter((p, i) => i === 0 || p[0] !== pts[i - 1]![0] || p[1] !== pts[i - 1]![1]);
  return dedup.filter((p, i) => {
    if (i === 0 || i === dedup.length - 1) return true;
    const a = dedup[i - 1]!, b = dedup[i + 1]!;
    return !((a[0] === p[0] && p[0] === b[0]) || (a[1] === p[1] && p[1] === b[1]));
  });
}

/**
 * Route from `from` to `to`: leave along `from.outward`, arrive travelling
 * against `to.outward`, with a final straight run of at least `approach`.
 */
export function routeBetween(from: Port, to: Port, approach: number = ARROW_APPROACH): Point[] {
  const [sx, sy] = from.point;
  const [tx, ty] = to.point;
  const ao = from.outward, bo = to.outward;

  if (horizontal(ao) && horizontal(bo)) {
    if (ao[0] !== -bo[0]) {
      // Same-facing ports: a U around whichever end sticks out further.
      const x = ao[0] > 0 ? Math.max(sx, tx) + approach : Math.min(sx, tx) - approach;
      return simplify([from.point, [x, sy], [x, ty], to.point]);
    }
    const gap = ao[0] * (tx - sx); // distance from source to target along the source's direction
    if (sy === ty && gap > 0) return [from.point, to.point];
    if (gap >= 2 * approach) {
      const x = (sx + tx) / 2;
      return simplify([from.point, [x, sy], [x, ty], to.point]);
    }
    // Not enough room (or the target is behind): leave forward, shift sideways, come back.
    const out = sx + ao[0] * approach, into = tx + bo[0] * approach;
    const y = (sy + ty) / 2;
    return simplify([from.point, [out, sy], [out, y], [into, y], [into, ty], to.point]);
  }
  if (!horizontal(ao) && !horizontal(bo)) {
    return routeBetween(
      { point: swap(from.point), outward: swap(ao) },
      { point: swap(to.point), outward: swap(bo) },
      approach,
    ).map(swap);
  }

  // Perpendicular: a single bend when the target lies ahead of the source and
  // the bend leaves room for the final run, otherwise go via approach points.
  const [cx, cy] = horizontal(ao) ? [tx, sy] : [sx, ty];
  const ahead = (cx - sx) * ao[0] + (cy - sy) * ao[1] > 0;
  const room = (cx - tx) * bo[0] + (cy - ty) * bo[1] >= approach;
  if (ahead && room) return simplify([from.point, [cx, cy], to.point]);

  const p1 = add(from.point, ao, approach);
  const p2 = add(to.point, bo, approach);
  const corner: Point = horizontal(ao) ? [p1[0], p2[1]] : [p2[0], p1[1]];
  return simplify([from.point, p1, corner, p2, to.point]);
}

const overlaps = (a: Point, b: Point, box: Box): boolean =>
  Math.max(a[0], b[0]) > box.x0 && Math.min(a[0], b[0]) < box.x1 &&
  Math.max(a[1], b[1]) > box.y0 && Math.min(a[1], b[1]) < box.y1;

const inflate = (b: Box, by: number): Box => ({ x0: b.x0 - by, y0: b.y0 - by, x1: b.x1 + by, y1: b.y1 + by });

const clear = (pts: readonly Point[], boxes: readonly Box[]): boolean =>
  pts.slice(1).every((q, i) => boxes.every(b => !overlaps(pts[i]!, q, b)));

export function pathClearsBoxes(path: readonly Point[], boxes: readonly Box[], clearance = 0): boolean {
  return clear(path, boxes.map(box => inflate(box, clearance)));
}

const BEND_PENALTY = 24;


/** Unit step for each of the four travel directions. */
const STEPS: readonly Vec[] = [[-1, 0], [1, 0], [0, -1], [0, 1]];

const directionOf = (v: Vec): number => STEPS.findIndex(s => s[0] === v[0] && s[1] === v[1]);

const unique = (values: readonly number[]): number[] =>
  [...new Set(values)].sort((a, b) => a - b);

/**
 * Shortest orthogonal route (length plus a penalty per bend) from `from` to
 * `to` that stays out of `keepOut`: Dijkstra over the grid spanned by the box
 * edges and the two approach points.  The wire leaves along `from.outward`
 * and arrives against `to.outward`, each with `approach` of straight run.
 */
/* eslint-disable functional/immutable-data, functional/no-loop-statements, functional/no-let --
   Dijkstra keeps its frontier and best-cost table in local mutable state. */
function gridRoute(
  from: Port,
  to: Port,
  keepOut: readonly Box[],
  approach: number,
): Point[] | undefined {
  const p1 = add(from.point, from.outward, approach);
  const p2 = add(to.point, to.outward, approach);
  const xs = unique([p1[0], p2[0], ...keepOut.flatMap(b => [b.x0, b.x1])]);
  const ys = unique([p1[1], p2[1], ...keepOut.flatMap(b => [b.y0, b.y1])]);
  const inside = (x: number, y: number): boolean =>
    keepOut.some(b => x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1);
  const key = (xi: number, yi: number, d: number): number => (yi * xs.length + xi) * 4 + d;
  const startX = xs.indexOf(p1[0]), startY = ys.indexOf(p1[1]);
  const goalX = xs.indexOf(p2[0]), goalY = ys.indexOf(p2[1]);
  const startDir = directionOf(from.outward);
  const goalDir = directionOf([-to.outward[0], -to.outward[1]]);

  interface State { xi: number; yi: number; d: number; cost: number; prev: number }
  const best = new Map<number, State>();
  const open: State[] = [{ xi: startX, yi: startY, d: startDir, cost: 0, prev: -1 }];
  best.set(key(startX, startY, startDir), open[0]!);
  const done = new Set<number>();

  // Small graph (box edges only), so a linear scan for the cheapest open state is fast enough.
  while (open.length > 0) {
    const i = open.reduce((m, st, k) => (st.cost < open[m]!.cost ? k : m), 0);
    const cur = open.splice(i, 1)[0]!;
    const curKey = key(cur.xi, cur.yi, cur.d);
    if (done.has(curKey)) continue;
    done.add(curKey);
    if (cur.xi === goalX && cur.yi === goalY) {
      const rev: Point[] = [];
      for (let st: State | undefined = cur; st; st = st.prev < 0 ? undefined : best.get(st.prev)) {
        rev.push([xs[st.xi]!, ys[st.yi]!]);
      }
      return simplify([from.point, ...rev.reverse(), to.point]);
    }
    STEPS.forEach(([dx, dy], d) => {
      if (STEPS[d]![0] === -STEPS[cur.d]![0] && STEPS[d]![1] === -STEPS[cur.d]![1]) return; // no U-turns
      const nx = cur.xi + dx, ny = cur.yi + dy;
      if (nx < 0 || ny < 0 || nx >= xs.length || ny >= ys.length) return;
      const a: Point = [xs[cur.xi]!, ys[cur.yi]!], b: Point = [xs[nx]!, ys[ny]!];
      if (inside(b[0], b[1]) || keepOut.some(k => overlaps(a, b, k))) return;
      const turnsAtGoal = nx === goalX && ny === goalY && d !== goalDir;
      const cost = cur.cost + Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1])
        + (d === cur.d ? 0 : BEND_PENALTY) + (turnsAtGoal ? BEND_PENALTY : 0);
      const nk = key(nx, ny, d);
      const known = best.get(nk);
      if (known && known.cost <= cost) return;
      const next = { xi: nx, yi: ny, d, cost, prev: curKey };
      best.set(nk, next);
      open.push(next);
    });
  }
  return undefined;
}
/* eslint-enable functional/immutable-data, functional/no-loop-statements, functional/no-let */

/**
 * Route from `from` to `to` like `routeBetween`, but keep every wire run at
 * least `clearance` away from `boxes` (all nodes except the two endpoints).
 * Uses the default route when it is clear, otherwise the cheapest route
 * through the gaps between the boxes.  Undefined when no clear route exists.
 */
export function findClearRoute(
  from: Port,
  to: Port,
  boxes: readonly Box[],
  clearance: number,
  approach: number = ARROW_APPROACH,
): Point[] | undefined {
  const keepOut = boxes.map(b => inflate(b, clearance));
  const base = routeBetween(from, to, approach);
  return clear(base, keepOut) ? base : gridRoute(from, to, keepOut, approach);
}

/** Number of points where a horizontal run of one wire crosses a vertical run of another. */
export function countRouteCrossings(wires: readonly { readonly path: readonly Point[] }[]): number {
  const segments = wires.flatMap(({ path }, wire) => adjacentPairs(path).map(([a, b]) => ({
    wire, a, b,
  })));
  const vertical = segments.filter(({ a, b }) => a[0] === b[0] && a[1] !== b[1]);
  return segments.reduce((count, { a, b, wire }) => a[1] !== b[1] ? count
    : count + vertical.filter(v => v.wire !== wire && !pathClearsBoxes([a, b], [{
      x0: v.a[0], x1: v.a[0], y0: Math.min(v.a[1], v.b[1]), y1: Math.max(v.a[1], v.b[1]),
    }])).length, 0);
}
