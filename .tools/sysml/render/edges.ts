/**
 * Edge rendering: emit a polyline (M…L…L…L) from the ELK-routed geometry.
 *
 * Endpoints are trimmed inward by ARROW_DEPTH so that the arrowhead tip
 * (markers use `refX="0"`) lands exactly on the visual boundary of the
 * target node or pin square.
 */

import { type GEdge, ARROW_DEPTH, CORNER_RADIUS, COL, theme } from "../types.ts";
import type { EdgePolyline } from "../layout.ts";
import { maxBy, requireAt, times } from "../lib/fp.ts";
import { appendElement, appendGroup, appendText, type SvgParent } from "../lib/svg.ts";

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
export function roundedPolylineToD(
  pts: readonly (readonly [number, number])[],
  radius: number,
): string {
  if (pts.length === 0) return "";
  if (pts.length <= 2) return polylineToD(pts);

  const fmt = (n: number) => n.toFixed(1);
  const [x0, y0] = requireAt(pts, 0);

  const corners = times(pts.length - 2, idx => {
    const i = idx + 1;
    const [px, py] = requireAt(pts, i - 1);
    const [cx, cy] = requireAt(pts, i);
    const [nx, ny] = requireAt(pts, i + 1);

    const inDx = cx - px, inDy = cy - py;
    const outDx = nx - cx, outDy = ny - cy;
    const inLen = Math.hypot(inDx, inDy) || 1;
    const outLen = Math.hypot(outDx, outDy) || 1;
    const r = Math.min(radius, inLen / 2, outLen / 2);

    // Collinear segment — skip the corner; a straight line through cx,cy is fine.
    if (Math.abs(inDx * outDy - inDy * outDx) < 0.01) {
      return ` L${fmt(cx)},${fmt(cy)}`;
    }

    const ax = cx - (inDx / inLen) * r;
    const ay = cy - (inDy / inLen) * r;
    const bx = cx + (outDx / outLen) * r;
    const by = cy + (outDy / outLen) * r;

    return ` L${fmt(ax)},${fmt(ay)} Q${fmt(cx)},${fmt(cy)} ${fmt(bx)},${fmt(by)}`;
  });

  const [xn, yn] = requireAt(pts, pts.length - 1);
  return `M${fmt(x0)},${fmt(y0)}${corners.join("")} L${fmt(xn)},${fmt(yn)}`;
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

// ── Edge renderer ──────────────────────────────────────────────────────────

/**
 * Append one edge as an SVG `<g>` containing an orthogonal polyline
 * (and an optional label) that follows the ELK-routed geometry.
 */
export function appendGEdge(
  parent: SvgParent,
  e: GEdge,
  pts: EdgePolyline,
): void {
  if (pts.length < 2) return; // routing skipped (e.g. unknown endpoints)

  // Note attachments are simpler: dashed, no arrowhead, straight from the
  // edge of the source node to the edge of the target.  No pin trimming.
  if (e.isNoteAttachment) {
    const group = appendGroup(parent, { class: "edge note-attachment" });
    appendElement(group, "path", {
      d: polylineToD(pts),
      fill: "none",
      stroke: COL.secondaryText,
      "stroke-width": 1,
      "stroke-dasharray": theme.dashes.noteAttachment,
      "stroke-linejoin": "round",
      "stroke-linecap": "round",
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
    d: roundedPolylineToD(trimmed, CORNER_RADIUS),
    fill: "none",
    stroke: edgeCol,
    "stroke-width": 1.5,
    "stroke-linejoin": "round",
    "stroke-linecap": "round",
    "marker-end": markerRef,
  });
  if (!e.isObjectFlow) path.attr("stroke-dasharray", theme.dashes.controlFlow);

  if (e.label) {
    appendText(group, e.label, {
      ...edgeLabelPosition(pts, e.labelNearSource ?? false),
      "dominant-baseline": "middle",
      "font-size": 9,
      "font-family": "sans-serif",
      fill: COL.labelFill,
    });
  }
}
