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
import { segmentBox } from "../lib/geometry.ts";
import { nodeGeometry } from "../layout/node-geometry.ts";
import { prepareWire } from "./wire-geometry.ts";

/** Describe the core diagram elements. Coordinates must already be shifted. */
export function diagramElements(
  shiftedNodes: readonly GNode[],
  shiftedEdges: readonly RoutedEdge[],
  shiftedLanes: readonly LaneGeom[],
  avoidBlocksForLabels = false,
): SvgChild {
  const geometries = shiftedNodes.map(nodeGeometry);
  const nodeBounds = geometries.flatMap(geometry => geometry.visible);
  const preparedWires = shiftedEdges.map(prepareWire);
  const crossings = wireCrossings(shiftedEdges, preparedWires);
  const labelled = shiftedEdges.some(({ edge }) =>
    (edge.kind === "objectFlow" || edge.kind === "controlFlow") && edge.label !== undefined);
  const labelBlockers = labelled ? [
    ...shiftedLanes.filter(l => l.label && l.w > 0 && l.h > 0)
      .map(l => ({ x0: l.x, x1: l.x + l.w, y0: l.y, y1: l.y + LANE_LABEL_H })),
    ...nodeBounds,
  ] : [];
  const wireSegments = labelled
    ? shiftedEdges.map(({ path }) =>
      adjacentPairs(path).map(([a, b]) => segmentBox(a, b, 1)))
    : [];
  const jumpsByEdge = Map.groupBy(crossings, crossing => crossing.over);
  const underpassesByEdge = Map.groupBy(crossings, crossing => crossing.under);

  return [
    shiftedLanes.map(laneBand),
    shiftedEdges.map((wire, i) => renderGEdge(wire, {
      prepared: preparedWires[i],
      labelObstacles: avoidBlocksForLabels ? nodeBounds : [],
      jumps: jumpsByEdge.get(i) ?? [],
      underpasses: underpassesByEdge.get(i) ?? [],
      labelBlockers,
      labelWires: wireSegments.flatMap((segments, j) => j === i ? [] : segments),
    })),
    shiftedNodes.map((node, i) => renderGNode(node, geometries[i]!)),
  ];
}
