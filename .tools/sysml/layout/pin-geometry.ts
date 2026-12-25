/**
 * Pin geometry shared by layout (ELK port positions, edge end points) and
 * rendering (pin squares).  Keeping one implementation guarantees that a
 * wire ends exactly where its pin is drawn.
 */

import { PIN_SZ, type GNode, type PinBox, type PinPlacement, type Side } from "../types.ts";
import { pinsAndSides } from "../model/graph.ts";
import {
  anchor, SIDE_OUTWARD, SIDE_TANGENT, square, type CenteredBox, type Point, type Vec,
} from "../lib/geometry.ts";

export type PinDirection = "in" | "out";

export interface PinPos {
  px: number;
  py: number;
  labelAttrs: Record<string, string | number>;
}

type Box = Pick<GNode, "x" | "y" | "w" | "h">;

export function pinPlacementFromElk(
  pin: PinBox,
  node: Pick<GNode, "w" | "h">,
): PinPlacement {
  const [tx] = SIDE_TANGENT[pin.side];
  const offset = tx === 1
    ? pin.x + PIN_SZ / 2 - node.w / 2
    : pin.y + PIN_SZ / 2 - node.h / 2;
  return { side: pin.side, offset };
}

export function pinBoxFromPlacement(
  placement: PinPlacement,
  node: Pick<GNode, "w" | "h">,
): PinBox {
  const [x, y] = anchor(
    { x: node.w / 2, y: node.h / 2, w: node.w, h: node.h },
    placement.side,
    placement.offset,
  );
  return {
    side: placement.side,
    x: x - PIN_SZ / 2,
    y: y - PIN_SZ / 2,
  };
}

export const pinCenter = (node: Box, placement: PinPlacement): Point =>
  anchor(node, placement.side, placement.offset);

export const pinBox = (node: Box, placement: PinPlacement): CenteredBox =>
  square(pinCenter(node, placement), PIN_SZ);

export const pinTip = (node: Box, placement: PinPlacement): Point =>
  anchor(pinBox(node, placement), placement.side);

export function requiredPinHeight(
  minHeight: number,
  center: number,
  pinCenters: readonly number[],
  clearance: number,
): number {
  return Math.max(minHeight, 2 * (clearance + Math.max(...pinCenters.map(y => Math.abs(y - center)))));
}

export function repositionPins(
  pins: Readonly<Record<string, PinPlacement>>,
  shift: number,
  overrides?: ReadonlyMap<string, number>,
): Record<string, PinPlacement> {
  return Object.fromEntries(Object.entries(pins).map(([id, pin]) =>
    [id, { ...pin, offset: overrides?.get(id) ?? pin.offset + shift }]));
}

/** Label placement for a pin square whose top-left corner is (px, py). */
export function pinLabelAttrs(side: Side, px: number, py: number): Record<string, string | number> {
  switch (side) {
    case "UP": return { x: px + PIN_SZ + 4, y: py - 2, "text-anchor": "start", "dominant-baseline": "alphabetic" };
    case "DOWN": return { x: px + PIN_SZ + 4, y: py + PIN_SZ + 2, "text-anchor": "start", "dominant-baseline": "hanging" };
    case "LEFT": return { x: px + PIN_SZ + 2, y: py + PIN_SZ / 2, "text-anchor": "start", "dominant-baseline": "middle" };
    default:  return { x: px - 2, y: py + PIN_SZ / 2, "text-anchor": "end", "dominant-baseline": "middle" };
  }
}

/**
 * Default pin square for slot `i` of `total` on `side`: pins sharing a side
 * are spaced evenly, centred on the node's border.  Used when layout has not
 * recorded where it placed the pin.
 */
export function pinPosition(side: Side, i: number, total: number, n: Box, gap?: number): PinPos {
  const along = (size: number) => gap === undefined
    ? (size / (total + 1)) * (i + 1)
    : size / 2 + (i - (total - 1) / 2) * (PIN_SZ + gap);
  const left = n.x - n.w / 2 - PIN_SZ / 2, top = n.y - n.h / 2 - PIN_SZ / 2;
  const [px, py] =
    side === "UP" ? [left + along(n.w), top]
    : side === "DOWN" ? [left + along(n.w), top + n.h]
    : side === "LEFT" ? [left, top + along(n.h)]
    : [left + n.w, top + along(n.h)];
  return { px, py, labelAttrs: pinLabelAttrs(side, px, py) };
}

/** Side a pin sits on when nothing overrides it (LR: in west / out east; TB: in north / out south). */
export function defaultPinSide(direction: PinDirection, rankdir: "LR" | "TB"): Side {
  if (rankdir === "TB") return direction === "in" ? "UP" : "DOWN";
  return direction === "in" ? "LEFT" : "RIGHT";
}

export interface PinSlot {
  readonly pin: string;
  readonly side: Side;
  /** Position among the pins on the same side. */
  readonly index: number;
  /** Number of pins on that side. */
  readonly total: number;
}

/**
 * Assign every pin of one direction to its side and its slot on that side.
 * Pins sharing a side are spaced evenly; a lone pin is centred.
 */
export function pinSlots(
  pins: readonly string[],
  sideOf: (pin: string) => Side,
): PinSlot[] {
  const totals = new Map<Side, number>();
  pins.forEach(pin => {
    const side = sideOf(pin);
    // eslint-disable-next-line functional/immutable-data -- local counts keep slot assignment linear
    totals.set(side, (totals.get(side) ?? 0) + 1);
  });
  const indexes = new Map<Side, number>();
  return pins.map(pin => {
    const side = sideOf(pin);
    const index = indexes.get(side) ?? 0;
    // eslint-disable-next-line functional/immutable-data -- local counts keep slot assignment linear
    indexes.set(side, index + 1);
    return { pin, side, index, total: totals.get(side)! };
  });
}

export interface DirectedPinSlot extends PinSlot {
  readonly direction: PinDirection;
}

export function directedPinSlots(
  n: Pick<GNode, "inPins" | "outPins" | "inPinSides" | "outPinSides">,
  rankdir: "LR" | "TB" = "LR",
): readonly DirectedPinSlot[] {
  return (["in", "out"] as const).flatMap(direction =>
    nodePinSlots(n, direction, rankdir).map(slot => ({ ...slot, direction })),
  );
}

/** Slots for the in or out pins of a node, honouring `inPinSides` / `outPinSides`. */
export function nodePinSlots(
  n: Pick<GNode, "inPins" | "outPins" | "inPinSides" | "outPinSides">,
  direction: PinDirection,
  rankdir: "LR" | "TB" = "LR",
): PinSlot[] {
  const fallback = defaultPinSide(direction, rankdir);
  const selection = pinsAndSides(n, direction);
  return pinSlots(
    selection.pins,
    pin => selection.sides?.[pin] ?? fallback,
  );
}

export interface PinRect {
  readonly side: Side;
  /** Top-left corner of the pin square in diagram coordinates. */
  readonly px: number;
  readonly py: number;
}

/** The drawn pin square: as placed by layout when recorded, else the default slot. */
export function pinRect(
  n: GNode,
  direction: PinDirection,
  pin: string,
  rankdir: "LR" | "TB" = "LR",
): PinRect | undefined {
  const placed = n.pinPlacements?.[direction][pin];
  if (placed) {
    const box = pinBox(n, placed);
    return { side: placed.side, px: box.x - PIN_SZ / 2, py: box.y - PIN_SZ / 2 };
  }
  const slot = nodePinSlots(n, direction, rankdir).find(s => s.pin === pin);
  if (!slot) return undefined;
  const { px, py } = pinPosition(slot.side, slot.index, slot.total, n, n.pinGap);
  return { side: slot.side, px, py };
}

export interface PinAnchor {
  /** Midpoint of the pin square's outer edge, where an attached wire's tip must land. */
  readonly x: number;
  readonly y: number;
  readonly side: Side;
  /** Unit vector pointing away from the node. */
  readonly outward: Vec;
}

/** Outer-edge midpoint and outward direction of a drawn pin, or undefined when the node has no such pin. */
export function findPinAnchor(
  n: GNode,
  direction: PinDirection,
  pin: string,
  rankdir: "LR" | "TB" = "LR",
): PinAnchor | undefined {
  const r = pinRect(n, direction, pin, rankdir);
  if (!r) return undefined;
  const half = PIN_SZ / 2;
  const pinBox = square([r.px + half, r.py + half], PIN_SZ);
  const [x, y] = anchor(pinBox, r.side);
  return { x, y, side: r.side, outward: SIDE_OUTWARD[r.side] };
}
