/**
 * High-level diagram rendering utilities.
 *
 * Builds an SVG tree in semantic draw order: lanes, edges, then nodes.
 */

import { renderGNode } from "./nodes.ts";
import { wireCrossings } from "./crossings.ts";
import { renderGEdge } from "./wires.ts";
import { laneBand, LANE_LABEL_H } from "./lane.ts";
import type { GNode } from "../types.ts";
import type { LaneGeom, RoutedEdge } from "../layout/types.ts";
import type { SvgChild } from "../lib/svg.ts";
import { adjacentPairs } from "../lib/fp.ts";
import { boxOf, segmentBox } from "../lib/geometry.ts";

/** Describe the core diagram elements. Coordinates must already be shifted. */
export function diagramElements(
  shiftedNodes: readonly GNode[],
  shiftedEdges: readonly RoutedEdge[],
  shiftedLanes: readonly LaneGeom[],
  avoidBlocksForLabels = false,
): SvgChild {
  const crossings = wireCrossings(shiftedEdges);
  const labelBlockers = [
    ...shiftedLanes.filter(l => l.label && l.w > 0 && l.h > 0)
      .map(l => ({ x0: l.x, x1: l.x + l.w, y0: l.y, y1: l.y + LANE_LABEL_H })),
    ...shiftedNodes.map(boxOf),
  ];
  const wireSegments = shiftedEdges.map(({ path }) =>
    adjacentPairs(path).map(([a, b]) => segmentBox(a, b, 1)));

  return [
    shiftedLanes.map(laneBand),
    shiftedEdges.map((wire, i) => renderGEdge(
      wire,
      avoidBlocksForLabels ? shiftedNodes : [],
      crossings.filter(crossing => crossing.over === i),
      crossings.filter(crossing => crossing.under === i),
      labelBlockers,
      wireSegments.flatMap((segments, j) => j === i ? [] : segments),
    )),
    shiftedNodes.map(renderGNode),
  ];
}
