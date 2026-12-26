/**
 * Pin geometry shared by layout (ELK port positions, edge end points) and
 * rendering (pin squares).  Keeping one implementation guarantees that a
 * wire ends exactly where its pin is drawn.
 */

import { PIN_SZ, type GNode, type LayoutDirection, type PinPlacement, type Side } from "../types.ts";
import { pinsAndSides } from "../model/graph.ts";
import {
  anchor, boxOf, SIDE_OUTWARD, SIDE_TANGENT, square, type CenteredBox, type Point, type Vec,
} from "../lib/geometry.ts";

export type PinDirection = "in" | "out";

export const pinKey = (direction: PinDirection, name: string): string => `${direction}:${name}`;

type Box = Pick<GNode, "x" | "y" | "w" | "h">;

const PIN_CAPTION_CLEARANCE = 2;
const PIN_CAPTION_COLUMN_GAP = 4;

export interface FlowSides {
  readonly input: Side;
  readonly output: Side;
  readonly previousLane: Side;
  readonly nextLane: Side;
}

export const FLOW_SIDES: Record<LayoutDirection, FlowSides> = {
  LR: {
    input: "LEFT",
    output: "RIGHT",
    previousLane: "UP",
    nextLane: "DOWN",
  },
  TB: {
    input: "UP",
    output: "DOWN",
    previousLane: "LEFT",
    nextLane: "RIGHT",
  },
};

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

export interface TextPlacement {
  readonly text: string;
  readonly origin: Point;
  readonly alignment: "start" | "middle" | "end";
  readonly baseline: "alphabetic" | "hanging" | "middle";
}

/** Caption placement derived from the same centered square used to draw the pin. */
export function pinCaptionPlacement(box: CenteredBox, side: Side, text: string): TextPlacement {
  const bounds = boxOf(box);
  switch (side) {
    case "UP": return { text, origin: [bounds.x1 + PIN_CAPTION_COLUMN_GAP, bounds.y0 - PIN_CAPTION_CLEARANCE], alignment: "start", baseline: "alphabetic" };
    case "DOWN": return { text, origin: [bounds.x1 + PIN_CAPTION_COLUMN_GAP, bounds.y1 + PIN_CAPTION_CLEARANCE], alignment: "start", baseline: "hanging" };
    case "LEFT": return { text, origin: [bounds.x1 + PIN_CAPTION_CLEARANCE, box.y], alignment: "start", baseline: "middle" };
    default: return { text, origin: [bounds.x0 - PIN_CAPTION_CLEARANCE, box.y], alignment: "end", baseline: "middle" };
  }
}

/**
 * Default pin square for slot `i` of `total` on `side`: pins sharing a side
 * are spaced evenly, centred on the node's border.  Used when layout has not
 * recorded where it placed the pin.
 */
export function pinPlacementForSlot(
  side: Side,
  index: number,
  total: number,
  node: Pick<GNode, "w" | "h">,
  gap?: number,
): PinPlacement {
  const [tx] = SIDE_TANGENT[side];
  const length = tx === 1 ? node.w : node.h;
  const along = gap === undefined
    ? (length / (total + 1)) * (index + 1)
    : length / 2 + (index - (total - 1) / 2) * (PIN_SZ + gap);
  return { side, offset: along - length / 2 };
}

export function placementForSlot(node: GNode, slot: DirectedPinSlot): PinPlacement {
  return node.pinPlacements?.[slot.direction][slot.pin]
    ?? pinPlacementForSlot(slot.side, slot.index, slot.total, node, node.pinGap);
}

/** Side a pin sits on when nothing overrides it (LR: in west / out east; TB: in north / out south). */
export function defaultPinSide(direction: PinDirection, rankdir: LayoutDirection): Side {
  return direction === "in"
    ? FLOW_SIDES[rankdir].input
    : FLOW_SIDES[rankdir].output;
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

export const CLOCKWISE: readonly Side[] = ["UP", "RIGHT", "DOWN", "LEFT"];

export function clockwisePinIndexes(
  slots: readonly DirectedPinSlot[],
): ReadonlyMap<string, number> {
  const ordered = CLOCKWISE.flatMap(side =>
    slots
      .filter(slot => slot.side === side)
      .sort((a, b) => {
        if (side === "UP" || side === "RIGHT") return a.index - b.index;
        return b.index - a.index;
      }),
  );
  return new Map(ordered.map((slot, index) => [pinKey(slot.direction, slot.pin), index]));
}

export function directedPinSlots(
  n: Pick<GNode, "inPins" | "outPins" | "inPinSides" | "outPinSides">,
  rankdir: LayoutDirection = "LR",
): readonly DirectedPinSlot[] {
  const directions: readonly PinDirection[] = ["in", "out"];
  return directions.flatMap(direction =>
    nodePinSlots(n, direction, rankdir).map(slot => ({ ...slot, direction })),
  );
}

/** Slots for the in or out pins of a node, honouring `inPinSides` / `outPinSides`. */
export function nodePinSlots(
  n: Pick<GNode, "inPins" | "outPins" | "inPinSides" | "outPinSides">,
  direction: PinDirection,
  rankdir: LayoutDirection = "LR",
): PinSlot[] {
  const fallback = defaultPinSide(direction, rankdir);
  const selection = pinsAndSides(n, direction);
  return pinSlots(
    selection.pins,
    pin => selection.sides?.[pin] ?? fallback,
  );
}

export function pinPlacementForNode(
  node: GNode,
  direction: PinDirection,
  pin: string,
  rankdir: LayoutDirection = "LR",
): PinPlacement | undefined {
  const placed = node.pinPlacements?.[direction][pin];
  if (placed) return placed;
  const slot = nodePinSlots(node, direction, rankdir).find(candidate => candidate.pin === pin);
  return slot ? placementForSlot(node, { ...slot, direction }) : undefined;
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
  rankdir: LayoutDirection = "LR",
): PinAnchor | undefined {
  const placement = pinPlacementForNode(n, direction, pin, rankdir);
  if (!placement) return undefined;
  const [x, y] = pinTip(n, placement);
  return { x, y, side: placement.side, outward: SIDE_OUTWARD[placement.side] };
}
