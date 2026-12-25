import { boxOf, type Bounds } from "../lib/geometry.ts";
import type { GNode } from "../types.ts";
import { pinBox, pinPlacementForNode } from "./pin-geometry.ts";

/** Separate bounds retain free space beside protruding pins. */
export function occupiedBounds(node: GNode): readonly Bounds[] {
  const body = boxOf(node);
  if (node.kind !== "action") return [body];
  const pins = (["in", "out"] as const).flatMap(direction => {
    const names = direction === "in" ? node.inPins : node.outPins;
    return names.map(name => {
      const placement = pinPlacementForNode(node, direction, name);
      if (!placement) throw new Error(`Missing ${direction} pin '${name}' on '${node.id}'`);
      return boxOf(pinBox(node, placement));
    });
  });
  return [body, ...pins];
}
