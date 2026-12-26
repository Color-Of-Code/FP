/**
 * High-level diagram rendering utilities.
 *
 * Builds an SVG tree in semantic draw order: lanes, edges, then nodes.
 */

import { renderGNode } from "./nodes.ts";
import { wireCrossings } from "./crossings.ts";
import { renderGEdge } from "./wires.ts";
import { laneBand } from "./lane.ts";
import { isNoteAttachment, LANE_HEADER_H, type GNode } from "../types.ts";
import type { LaneGeom, RoutedEdge } from "../layout/types.ts";
import type { SvgChild } from "../lib/svg.ts";
import { adjacentPairs } from "../lib/fp.ts";
import { segmentBox } from "../lib/geometry.ts";
import { nodeGeometry } from "../layout/node-geometry.ts";
import { prepareWire, type PreparedWire } from "./wire-geometry.ts";

const hasLabel = ({ edge, path }: PreparedWire): boolean =>
  path.length >= 2 && !isNoteAttachment(edge) && Boolean(edge.label);

/** Describe the core diagram elements. Coordinates must already be shifted. */
export function diagramElements(
  shiftedNodes: readonly GNode[],
  shiftedEdges: readonly RoutedEdge[],
  shiftedLanes: readonly LaneGeom[],
  avoidBlocksForLabels = false,
): SvgChild {
  const geometries = shiftedNodes.map(nodeGeometry);
  const wires = shiftedEdges.map(prepareWire);
  const crossings = wireCrossings(wires);
  const labelled = wires.some(hasLabel);
  const nodeBounds = labelled ? geometries.flatMap(geometry => geometry.visible) : [];
  const labelBlockers = labelled ? [
    ...shiftedLanes.filter(l => l.label && l.w > 0 && l.h > 0)
      .map(l => ({ x0: l.x, x1: l.x + l.w, y0: l.y, y1: l.y + LANE_HEADER_H })),
    ...nodeBounds,
  ] : [];
  const wireSegments = labelled
    ? wires.map(({ path }) =>
      adjacentPairs(path).map(([a, b]) => segmentBox(a, b, 1)))
    : [];
  const jumpsByEdge = Map.groupBy(crossings, crossing => crossing.over);
  const underpassesByEdge = Map.groupBy(crossings, crossing => crossing.under);

  return [
    shiftedLanes.map(laneBand),
    wires.map((wire, i) => {
      const needsLabel = hasLabel(wire);
      return renderGEdge(wire, {
        labelObstacles: needsLabel && avoidBlocksForLabels ? nodeBounds : [],
        jumps: jumpsByEdge.get(i) ?? [],
        underpasses: underpassesByEdge.get(i) ?? [],
        labelBlockers: needsLabel ? labelBlockers : [],
        labelWires: needsLabel ? wireSegments.flatMap((segments, j) => j === i ? [] : segments) : [],
      });
    }),
    shiftedNodes.map((node, i) => renderGNode(node, geometries[i]!)),
  ];
}
