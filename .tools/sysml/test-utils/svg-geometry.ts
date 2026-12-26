/**
 * Geometry audit for rendered diagram SVGs.
 *
 * Checks what the eye checks: every wire starts and ends on a node or pin
 * border, an arrow tip enters the shape it touches (not along or away from
 * it), no wire runs through a block or ends at its corner, no arrowhead is
 * left without a straight run, and no block rectangles overlap.
 *
 * Works on the SVG text produced by the renderer, so it covers layout,
 * routing and drawing together.
 */

import { ARROW_DEPTH } from "../types.ts";
import { adjacentPairs, requireAt } from "../lib/fp.ts";
import type { Point } from "../lib/geometry.ts";
import { readDiagramGeometry, type DiagramGeometry, type Shape, type Wire } from "./read-svg.ts";

type RectShape = Extract<Shape, { kind: "rect" }>;

export interface Finding {
  readonly kind:
    | "contact"        // wire end or start does not touch any shape
    | "entry"          // arrow tip does not point into the shape it touches
    | "collapsed"      // final segment too short to carry the arrowhead's direction
    | "through-node"   // wire crosses a node's interior
    | "corner"         // wire ends at a node corner
    | "overlap";       // two nodes overlap
  readonly detail: string;
}

const WIRE_CONTACT_TOLERANCE = 0.6;
const MIN_CORNER_CLEARANCE = 6;
const ARROW_INSIDE_PROBE_DISTANCE = 1.5;
const ARROW_OUTSIDE_PROBE_DISTANCE = 3;
const MIN_ARROW_SEGMENT_LENGTH = 0.5;
const NODE_INTERIOR_INSET = 1.5;
const NODE_OVERLAP_TOLERANCE = 1;

// ── Geometry ───────────────────────────────────────────────────────────────

const segDist = ([px, py]: Point, [ax, ay]: Point, [bx, by]: Point): number => {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
};

const corners = (s: RectShape): Point[] =>
  [[s.x, s.y], [s.x + s.w, s.y], [s.x + s.w, s.y + s.h], [s.x, s.y + s.h]];

function distanceToBorder(p: Point, s: Shape): number {
  if (s.kind === "circle") return Math.abs(Math.hypot(p[0] - s.cx, p[1] - s.cy) - s.r);
  const outline = s.kind === "rect" ? corners(s) : s.pts;
  return Math.min(...outline.map((a, i) => segDist(p, a, requireAt(outline, (i + 1) % outline.length))));
}

function contains(p: Point, s: Shape): boolean {
  if (s.kind === "circle") return Math.hypot(p[0] - s.cx, p[1] - s.cy) < s.r;
  if (s.kind === "rect") return p[0] > s.x && p[0] < s.x + s.w && p[1] > s.y && p[1] < s.y + s.h;
  const o = s.pts;
  return o.reduce((inside, a, i) => {
    const b = requireAt(o, (i + 1) % o.length);
    return (a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]
      ? !inside : inside;
  }, false);
}

/** True when the segment passes through the rectangle's interior (shrunk by `by`). */
function crossesInterior(a: Point, b: Point, s: RectShape, by: number): boolean {
  const x0 = s.x + by, y0 = s.y + by, x1 = s.x + s.w - by, y1 = s.y + s.h - by;
  if (x1 <= x0 || y1 <= y0) return false;
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const range = ([[-dx, a[0] - x0], [dx, x1 - a[0]], [-dy, a[1] - y0], [dy, y1 - a[1]]] as const).reduce<[number, number] | undefined>(
    (acc, [p, q]) => {
      if (!acc) return acc;
      if (p === 0) return q < 0 ? undefined : acc;
      const t = q / p;
      return p < 0 ? [Math.max(acc[0], t), acc[1]] : [acc[0], Math.min(acc[1], t)];
    },
    [0, 1],
  );
  return range !== undefined && range[0] < range[1];
}

const fmt = ([x, y]: Point): string => `(${x.toFixed(1)}, ${y.toFixed(1)})`;

// ── Audit ──────────────────────────────────────────────────────────────────

const isNodeRect = (shape: Shape): shape is RectShape => shape.kind === "rect" && !shape.pin;

function arrowEnters(tip: Point, direction: Point, touching: readonly Shape[]): boolean {
  const [x, y] = tip;
  const [dx, dy] = direction;
  const ahead: Point = [x + dx * ARROW_INSIDE_PROBE_DISTANCE, y + dy * ARROW_INSIDE_PROBE_DISTANCE];
  const behind: Point = [x - dx * ARROW_OUTSIDE_PROBE_DISTANCE, y - dy * ARROW_OUTSIDE_PROBE_DISTANCE];
  return touching.some(shape => contains(ahead, shape)) && !touching.some(shape => contains(behind, shape));
}

function auditWire({ pts, hasArrow }: Wire, shapes: readonly Shape[], nodes: readonly RectShape[]): Finding[] {
  const [start] = pts;
  const end = requireAt(pts, pts.length - 1);
  const before = requireAt(pts, pts.length - 2);
  const dx = end[0] - before[0], dy = end[1] - before[1];
  const length = Math.hypot(dx, dy);
  if (hasArrow && length < MIN_ARROW_SEGMENT_LENGTH) {
    return [{ kind: "collapsed", detail: `final segment at ${fmt(end)} has no length, so the arrowhead has no direction` }];
  }

  const dir: Point = length === 0 ? [0, 0] : [dx / length, dy / length];
  // The marker starts at the path end and extends ARROW_DEPTH further.
  const tip: Point = hasArrow ? [end[0] + dir[0] * ARROW_DEPTH, end[1] + dir[1] * ARROW_DEPTH] : end;

  const touching = (point: Point) => shapes.filter(shape => distanceToBorder(point, shape) <= WIRE_CONTACT_TOLERANCE);
  const endShapes = touching(tip);
  const endpoints = [
    { role: "end", point: tip, hits: endShapes },
    { role: "start", point: start, hits: touching(start) },
  ];
  const contacts = endpoints.flatMap(({ role, point, hits }): Finding[] =>
    hits.length === 0 ? [{ kind: "contact", detail: `wire ${role} ${fmt(point)} touches no node or pin` }] : []);
  const entry: Finding[] = hasArrow && endShapes.length > 0 && !arrowEnters(tip, dir, endShapes)
    ? [{ kind: "entry", detail: `arrow tip ${fmt(tip)} does not enter the shape it touches` }] : [];
  const cornersHit = endpoints.flatMap(({ role, point, hits }): Finding[] =>
    hits.filter(isNodeRect).flatMap(corners)
      .some(([x, y]) => Math.hypot(point[0] - x, point[1] - y) < MIN_CORNER_CLEARANCE)
      ? [{ kind: "corner", detail: `wire ${role} ${fmt(point)} is within ${MIN_CORNER_CLEARANCE} of a node corner` }] : []);
  const crossings = adjacentPairs(pts).flatMap(([a, b]): Finding[] => {
    const hit = nodes.find(node => crossesInterior(a, b, node, NODE_INTERIOR_INSET));
    return hit
      ? [{ kind: "through-node", detail: `wire segment ${fmt(a)}→${fmt(b)} crosses the node at (${hit.x}, ${hit.y})` }] : [];
  });
  return [...contacts, ...entry, ...cornersHit, ...crossings];
}

export function auditGeometry({ shapes, wires }: DiagramGeometry): Finding[] {
  const nodes = shapes.filter(isNodeRect);
  const overlaps = nodes.flatMap((a, i) => nodes.slice(i + 1).flatMap((b): Finding[] =>
    a.x + NODE_OVERLAP_TOLERANCE < b.x + b.w && b.x + NODE_OVERLAP_TOLERANCE < a.x + a.w &&
    a.y + NODE_OVERLAP_TOLERANCE < b.y + b.h && b.y + NODE_OVERLAP_TOLERANCE < a.y + a.h
      ? [{ kind: "overlap", detail: `nodes at (${a.x}, ${a.y}) and (${b.x}, ${b.y}) overlap` }]
      : []));

  return [...wires.flatMap(wire => auditWire(wire, shapes, nodes)), ...overlaps];
}

export function auditSvg(svg: string): Finding[] {
  return auditGeometry(readDiagramGeometry(svg));
}
