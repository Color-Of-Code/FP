import type { GNode } from "../types.ts";
import type { LaneGeom, RoutedEdge } from "./types.ts";

/** Shift all node positions, edge polylines, and lane geometries immutably. */
export function shiftCoordinates(
  nodes: readonly GNode[],
  routedEdges: readonly RoutedEdge[],
  lanes: readonly LaneGeom[],
  dx: number,
  dy: number,
): { shiftedNodes: GNode[]; shiftedEdges: RoutedEdge[]; shiftedLanes: LaneGeom[] } {
  const shiftedNodes = nodes.map(n => ({ ...n, x: n.x + dx, y: n.y + dy }));
  const shiftedEdges = routedEdges.map(wire => ({
    ...wire,
    path: wire.path.map(([x, y]) => [x + dx, y + dy] as const),
  }));
  const shiftedLanes = lanes.map(l => ({
    ...l,
    x: l.x + dx,
    y: l.y + dy,
  }));
  return { shiftedNodes, shiftedEdges, shiftedLanes };
}
