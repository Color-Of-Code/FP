/**
 * Edge rendering: emit a polyline (M…L…L…L) from the ELK-routed geometry.
 *
 * Endpoints are trimmed inward by ARROW_DEPTH so that the arrowhead tip
 * (markers use `refX="0"`) lands exactly on the visual boundary of the
 * target node or pin square.
 */

import { type GEdge, type GNode, ARROW_DEPTH, CORNER_RADIUS, COL, theme } from "../types.ts";
import type { EdgePolyline } from "../layout/types.ts";
import { requireAt } from "../lib/fp.ts";
import { appendElement, appendGroup, appendText, type SvgParent } from "../lib/svg.ts";
import { positionEdgeLabel, type LabelBlocker } from "../layout/labels.ts";
import type { WireCrossing } from "./crossings.ts";

type Point = EdgePolyline[number];
export const JUMP_RADIUS = 3.5;
export const UNDERPASS_HALF_GAP = 2.5;
const fmtPoint = ([x, y]: Point): string => `${x.toFixed(1)},${y.toFixed(1)}`;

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

export function cornersOf(pts: EdgePolyline, radius: number) {
  return pts.map((p, i) => {
    const prev = pts[i - 1], next = pts[i + 1];
    return radius > 0 && prev && next ? roundedCorner(prev, p, next, radius) : undefined;
  });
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
    const position = positionEdgeLabel(pts, e.label, e.labelNearSource ?? false, labelObstacles, labelBlockers);
    appendText(group, e.label, {
      ...position,
      "dominant-baseline": "middle",
      "font-size": 9,
      "font-family": "sans-serif",
      fill: COL.labelFill,
    });
  }
}
