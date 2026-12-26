/**
 * Graph node and edge types used by the layout engine and all renderers.
 */

import { displayName } from "./names.ts";
import type { LayoutDirection } from "./ast.ts";

// ── Pin placement ──────────────────────────────────────────────────────────

/** Side of a node's border. */
export type Side = "UP" | "DOWN" | "LEFT" | "RIGHT";

const DEFAULT_PIN_SIDES: Record<LayoutDirection, Record<"in" | "out", Side>> = {
  LR: { in: "LEFT", out: "RIGHT" },
  TB: { in: "UP", out: "DOWN" },
};

export const defaultPinSide = (direction: "in" | "out", rankdir: LayoutDirection): Side =>
  DEFAULT_PIN_SIDES[rankdir][direction];

/** The side each pin of one direction sits on, keyed by pin name. */
export type PinSides = Record<string, Side>;

export interface PinsAndSides {
  readonly pins: readonly string[];
  readonly sides: PinSides | undefined;
}

export function pinsAndSides(
  node: Pick<GNode, "inPins" | "outPins" | "inPinSides" | "outPinSides">,
  direction: "in" | "out",
): PinsAndSides {
  return direction === "in"
    ? { pins: node.inPins, sides: node.inPinSides }
    : { pins: node.outPins, sides: node.outPinSides };
}

/** A pin's side and center-relative offset along it. */
export interface PinPlacement {
  readonly side: Side;
  readonly offset: number;
}

// ── Graph node ─────────────────────────────────────────────────────────────

export interface GNode {
  id:         string;
  label:      string;
  stereotype?: string;
  kind: "action" | "object" | "initial" | "final" | "decision" | "merge" | "note";
  isHof:      boolean;
  /** Lane-style activity diagrams suppress noisy input-pin captions. */
  hideInPinLabels?: boolean;
  tooltip?:   string;
  x: number; y: number;
  w: number; h: number;
  inPins:     string[];
  outPins:    string[];
  pinGap?: number;
  pinLabels?: Record<"in" | "out", ReadonlyMap<string, string>>;
  /**
   * Side of the node each in pin / out pin is drawn on, keyed by pin name
   * (action nodes only).  Layout fills these for every pin so the drawn pin
   * and the routed wire agree; absent entries fall back to the layout
   * direction's default (LR: in west, out east; TB: in north, out south).
   * Values are: "UP", "DOWN", "LEFT", "RIGHT".
   */
  inPinSides?:  PinSides;
  outPinSides?: PinSides;
  /** Center-relative pin positions, used consistently by layout and rendering. */
  pinPlacements?: {
    in:  Record<string, PinPlacement>;
    out: Record<string, PinPlacement>;
  };
  /**
   * IBD block-boundary port.  Laid out as a tiny object node so connections
   * can be routed to it, then drawn as a port square on the block frame.
   */
  boundaryPort?: "in" | "out";
  /** Multi-line text body for note nodes (split on \n). */
  noteLines?: string[];
}

// ── Graph edge ─────────────────────────────────────────────────────────────

interface GEdgeBase {
  from:         string;
  to:           string;
}

interface LabelledEdge extends GEdgeBase {
  label?:       string;
  /**
   * Place this edge's label on its first segment (typically near the source)
   * rather than at the longest-segment midpoint. Used for alt-exit edges.
   */
  labelNearSource?: boolean;
}

export interface ObjectFlowEdge extends LabelledEdge {
  kind: "objectFlow";
  isHof: boolean;
  /** Output-pin id on `from` (only meaningful when `from` is an action node). */
  srcPin?:      string;
  /** Input-pin id on `to` (only meaningful when `to` is an action node). */
  dstPin?:      string;
}

export interface ControlFlowEdge extends LabelledEdge {
  kind: "controlFlow";
}

/** Dashed, undirected, no arrowhead, and lighter weight in layout. */
export interface NoteAttachmentEdge extends GEdgeBase {
  kind: "noteAttachment";
}

export type GEdge = ObjectFlowEdge | ControlFlowEdge | NoteAttachmentEdge;

export const isBlock = (node: GNode): boolean =>
  node.kind === "action" || node.kind === "object";

export const isControlNode = (node: GNode): boolean =>
  node.kind === "decision" || node.kind === "merge";

export const isObjectFlow = (edge: GEdge): edge is ObjectFlowEdge =>
  edge.kind === "objectFlow";

export const isControlFlow = (edge: GEdge): edge is ControlFlowEdge =>
  edge.kind === "controlFlow";

export const isNoteAttachment = (edge: GEdge): edge is NoteAttachmentEdge =>
  edge.kind === "noteAttachment";

export const isHofFlow = (edge: GEdge): boolean =>
  isObjectFlow(edge) && edge.isHof;

export const pinLabel = (node: GNode, direction: "in" | "out", pin: string): string =>
  node.pinLabels?.[direction].get(pin) ?? displayName(pin);

export const visiblePinCaption = (node: GNode, direction: "in" | "out", pin: string): string | undefined =>
  direction === "in" && node.hideInPinLabels ? undefined : pinLabel(node, direction, pin) || undefined;
