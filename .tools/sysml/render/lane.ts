/**
 * Lane band: a labelled rectangle drawn behind a group of nodes to convey
 * a swimlane-style grouping.
 */

import { COL, LANE_HEADER_H, theme } from "../types.ts";
import { svgElement, svgGroup, svgText, type SvgChild } from "../lib/svg.ts";
import type { LaneGeom } from "../layout/types.ts";

/** Describe a lane band behind the nodes that belong to it. */
export function laneBand(lane: LaneGeom): SvgChild {
  if (lane.w <= 0 || lane.h <= 0) return null;
  const panel = (height: number, fill: string) => svgElement("rect", {
    x: lane.x,
    y: lane.y,
    width: lane.w,
    height,
    fill,
    stroke: COL.laneStroke,
    "stroke-width": 1,
    rx: 4,
    ry: 4,
  });

  return svgGroup({ class: `swimlane lane-${lane.id}` }, [
    panel(lane.h, COL.laneFill),
    lane.label ? panel(LANE_HEADER_H, COL.laneHeader) : null,
    lane.label ? svgText(lane.label, {
      x: lane.x + 10,
      y: lane.y + LANE_HEADER_H / 2 + 1,
      "text-anchor": "start",
      "font-size": 10,
      "font-weight": "bold",
      "font-family": theme.fontFamily,
      "dominant-baseline": "middle",
      fill: COL.labelFill,
    }) : null,
  ]);
}
