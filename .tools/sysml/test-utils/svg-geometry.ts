/**
 * Geometry audit for rendered diagram SVGs.
 *
 * Checks what the eye checks: every wire starts and ends on a node or pin
 * border, an arrow tip enters the shape it touches (not along or away from
 * it), no wire runs through a node, no wire ends in a corner, no arrowhead is
 * left without a straight run, and no two nodes overlap.
 *
 * Works on the SVG text produced by the renderer, so it covers layout,
 * routing and drawing together.
 */

import { ARROW_DEPTH } from "../types.ts";

type Pt = readonly [number, number];

type Shape =
  | { kind: "rect"; x: number; y: number; w: number; h: number; pin: boolean }
  | { kind: "poly"; pts: readonly Pt[] }
  | { kind: "circle"; cx: number; cy: number; r: number };

interface Wire {
  /** Polyline through the path's vertices (curve control points included). */
  pts: Pt[];
  hasArrow: boolean;
}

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

const TOUCH = 0.6;      // max distance for "touching"
const CORNER = 6;       // wires must stay this far from node corners
const PIN_SIZE = 8;

// ── Parsing ────────────────────────────────────────────────────────────────

const num = (s: string): number => Number.parseFloat(s);

function attr(tag: string, name: string): string | undefined {
  return new RegExp(`\\b${name}="([^"]*)"`).exec(tag)?.[1];
}

function parseShapes(svg: string): Shape[] {
  const rects = [...svg.matchAll(/<rect\b[^>]*>/g)].map(m => m[0]).flatMap((tag, i): Shape[] => {
    if (i === 0) return []; // diagram frame
    if ((attr(tag, "fill") ?? "").includes("fp-lane")) return [];
    const [x, y, w, h] = ["x", "y", "width", "height"].map(k => num(attr(tag, k) ?? "NaN"));
    return [{ kind: "rect", x: x!, y: y!, w: w!, h: h!, pin: w === PIN_SIZE && h === PIN_SIZE }];
  });
  const polys = [...svg.matchAll(/<polygon\b[^>]*>/g)].map((m): Shape => ({
    kind: "poly",
    pts: (attr(m[0], "points") ?? "").trim().split(/\s+/).map(p => p.split(",").map(num) as unknown as Pt),
  }));
  const circles = [...svg.matchAll(/<circle\b[^>]*>/g)].map((m): Shape => ({
    kind: "circle", cx: num(attr(m[0], "cx") ?? "0"), cy: num(attr(m[0], "cy") ?? "0"), r: num(attr(m[0], "r") ?? "0"),
  }));
  return [...rects, ...polys, ...circles];
}

function parseWires(svg: string): Wire[] {
  return [...svg.matchAll(/<g class="edge[^"]*">\s*<path\b([^>]*)>/g)].flatMap((m): Wire[] => {
    const d = attr(m[1]!, "d");
    if (!d) return [];
    const pts = [...d.matchAll(/([MLQA])\s*([-\d.,\s]+)/g)].flatMap((seg): Pt[] => {
      const nums = seg[2]!.trim().split(/[\s,]+/).map(num);
      if (seg[1] === "A") {
        // The renderer emits axis-aligned semicircles for line jumps.
        const [rx, ry, , , sweep, x, y] = nums;
        const prev = /([-\d.]+),([-\d.]+)$/.exec(d.slice(0, seg.index).trimEnd());
        const px = Number(prev?.[1]), py = Number(prev?.[2]);
        const apex: Pt = y === py
          ? [(px + x!) / 2, py + Math.sign(px - x!) * (sweep ? 1 : -1) * ry!]
          : [px + Math.sign(y! - py) * (sweep ? 1 : -1) * rx!, (py + y!) / 2];
        return [apex, [x!, y!]];
      }
      const pairs = nums.reduce<Pt[]>((acc, v, i) => (i % 2 === 0 ? [...acc, [v, nums[i + 1]!]] : acc), []);
      return pairs; // Q contributes its control point (the true corner) and its end
    });
    return [{ pts, hasArrow: attr(m[1]!, "marker-end") !== undefined }];
  });
}

// ── Geometry ───────────────────────────────────────────────────────────────

const segDist = ([px, py]: Pt, [ax, ay]: Pt, [bx, by]: Pt): number => {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
};

const corners = (s: Extract<Shape, { kind: "rect" }>): Pt[] =>
  [[s.x, s.y], [s.x + s.w, s.y], [s.x + s.w, s.y + s.h], [s.x, s.y + s.h]];

const outline = (s: Shape): Pt[] =>
  s.kind === "rect" ? corners(s) : s.kind === "poly" ? [...s.pts] : [];

function distanceToBorder(p: Pt, s: Shape): number {
  if (s.kind === "circle") return Math.abs(Math.hypot(p[0] - s.cx, p[1] - s.cy) - s.r);
  const o = outline(s);
  return Math.min(...o.map((a, i) => segDist(p, a, o[(i + 1) % o.length]!)));
}

function contains(p: Pt, s: Shape): boolean {
  if (s.kind === "circle") return Math.hypot(p[0] - s.cx, p[1] - s.cy) < s.r;
  if (s.kind === "rect") return p[0] > s.x && p[0] < s.x + s.w && p[1] > s.y && p[1] < s.y + s.h;
  const o = s.pts;
  return o.reduce((inside, a, i) => {
    const b = o[(i + 1) % o.length]!;
    return (a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]
      ? !inside : inside;
  }, false);
}

/** True when the segment passes through the rectangle's interior (shrunk by `by`). */
function crossesInterior(a: Pt, b: Pt, s: Extract<Shape, { kind: "rect" }>, by: number): boolean {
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

const fmt = (p: Pt): string => `(${p[0].toFixed(1)}, ${p[1].toFixed(1)})`;

// ── Audit ──────────────────────────────────────────────────────────────────

export function auditSvg(svg: string): Finding[] {
  const geometry = svg.replace(/<mask\b[^>]*>[\s\S]*?<\/mask>/g, "");
  const shapes = parseShapes(geometry);
  const nodes = shapes.filter((s): s is Extract<Shape, { kind: "rect" }> => s.kind === "rect" && !s.pin);

  const wireFindings = parseWires(geometry).flatMap((wire): Finding[] => {
    const { pts, hasArrow } = wire;
    if (pts.length < 2) return [];
    const first = pts[0]!;
    const last = pts[pts.length - 1]!, before = pts[pts.length - 2]!;
    const len = Math.hypot(last[0] - before[0], last[1] - before[1]);
    const found: Finding[] = [];
    // eslint-disable-next-line functional/immutable-data
    const add = (kind: Finding["kind"], detail: string): number => found.push({ kind, detail });

    if (hasArrow && len < 0.5) {
      add("collapsed", `final segment at ${fmt(last)} has no length, so the arrowhead has no direction`);
      return found;
    }
    const dir: Pt = len === 0 ? [0, 0] : [(last[0] - before[0]) / len, (last[1] - before[1]) / len];
    // The marker starts at the path end and extends ARROW_DEPTH further.
    const tip: Pt = hasArrow ? [last[0] + dir[0] * ARROW_DEPTH, last[1] + dir[1] * ARROW_DEPTH] : last;

    const touching = (p: Pt): Shape[] => shapes.filter(s => distanceToBorder(p, s) <= TOUCH);
    const endShapes = touching(tip);
    const startShapes = touching(first);
    if (endShapes.length === 0) add("contact", `wire end ${fmt(tip)} touches no node or pin`);
    if (startShapes.length === 0) add("contact", `wire start ${fmt(first)} touches no node or pin`);

    if (hasArrow && endShapes.length > 0) {
      const ahead: Pt = [tip[0] + dir[0] * 1.5, tip[1] + dir[1] * 1.5];
      const behind: Pt = [tip[0] - dir[0] * 3, tip[1] - dir[1] * 3];
      if (!endShapes.some(s => contains(ahead, s)) || endShapes.some(s => contains(behind, s))) {
        add("entry", `arrow tip ${fmt(tip)} does not enter the shape it touches`);
      }
    }
    [{ p: tip, hit: endShapes, which: "end" }, { p: first, hit: startShapes, which: "start" }].forEach(({ p, hit, which }) => {
      const corner = hit.flatMap(s => (s.kind === "rect" && !s.pin ? corners(s) : []))
        .some(c => Math.hypot(p[0] - c[0], p[1] - c[1]) < CORNER);
      if (corner) add("corner", `wire ${which} ${fmt(p)} is within ${CORNER} of a node corner`);
    });

    pts.slice(1).forEach((q, i) => {
      const p = pts[i]!;
      const hit = nodes.find(n => crossesInterior(p, q, n, 1.5));
      if (hit) add("through-node", `wire segment ${fmt(p)}→${fmt(q)} crosses the node at (${hit.x}, ${hit.y})`);
    });
    return found;
  });

  const overlaps = nodes.flatMap((a, i) => nodes.slice(i + 1).flatMap((b): Finding[] =>
    a.x + 1 < b.x + b.w && b.x + 1 < a.x + a.w && a.y + 1 < b.y + b.h && b.y + 1 < a.y + a.h
      ? [{ kind: "overlap", detail: `nodes at (${a.x}, ${a.y}) and (${b.x}, ${b.y}) overlap` }]
      : []));

  return [...wireFindings, ...overlaps];
}
