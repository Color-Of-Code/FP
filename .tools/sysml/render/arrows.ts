/**
 * SVG arrowhead marker definitions.
 *
 * All markers use refX="0" — the back-center of the triangle is placed at
 * the path endpoint.  Path endpoints are pre-pulled back by ARROW_DEPTH so
 * the visual tip lands exactly on the target boundary (see types/constants.ts).
 */

import { COL } from "../types.ts";
import { svgElement } from "../lib/svg.ts";
import type { SvgElement } from "../lib/svg.ts";

interface ArrowMarker {
  id: string;
  path: string;
  fill: string;
  stroke?: string;
  strokeWidth?: number;
}

const FILLED_ARROW_PATH = "M0,1.5 L10,5 L0,8.5 L2.5,5 Z";
const OPEN_ARROW_PATH = "M0,1.5 L10,5 L0,8.5";

const filledArrow = (id: string, fill: string): ArrowMarker => ({
  id,
  path: FILLED_ARROW_PATH,
  fill,
});

const openArrow = (id: string, stroke: string): ArrowMarker => ({
  id,
  path: OPEN_ARROW_PATH,
  fill: "none",
  stroke,
  strokeWidth: 1.25,
});

const MARKERS = [
  filledArrow("arrowFilled", COL.edgeStroke),
  openArrow("arrowOpen", COL.edgeStroke),
  filledArrow("arrowHof", COL.hofEdge),
];

/** Describe the shared arrowhead marker definitions. */
export function arrowDefs(): SvgElement {
  return svgElement("defs", {}, MARKERS.map(marker => svgElement("marker", {
    id: marker.id,
    viewBox: "0 0 10 10",
    refX: 0,
    refY: 5,
    markerWidth: 8,
    markerHeight: 8,
    orient: "auto-start-reverse",
  }, [svgElement("path", {
    d: marker.path,
    fill: marker.fill,
    stroke: marker.stroke,
    "stroke-width": marker.strokeWidth,
  })])));
}
