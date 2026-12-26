import { boxOf, type Bounds, type CenteredBox } from "../lib/geometry.ts";
import { pinCaptionWidth, PIN_LABEL_FONT_SIZE } from "../model/measurement.ts";
import { visiblePinCaption, type GNode } from "../types.ts";
import {
  pinBox, pinCaptionPlacement, pinPlacementForNode, type PinDirection, type TextPlacement,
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

interface PinSlot {
  readonly direction: PinDirection;
  readonly name: string;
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
  const x0 = alignment === "end" ? x - width : alignment === "middle" ? x - width / 2 : x;
  const y0 = baseline === "alphabetic" ? y - PIN_LABEL_FONT_SIZE
    : baseline === "middle" ? y - PIN_LABEL_FONT_SIZE / 2 : y;
  const y1 = baseline === "alphabetic" ? y + 2 : y0 + PIN_LABEL_FONT_SIZE;
  return { x0, y0, x1: x0 + width, y1 };
}

function geometryForPin(node: GNode, slot: PinSlot): PinGeometry {
  const placement = pinPlacementForNode(node, slot.direction, slot.name);
  if (!placement) throw new Error(`Missing ${slot.direction} pin '${slot.name}' on '${node.id}'`);
  const box = pinBox(node, placement);
  const text = visiblePinCaption(node, slot.direction, slot.name);
  if (text === undefined) return { direction: slot.direction, name: slot.name, box };
  const caption = pinCaptionPlacement(box, placement.side, text);
  return {
    direction: slot.direction,
    name: slot.name,
    box,
    caption: { placement: caption, bounds: pinCaptionBounds(caption) },
  };
}

export function pinGeometry(node: GNode): readonly PinGeometry[] {
  if (node.kind !== "action") return [];
  return (["in", "out"] as const).flatMap(direction => {
    const names = direction === "in" ? node.inPins : node.outPins;
    return names.map(name => geometryForPin(node, { direction, name }));
  });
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

/** Changed pin bounds include their captions; removed geometry cannot cause new collisions. */
export function geometryChanges(previous: NodeGeometry, proposed: NodeGeometry): GeometryChanges {
  const bodyChanged = !sameBounds(previous.body, proposed.body);
  const changedPins = proposed.pins.flatMap(pin => {
    const old = previous.pins.find(p => p.direction === pin.direction && p.name === pin.name);
    const bounds = boxOf(pin.box);
    const caption = pin.caption?.bounds;
    return [
      ...(old && sameBounds(bounds, boxOf(old.box)) ? [] : [bounds]),
      ...(caption && (!old?.caption || !sameBounds(caption, old.caption.bounds)) ? [caption] : []),
    ];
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
