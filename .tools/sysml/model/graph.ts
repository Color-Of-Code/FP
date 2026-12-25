/**
 * Graph node and edge types used by the layout engine and all renderers.
 * Also provides nodeDims() — the canonical size of each node kind.
 */

import {
  INIT_R, FINAL_R,
  DECISION_SZ,
  PIN_SZ,
} from "../theme/theme.ts";
import { displayName } from "./names.ts";
import { measureAction, measureNote, measureObject } from "./measurement.ts";

// ── Pin placement ──────────────────────────────────────────────────────────

/** Compass side of a node's border. */
export type Side = "N" | "S" | "E" | "W";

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

/** A pin square placed by layout: its side and top-left corner relative to the node's top-left. */
export interface PinBox {
  side: Side;
  x: number;
  y: number;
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
   * Values are compass-style sides: "N", "S", "E", "W".
   */
  inPinSides?:  PinSides;
  outPinSides?: PinSides;
  /**
   * Where layout actually placed each pin square: its side and its top-left
   * corner relative to the node's top-left corner.  Rendering and edge
   * rewriting use this so a wire ends exactly where its pin is drawn.
   */
  pinBoxes?: {
    in:  Record<string, PinBox>;
    out: Record<string, PinBox>;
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

// ── Node dimensions ────────────────────────────────────────────────────────

/** Return the (width, height) of a node based on its kind and label. */
export function nodeDims(n: GNode): [number, number] {
  if (n.kind === "initial")   return [INIT_R * 2,    INIT_R * 2];
  if (n.kind === "final")     return [FINAL_R * 2,   FINAL_R * 2];
  if (isControlNode(n)) {
    const w = n.label ? Math.max(DECISION_SZ, n.label.length * 6 + 16) : DECISION_SZ;
    return [w, DECISION_SZ];
  }
  if (n.kind === "action") return measureAction(n);
  if (n.kind === "note") return measureNote(n);
  if (n.boundaryPort) return [PIN_SZ, PIN_SZ];
  return measureObject(n);
}
