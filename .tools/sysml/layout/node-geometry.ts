import { boxOf, type Bounds, type CenteredBox } from "../lib/geometry.ts";
import { indexBy } from "../lib/fp.ts";
import { pinCaptionWidth, PIN_LABEL_FONT_SIZE } from "../model/measurement.ts";
import { visiblePinCaption, type GNode } from "../types.ts";
import {
  directedPinSlots, pinBox, pinCaptionPlacement, placementForSlot, type DirectedPinSlot,
  pinKey, type PinDirection, type TextPlacement,
} from "./pin-geometry.ts";

interface CaptionGeometry {
  readonly placement: TextPlacement;
  readonly bounds: Bounds;
}

export interface PinGeometry {
  readonly direction: PinDirection;
  readonly name: string;
  readonly box: CenteredBox;
  readonly caption?: CaptionGeometry;
}

export interface NodeGeometry {
  readonly body: Bounds;
  readonly pins: readonly PinGeometry[];
  readonly occupied: readonly Bounds[];
  readonly captions: readonly Bounds[];
  readonly visible: readonly Bounds[];
}

export function pinCaptionBounds({ text, origin: [x, y], alignment, baseline }: TextPlacement): Bounds {
  const width = pinCaptionWidth(text);
  const leftOffset = alignment === "end" ? -width : alignment === "middle" ? -width / 2 : 0;
  const topOffset = baseline === "alphabetic" ? -PIN_LABEL_FONT_SIZE
    : baseline === "middle" ? -PIN_LABEL_FONT_SIZE / 2 : 0;
  const alphabeticDescent = baseline === "alphabetic" ? 2 : 0;
  const x0 = x + leftOffset;
  const y0 = y + topOffset;
  const y1 = y0 + PIN_LABEL_FONT_SIZE + alphabeticDescent;
  return { x0, y0, x1: x0 + width, y1 };
}

function geometryForPin(node: GNode, slot: DirectedPinSlot): PinGeometry {
  const placement = placementForSlot(node, slot);
  const box = pinBox(node, placement);
  const text = visiblePinCaption(node, slot.direction, slot.pin);
  if (text === undefined) return { direction: slot.direction, name: slot.pin, box };
  const caption = pinCaptionPlacement(box, placement.side, text);
  return {
    direction: slot.direction,
    name: slot.pin,
    box,
    caption: { placement: caption, bounds: pinCaptionBounds(caption) },
  };
}

export function pinGeometry(node: GNode): readonly PinGeometry[] {
  if (node.kind !== "action") return [];
  return directedPinSlots(node).map(slot => geometryForPin(node, slot));
}

export function nodeGeometry(node: GNode): NodeGeometry {
  const body = boxOf(node);
  const pins = pinGeometry(node);
  const occupied = [body, ...pins.map(pin => boxOf(pin.box))];
  const captions = pins.flatMap(pin => pin.caption ? [pin.caption.bounds] : []);
  return { body, pins, occupied, captions, visible: [...occupied, ...captions] };
}

export interface GeometryChanges {
  readonly bodyChanged: boolean;
  readonly changedPins: readonly Bounds[];
  readonly changedBounds: readonly Bounds[];
}

const sameBounds = (a: Bounds, b: Bounds): boolean =>
  a.x0 === b.x0 && a.y0 === b.y0 && a.x1 === b.x1 && a.y1 === b.y1;

function changedPinBounds(previous: PinGeometry | undefined, proposed: PinGeometry): readonly Bounds[] {
  const bounds = boxOf(proposed.box);
  const caption = proposed.caption?.bounds;
  return [
    ...(previous && sameBounds(bounds, boxOf(previous.box)) ? [] : [bounds]),
    ...(caption && (!previous?.caption || !sameBounds(caption, previous.caption.bounds)) ? [caption] : []),
  ];
}

/** Changed pin bounds include their captions; removed geometry cannot cause new collisions. */
export function geometryChanges(previous: NodeGeometry, proposed: NodeGeometry): GeometryChanges {
  const bodyChanged = !sameBounds(previous.body, proposed.body);
  const previousPins = indexBy(previous.pins, pin => pinKey(pin.direction, pin.name));
  const changedPins = proposed.pins.flatMap(pin => {
    return changedPinBounds(previousPins.get(pinKey(pin.direction, pin.name)), pin);
  });
  return { bodyChanged, changedPins, changedBounds: bodyChanged ? proposed.visible : changedPins };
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
