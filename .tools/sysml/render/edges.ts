/**
 * Edge rendering: emit a polyline (M…L…L…L) from the ELK-routed geometry.
 *
 * Endpoints are trimmed inward by ARROW_DEPTH so that the arrowhead tip
 * (markers use `refX="0"`) lands exactly on the visual boundary of the
 * target node or pin square.
 */

import { type GEdge, type GNode, ARROW_DEPTH, CORNER_RADIUS, COL, EDGE_LABEL, PIN_SZ, theme } from "../types.ts";
import type { EdgePolyline } from "../layout/types.ts";
import { maxBy, requireAt, times } from "../lib/fp.ts";
import { appendElement, appendGroup, appendText, type SvgParent } from "../lib/svg.ts";

type Point = EdgePolyline[number];
const JUMP_RADIUS = 3.5;
const UNDERPASS_HALF_GAP = 2.5;
const fmtPoint = ([x, y]: Point): string => `${x.toFixed(1)},${y.toFixed(1)}`;

interface WireCrossing {
  x: number;
  y: number;
  over: number;
  under: number;
  segment: number;
  horizontal: boolean;
  bulge: 1 | -1;
}

function jumpCommands(jumps: readonly WireCrossing[], segment: number, a: Point, b: Point): string {
  return jumps.filter(jump => jump.segment === segment).map(jump => {
    const { x, y, horizontal, bulge } = jump;
    const axis = horizontal ? 0 : 1;
    const forward = b[axis] > a[axis];
    const delta = forward ? JUMP_RADIUS : -JUMP_RADIUS;
    const start: Point = horizontal ? [x - delta, y] : [x, y - delta];
    const end: Point = horizontal ? [x + delta, y] : [x, y + delta];
    const sweep = forward === (horizontal ? bulge < 0 : bulge > 0) ? 1 : 0;
    return { position: Math.abs(start[axis] - a[axis]), d: ` L${fmtPoint(start)} A${JUMP_RADIUS},${JUMP_RADIUS} 0 0,${sweep} ${fmtPoint(end)}` };
  }).toSorted((a, b) => a.position - b.position).map(jump => jump.d).join("");
}

function roundedCorner(a: Point, b: Point, c: Point, radius: number) {
  const [ix, iy] = [b[0] - a[0], b[1] - a[1]];
  const [ox, oy] = [c[0] - b[0], c[1] - b[1]];
  if (Math.abs(ix * oy - iy * ox) < 0.01) return undefined;
  const input = Math.hypot(ix, iy), output = Math.hypot(ox, oy);
  const r = Math.min(radius, input / 2, output / 2);
  return {
    before: [b[0] - ix / input * r, b[1] - iy / input * r] as const,
    after: [b[0] + ox / output * r, b[1] + oy / output * r] as const,
  };
}

// ── Path utilities ─────────────────────────────────────────────────────────

/**
 * Shorten a polyline by `depth` units along its final segment, preserving the
 * direction of approach.  This makes room for the arrowhead.
 */
export function shortenEnd(pts: readonly (readonly [number, number])[], depth: number): [number, number][] {
  if (pts.length < 2) return pts.map(p => [p[0], p[1]] as [number, number]);
  const [px, py] = requireAt(pts, pts.length - 2);
  const [ex, ey] = requireAt(pts, pts.length - 1);
  const dx = ex - px, dy = ey - py;
  const len = Math.hypot(dx, dy) || 1;
  const k = Math.max(0, len - depth) / len;
  return [
    ...pts.slice(0, -1).map(p => [p[0], p[1]] as [number, number]),
    [px + dx * k, py + dy * k],
  ];
}

/** Build the SVG path `d` attribute from a polyline. */
export function polylineToD(pts: readonly (readonly [number, number])[]): string {
  if (pts.length === 0) return "";
  const [x0, y0] = requireAt(pts, 0);
  const tail = pts.slice(1).map(([x, y]) => `L${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  return `M${x0.toFixed(1)},${y0.toFixed(1)} ${tail}`.trimEnd();
}

/**
 * Build the SVG path `d` attribute from a polyline, rounding each interior
 * corner with a quadratic Bézier fillet.  The fillet radius is clamped to
 * half the length of the shorter adjacent segment so corners never overshoot.
 */
export function roundedPolylineToD(pts: EdgePolyline, radius: number, jumps: readonly WireCrossing[] = []): string {
  if (pts.length === 0) return "";
  if (pts.length <= 2 && jumps.length === 0) return polylineToD(pts);
  const corners = cornersOf(pts, radius);
  const runs = pts.slice(1).map((b, i) => {
    const corner = corners[i + 1];
    const a = corners[i]?.after ?? requireAt(pts, i);
    const end = corner?.before ?? b;
    const jump = jumpCommands(jumps, i, a, end);
    return `${jump} L${fmtPoint(end)}${corner ? ` Q${fmtPoint(b)} ${fmtPoint(corner.after)}` : ""}`;
  });
  return `M${fmtPoint(requireAt(pts, 0))}${runs.join("")}`;
}

function cornersOf(pts: EdgePolyline, radius: number) {
  return pts.map((p, i) => {
    const prev = pts[i - 1], next = pts[i + 1];
    return radius > 0 && prev && next ? roundedCorner(prev, p, next, radius) : undefined;
  });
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
    const candidate = (horizontal: boolean): WireCrossing | undefined => {
      const over = horizontal ? h : v, under = horizontal ? v : h;
      const axis = horizontal ? 0 : 1, across = horizontal ? 1 : 0;
      const alongValue = horizontal ? x : y, acrossValue = horizontal ? y : x;
      if (!between(alongValue, over.a[axis], over.b[axis], JUMP_RADIUS)) return undefined;
      // Prefer up for a horizontal hop and right for a vertical one.
      const directions = horizontal ? [-1, 1] as const : [1, -1] as const;
      const bulge = directions.find(sign => between(acrossValue + sign * JUMP_RADIUS,
        under.a[across], under.b[across], UNDERPASS_HALF_GAP));
      return bulge === undefined ? undefined
        : { x, y, over: over.wire, under: under.wire, segment: over.segment, horizontal, bulge };
    };
    const crossing = h.dashed === v.dashed
      ? candidate(true) ?? candidate(false)
      : candidate(h.dashed);
    return crossing ? [crossing] : [];
  }));
  return crosses.filter((cross, i) => crosses.every((other, j) =>
    i === j || Math.hypot(cross.x - other.x, cross.y - other.y) > 2 * JUMP_RADIUS));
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

interface LabelBlocker { readonly x0: number; readonly x1: number; readonly y0: number; readonly y1: number }

/** Move a label beside a vertical run into the longest stretch of that run clear of lane headers. */
export function clearVerticalLabelY(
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

// ── Edge renderer ──────────────────────────────────────────────────────────

function appendUnderpassMask(group: SvgParent, pts: EdgePolyline, underpasses: readonly WireCrossing[]): string | undefined {
  if (underpasses.length === 0) return undefined;
  const maskId = `wire-underpass-${requireAt(underpasses, 0).under}`;
  const margin = ARROW_DEPTH + JUMP_RADIUS + UNDERPASS_HALF_GAP;
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const bounds = {
    x: Math.min(...xs) - margin, y: Math.min(...ys) - margin,
    width: Math.max(...xs) - Math.min(...xs) + 2 * margin,
    height: Math.max(...ys) - Math.min(...ys) + 2 * margin,
  };
  const mask = appendElement(group, "mask", { id: maskId, maskUnits: "userSpaceOnUse", ...bounds });
  appendElement(mask, "rect", { ...bounds, fill: "white" });
  underpasses.forEach(({ x, y, horizontal, bulge }) => {
    const cx = horizontal ? x : x + bulge * JUMP_RADIUS;
    const cy = horizontal ? y + bulge * JUMP_RADIUS : y;
    appendElement(mask, "rect", {
      x: cx - UNDERPASS_HALF_GAP, y: cy - UNDERPASS_HALF_GAP,
      width: 2 * UNDERPASS_HALF_GAP, height: 2 * UNDERPASS_HALF_GAP, fill: "black",
    });
  });
  return `url(#${maskId})`;
}

/**
 * Append one edge as an SVG `<g>` containing an orthogonal polyline
 * (and an optional label) that follows the ELK-routed geometry.
 */
export function appendGEdge(
  parent: SvgParent,
  e: GEdge,
  pts: EdgePolyline,
  labelObstacles: readonly GNode[] = [],
  jumps: readonly WireCrossing[] = [],
  underpasses: readonly WireCrossing[] = [],
  labelBlockers: readonly LabelBlocker[] = [],
): void {
  if (pts.length < 2) return; // routing skipped (e.g. unknown endpoints)

  // Note attachments are simpler: dashed, no arrowhead, straight from the
  // edge of the source node to the edge of the target.  No pin trimming.
  if (e.isNoteAttachment) {
    const group = appendGroup(parent, { class: "edge note-attachment" });
    appendElement(group, "path", {
      d: jumps.length > 0 ? roundedPolylineToD(pts, 0, jumps) : polylineToD(pts),
      fill: "none",
      stroke: COL.secondaryText,
      "stroke-width": 1,
      "stroke-dasharray": theme.dashes.noteAttachment,
      "stroke-linejoin": "round",
      "stroke-linecap": "round",
      class: jumps.length > 0 ? "wire-jump" : undefined,
      mask: appendUnderpassMask(group, pts, underpasses),
    });
    return;
  }

  // Pin-targeted paths in this renderer already end on the pin's *outer*
  // boundary (either directly from ELK's fixed-side port or from the
  // post-processed lane routes).  Because the marker places its back edge at
  // the path endpoint (`refX=0`), we must always pull the endpoint back by
  // the full marker depth so the visual tip lands exactly on that boundary.
  const endTrim   = ARROW_DEPTH;
  const trimmed   = shortenEnd(pts, endTrim);
  const edgeCol   = e.isHof ? COL.hofEdge : COL.edgeStroke;
  const markerRef = !e.isObjectFlow ? "url(#arrowOpen)"
    : e.isHof ? "url(#arrowHof)"
    : "url(#arrowFilled)";

  const group = appendGroup(parent, {
    class: e.isHof ? "edge hof-edge" : "edge",
  });

  const path = appendElement(group, "path", {
    d: roundedPolylineToD(trimmed, CORNER_RADIUS, jumps),
    fill: "none",
    stroke: edgeCol,
    "stroke-width": 1.5,
    "stroke-linejoin": "round",
    "stroke-linecap": "round",
    "marker-end": markerRef,
    class: jumps.length > 0 ? "wire-jump" : undefined,
    mask: appendUnderpassMask(group, pts, underpasses),
  });
  if (!e.isObjectFlow) path.attr("stroke-dasharray", theme.dashes.controlFlow);

  if (e.label) {
    const position = edgeLabelPosition(pts, e.labelNearSource ?? false);
    appendText(group, e.label, {
      ...position,
      x: clearHorizontalLabelX(pts, e.label, labelObstacles, position.x, position.y),
      y: position["text-anchor"] === "start"
        ? clearVerticalLabelY(pts, e.label, labelBlockers, position.x, position.y) : position.y,
      "dominant-baseline": "middle",
      "font-size": 9,
      "font-family": "sans-serif",
      fill: COL.labelFill,
    });
  }
}
