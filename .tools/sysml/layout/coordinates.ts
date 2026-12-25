import type { Point } from "../lib/geometry.ts";
import type { LayoutResult } from "./types.ts";

/** Translate geometry without resizing the canvas or changing node-relative pin offsets. */
export function translateLayout(layout: LayoutResult, [dx, dy]: Point): LayoutResult {
  if (dx === 0 && dy === 0) return layout;
  return {
    ...layout,
    nodes: layout.nodes.map(n => ({ ...n, x: n.x + dx, y: n.y + dy })),
    routedEdges: layout.routedEdges.map(wire => ({
      ...wire,
      path: wire.path.map(([x, y]) => [x + dx, y + dy] as const),
    })),
    lanes: layout.lanes.map(lane => ({ ...lane, x: lane.x + dx, y: lane.y + dy })),
  };
}
