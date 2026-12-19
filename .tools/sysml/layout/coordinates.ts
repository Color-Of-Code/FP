import type { GNode } from "../types.ts";
import type { EdgePolyline, LaneGeom } from "./types.ts";

/** Shift all node positions, edge polylines, and lane geometries immutably. */
export function shiftCoordinates(
  nodes: readonly GNode[],
  edgePaths: readonly EdgePolyline[],
  lanes: readonly LaneGeom[],
  dx: number,
  dy: number,
): { shiftedNodes: GNode[]; shiftedPaths: EdgePolyline[]; shiftedLanes: LaneGeom[] } {
  const shiftedNodes = nodes.map(n => ({ ...n, x: n.x + dx, y: n.y + dy }));
  const shiftedPaths = edgePaths.map(pts =>
    pts.map(([x, y]) => [x + dx, y + dy] as [number, number]),
  );
  const shiftedLanes = lanes.map(l => ({
    ...l,
    x: l.x + dx,
    y: l.y + dy,
  }));
  return { shiftedNodes, shiftedPaths, shiftedLanes };
}
