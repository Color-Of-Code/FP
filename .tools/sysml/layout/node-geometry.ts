import { boxOf, type Bounds, type CenteredBox } from "../lib/geometry.ts";
import { PIN_LABEL_CHAR_WIDTH, PIN_LABEL_FONT_SIZE } from "../model/measurement.ts";
import { pinLabel, type GNode } from "../types.ts";
import { pinBox, pinLabelAttrs, pinPlacementForNode, type PinDirection } from "./pin-geometry.ts";

interface CaptionGeometry {
  readonly text: string;
  readonly attrs: ReturnType<typeof pinLabelAttrs>;
  readonly bounds: Bounds;
}

export interface PinGeometry {
  readonly direction: PinDirection;
  readonly name: string;
  readonly box: CenteredBox;
  readonly caption?: CaptionGeometry;
}

export interface NodeGeometry {
  readonly pins: readonly PinGeometry[];
  readonly occupied: readonly Bounds[];
  readonly captions: readonly Bounds[];
  readonly visible: readonly Bounds[];
}

export function pinGeometry(node: GNode): readonly PinGeometry[] {
  if (node.kind !== "action") return [];
  return (["in", "out"] as const).flatMap(direction => {
    const names = direction === "in" ? node.inPins : node.outPins;
    return names.map(name => {
      const placement = pinPlacementForNode(node, direction, name);
      if (!placement) throw new Error(`Missing ${direction} pin '${name}' on '${node.id}'`);
      const box = pinBox(node, placement);
      const text = pinLabel(node, direction, name);
      if (!text || (direction === "in" && node.hideInPinLabels)) return { direction, name, box };
      const attrs = pinLabelAttrs(box, placement.side);
      const width = Math.ceil(text.length * PIN_LABEL_CHAR_WIDTH);
      const x0 = attrs["text-anchor"] === "end" ? attrs.x - width : attrs.x;
      const y0 = attrs["dominant-baseline"] === "alphabetic" ? attrs.y - PIN_LABEL_FONT_SIZE
        : attrs["dominant-baseline"] === "middle" ? attrs.y - PIN_LABEL_FONT_SIZE / 2 : attrs.y;
      const y1 = attrs["dominant-baseline"] === "alphabetic" ? attrs.y + 2 : y0 + PIN_LABEL_FONT_SIZE;
      return { direction, name, box, caption: { text, attrs, bounds: { x0, y0, x1: x0 + width, y1 } } };
    });
  });
}

export function nodeGeometry(node: GNode): NodeGeometry {
  const pins = pinGeometry(node);
  const occupied = [boxOf(node), ...pins.map(pin => boxOf(pin.box))];
  const captions = pins.flatMap(pin => pin.caption ? [pin.caption.bounds] : []);
  return { pins, occupied, captions, visible: [...occupied, ...captions] };
}

/** Reuse geometry only while node objects remain unchanged within a phase. */
export function nodeGeometryCache(): (node: GNode) => NodeGeometry {
  const cache = new WeakMap<GNode, NodeGeometry>();
  return node => {
    const known = cache.get(node);
    if (known) return known;
    const geometry = nodeGeometry(node);
    cache.set(node, geometry);
    return geometry;
  };
}
