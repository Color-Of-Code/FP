import { isBlock, isObjectFlow, ARROW_APPROACH, NODE_NODE, type GNode } from "../types.ts";
import { findPinAnchor } from "./pin-geometry.ts";
import { nodeGeometryCache } from "./node-geometry.ts";
import { countRouteCrossings, pathClearsBoxes, type Point } from "./routing.ts";
import {
  anchor, boxOf, centreOf, clearanceBounds, grow, inside, oppositeSide, overlapsAny, withAxis,
} from "../lib/geometry.ts";
import type { LayoutResult } from "./types.ts";

/** Room a moved block keeps from the border of its lane or the canvas. */
const LANE_MARGIN = 8;

type Axis = 0 | 1;

/**
 * Slide a pinless block across the flow so its only wire runs straight from or
 * to the pin at the other end. The pin's outward vector picks the axes, so the
 * same code serves left-to-right and top-down views: the block keeps its place
 * along the pin's direction and moves only on the perpendicular axis.
 */
export function alignBlocksWithPins(layout: LayoutResult): LayoutResult {
  const geometryOf = nodeGeometryCache();
  return layout.routedEdges.reduce((result, { edge, path }, i) => {
    if (!isObjectFlow(edge) || path.length < 3) return result;
    const wiresAt = (id: string) => result.routedEdges.filter(w => w.edge.from === id || w.edge.to === id).length;
    const find = (id: string) => result.nodes.find(n => n.id === id);
    const source = find(edge.from), target = find(edge.to);
    if (!source || !target) return result;
    const end = edge.dstPin !== undefined && edge.srcPin === undefined
      ? { mover: source, partner: target, pin: edge.dstPin, direction: "in" as const }
      : edge.srcPin !== undefined && edge.dstPin === undefined
        ? { mover: target, partner: source, pin: edge.srcPin, direction: "out" as const }
        : undefined;
    if (!end) return result;
    const { mover, partner, pin, direction } = end;
    if (!isBlock(mover) || mover.inPins.length + mover.outPins.length > 0 || wiresAt(mover.id) !== 1) {
      return result;
    }
    const pinAnchor = findPinAnchor(partner, direction, pin);
    if (!pinAnchor) return result;

    // Main axis: the pin's outward direction. Cross axis: the one the block slides along.
    const main: Axis = pinAnchor.outward[0] === 0 ? 1 : 0;
    const cross: Axis = main === 0 ? 1 : 0;
    const sign = pinAnchor.outward[main];
    const tip: Point = [pinAnchor.x, pinAnchor.y];
    const halfSize = (main === 0 ? mover.w : mover.h) / 2;
    if ((centreOf(mover)[main] - tip[main]) * sign - halfSize < ARROW_APPROACH) return result;

    const [x, y] = withAxis(centreOf(mover), cross, tip[cross]);
    const moved: GNode = { ...mover, x, y };
    const box = boxOf(moved);
    const lane = result.lanes.find(l =>
      mover.x >= l.x && mover.x <= l.x + l.w && mover.y >= l.y && mover.y <= l.y + l.h);
    const area = lane
      ? { x0: lane.x, y0: lane.y, x1: lane.x + lane.w, y1: lane.y + lane.h }
      : { x0: 0, y0: 0, x1: result.width, y1: result.height };
    if (!inside(box, grow(area, -LANE_MARGIN))) return result;
    const others = result.nodes.filter(n => n.id !== mover.id);
    if (others.some(n => overlapsAny([box], clearanceBounds(geometryOf(n).visible, NODE_NODE)))) return result;

    const border = anchor(moved, oppositeSide(pinAnchor.side));
    const straight: Point[] = direction === "in" ? [border, tip] : [tip, border];
    const otherWires = result.routedEdges.filter((_, j) => j !== i);
    if (!pathClearsBoxes(straight, others.filter(n => n.id !== partner.id).flatMap(n => geometryOf(n).visible), 2)) return result;
    if (otherWires.some(w => !pathClearsBoxes(w.path, [box], 2))) return result;
    const routedEdges = result.routedEdges.map((w, j) => j === i ? { ...w, path: straight } : w);
    if (countRouteCrossings(routedEdges) > countRouteCrossings(result.routedEdges)) return result;

    return { ...result, nodes: result.nodes.map(n => n.id === mover.id ? moved : n), routedEdges };
  }, layout);
}
