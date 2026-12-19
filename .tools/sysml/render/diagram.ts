/**
 * High-level diagram rendering utilities.
 *
 * Builds an SVG tree in semantic draw order: lanes, edges, then nodes.
 */

import { renderGNode } from "./nodes.ts";
import { wireCrossings } from "./crossings.ts";
import { renderGEdge } from "./wires.ts";
import { laneBand, LANE_LABEL_H } from "./lane.ts";
import type { GNode, GEdge } from "../types.ts";
import type { EdgePolyline, LaneGeom } from "../layout/types.ts";
import { requireAt } from "../lib/fp.ts";
import type { SvgChild } from "../lib/svg.ts";

/** Describe the core diagram elements. Coordinates must already be shifted. */
export function diagramElements(
  shiftedNodes: readonly GNode[],
  shiftedEdges: readonly GEdge[],
  shiftedPaths: readonly EdgePolyline[],
  shiftedLanes: readonly LaneGeom[],
  avoidBlocksForLabels = false,
): SvgChild {
  const crossings = wireCrossings(shiftedEdges, shiftedPaths);
  const labelBlockers = [
    ...shiftedLanes.filter(l => l.label && l.w > 0 && l.h > 0)
      .map(l => ({ x0: l.x, x1: l.x + l.w, y0: l.y, y1: l.y + LANE_LABEL_H })),
    ...shiftedNodes.map(n => ({
      x0: n.x - n.w / 2,
      x1: n.x + n.w / 2,
      y0: n.y - n.h / 2,
      y1: n.y + n.h / 2,
    })),
  ];

  return [
    shiftedLanes.map(laneBand),
    shiftedEdges.map((edge, i) => renderGEdge(
      edge,
      requireAt(shiftedPaths, i),
      avoidBlocksForLabels ? shiftedNodes : [],
      crossings.filter(crossing => crossing.over === i),
      crossings.filter(crossing => crossing.under === i),
      labelBlockers,
    )),
    shiftedNodes.map(renderGNode),
  ];
}
