/**
 * High-level diagram rendering utilities.
 *
 * Encapsulates common SVG append patterns used by activity and IBD renderers,
 * reducing boilerplate in the `draw` callbacks.
 */

import { appendGNode } from "./nodes.ts";
import { wireCrossings } from "./crossings.ts";
import { appendGEdge } from "./wires.ts";
import { appendLaneBand, LANE_LABEL_H } from "./lane.ts";
import type { GNode, GEdge } from "../types.ts";
import type { EdgePolyline, LaneGeom } from "../layout/types.ts";
import { requireAt } from "../lib/fp.ts";
import type { SvgParent } from "../lib/svg.ts";

/**
 * Append the core diagram elements: lanes, edges, nodes.
 * Assumes coordinates are already shifted.
 */
export function appendDiagramElements(
  parent: SvgParent,
  shiftedNodes: readonly GNode[],
  shiftedEdges: readonly GEdge[],
  shiftedPaths: readonly EdgePolyline[],
  shiftedLanes: readonly LaneGeom[],
  avoidBlocksForLabels = false,
): void {
  shiftedLanes.forEach(l => {
    appendLaneBand(parent, l);
  });
  const crossings = wireCrossings(shiftedEdges, shiftedPaths);
  const labelBlockers = [
    ...shiftedLanes.filter(l => l.label && l.w > 0 && l.h > 0)
      .map(l => ({ x0: l.x, x1: l.x + l.w, y0: l.y, y1: l.y + LANE_LABEL_H })),
    ...shiftedNodes.map(n => ({ x0: n.x - n.w / 2, x1: n.x + n.w / 2, y0: n.y - n.h / 2, y1: n.y + n.h / 2 })),
  ];
  shiftedEdges.forEach((e, i) => {
    appendGEdge(parent, e, requireAt(shiftedPaths, i), avoidBlocksForLabels ? shiftedNodes : [],
      crossings.filter(crossing => crossing.over === i),
      crossings.filter(crossing => crossing.under === i), labelBlockers);
  });
  shiftedNodes.forEach(n => {
    appendGNode(parent, n);
  });
}