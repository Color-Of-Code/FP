import { boxOf, type Bounds } from "../lib/geometry.ts";
import { PIN_LABEL_CHAR_WIDTH, PIN_LABEL_FONT_SIZE } from "../model/measurement.ts";
import { pinLabel, type GNode } from "../types.ts";
import { pinBox, pinLabelAttrs, pinPlacementForNode } from "./pin-geometry.ts";

function placedPins(node: GNode) {
  if (node.kind !== "action") return [];
  return (["in", "out"] as const).flatMap(direction => {
    const names = direction === "in" ? node.inPins : node.outPins;
    return names.map(name => {
      const placement = pinPlacementForNode(node, direction, name);
      if (!placement) throw new Error(`Missing ${direction} pin '${name}' on '${node.id}'`);
      return { direction, name, placement };
    });
  });
}

/** Separate bounds retain free space beside protruding pins. */
export function occupiedBounds(node: GNode): readonly Bounds[] {
  return [boxOf(node), ...placedPins(node).map(({ placement }) => boxOf(pinBox(node, placement)))];
}

/** Approximate visible pin-caption bounds using the renderer's text metrics. */
export function pinLabelBounds(node: GNode): readonly Bounds[] {
  return placedPins(node).flatMap(({ direction, name, placement }) => {
    const text = pinLabel(node, direction, name);
    if (!text || (direction === "in" && node.hideInPinLabels)) return [];
    const attrs = pinLabelAttrs(node, placement);
    const width = Math.ceil(text.length * PIN_LABEL_CHAR_WIDTH);
    const x0 = attrs["text-anchor"] === "end" ? attrs.x - width : attrs.x;
    const y0 = attrs["dominant-baseline"] === "alphabetic" ? attrs.y - PIN_LABEL_FONT_SIZE
      : attrs["dominant-baseline"] === "middle" ? attrs.y - PIN_LABEL_FONT_SIZE / 2 : attrs.y;
    const y1 = attrs["dominant-baseline"] === "alphabetic" ? attrs.y + 2 : y0 + PIN_LABEL_FONT_SIZE;
    return [{ x0, y0, x1: x0 + width, y1 }];
  });
}

export const visibleBounds = (node: GNode): readonly Bounds[] =>
  [...occupiedBounds(node), ...pinLabelBounds(node)];
