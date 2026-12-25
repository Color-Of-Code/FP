/**
 * Edge rendering: emit a polyline (M…L…L…L) from the ELK-routed geometry.
 *
 * Endpoints are trimmed inward by ARROW_DEPTH so that the arrowhead tip
 * (markers use `refX="0"`) lands exactly on the visual boundary of the
 * target node or pin square.
 */

import {
  isNoteAttachment, isObjectFlow, type GEdge, type GNode, ARROW_DEPTH, CORNER_RADIUS, COL, theme,
} from "../types.ts";
import type { EdgePolyline, RoutedEdge } from "../layout/types.ts";
import { adjacentPairs, requireAt } from "../lib/fp.ts";
import { svgElement, svgGroup, svgText, type SvgChild } from "../lib/svg.ts";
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
  const runs = adjacentPairs(pts).map(([a0, b], i) => {
    const corner = corners[i + 1];
    const a = corners[i]?.after ?? a0;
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

interface WireStyle {
  groupClass: string;
  stroke: string;
  strokeWidth: number;
  markerEnd?: string;
  dashArray?: string;
}

const objectFlow: WireStyle = {
  groupClass: "edge",
  stroke: COL.edgeStroke,
  strokeWidth: 1.5,
  markerEnd: "url(#arrowFilled)",
};

const hofFlow: WireStyle = {
  ...objectFlow,
  groupClass: "edge hof-edge",
  stroke: COL.hofEdge,
  markerEnd: "url(#arrowHof)",
};

const controlFlow = {
  markerEnd: "url(#arrowOpen)",
  dashArray: theme.dashes.controlFlow,
};

const noteAttachment: WireStyle = {
  groupClass: "edge note-attachment",
  stroke: COL.secondaryText,
  strokeWidth: 1,
  dashArray: theme.dashes.noteAttachment,
};

function wireStyle(edge: GEdge): WireStyle {
  if (isNoteAttachment(edge)) return noteAttachment;
  if (!isObjectFlow(edge)) return { ...objectFlow, ...controlFlow };
  return edge.isHof ? hofFlow : objectFlow;
}

function underpassMask(pts: EdgePolyline, underpasses: readonly WireCrossing[]): SvgChild {
  if (underpasses.length === 0) return null;
  const maskId = `wire-underpass-${requireAt(underpasses, 0).under}`;
  const margin = ARROW_DEPTH + JUMP_RADIUS + UNDERPASS_HALF_GAP;
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const bounds = {
    x: Math.min(...xs) - margin, y: Math.min(...ys) - margin,
    width: Math.max(...xs) - Math.min(...xs) + 2 * margin,
    height: Math.max(...ys) - Math.min(...ys) + 2 * margin,
  };
  return svgElement("mask", { id: maskId, maskUnits: "userSpaceOnUse", ...bounds }, [
    svgElement("rect", { ...bounds, fill: "white" }),
    underpasses.map(({ x, y, horizontal, bulge }) => {
    const cx = horizontal ? x : x + bulge * JUMP_RADIUS;
    const cy = horizontal ? y + bulge * JUMP_RADIUS : y;
      return svgElement("rect", {
      x: cx - UNDERPASS_HALF_GAP, y: cy - UNDERPASS_HALF_GAP,
      width: 2 * UNDERPASS_HALF_GAP, height: 2 * UNDERPASS_HALF_GAP, fill: "black",
    });
    }),
  ]);
}

/**
 * Describe one edge as an SVG `<g>` containing an orthogonal polyline
 * (and an optional label) that follows the ELK-routed geometry.
 */
export function renderGEdge(
  { edge: e, path: pts }: RoutedEdge,
  labelObstacles: readonly GNode[] = [],
  jumps: readonly WireCrossing[] = [],
  underpasses: readonly WireCrossing[] = [],
  labelBlockers: readonly LabelBlocker[] = [],
  labelWires: readonly LabelBlocker[] = [],
): SvgChild {
  if (pts.length < 2) return null;

  const style = wireStyle(e);
  // Note attachments have no arrowhead, so they keep their original endpoints.
  const d = isNoteAttachment(e)
    ? (jumps.length > 0 ? roundedPolylineToD(pts, 0, jumps) : polylineToD(pts))
    : roundedPolylineToD(shortenEnd(pts, ARROW_DEPTH), CORNER_RADIUS, jumps);
  const maskId = underpasses.length > 0
    ? `url(#wire-underpass-${requireAt(underpasses, 0).under})`
    : undefined;
  const dashAttrs = isNoteAttachment(e)
    ? { "stroke-dasharray": style.dashArray }
    : {};
  const labelDashAttrs = !isNoteAttachment(e)
    ? { "stroke-dasharray": style.dashArray }
    : {};
  const label = !isNoteAttachment(e) && e.label
    ? svgText(e.label, {
        ...positionEdgeLabel(pts, e.label, e.labelNearSource ?? false, labelObstacles, labelBlockers, labelWires),
        "dominant-baseline": "middle",
        "font-size": 9,
        "font-family": theme.fontFamily,
        fill: COL.labelFill,
      })
    : null;

  return svgGroup({ class: style.groupClass }, [
    underpassMask(pts, underpasses),
    svgElement("path", {
      d,
      fill: "none",
      stroke: style.stroke,
      "stroke-width": style.strokeWidth,
      ...dashAttrs,
      "stroke-linejoin": "round",
      "stroke-linecap": "round",
      "marker-end": style.markerEnd,
      class: jumps.length > 0 ? "wire-jump" : undefined,
      mask: maskId,
      ...labelDashAttrs,
    }),
    label,
  ]);
}
