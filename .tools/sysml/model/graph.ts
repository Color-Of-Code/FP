/**
 * Graph node and edge types used by the layout engine and all renderers.
 * Also provides nodeDims() — the canonical size of each node kind.
 */

import {
  ACTION_W, ACTION_H,
  OBJECT_W, OBJECT_H,
  INIT_R, FINAL_R,
  DECISION_SZ,
  PIN_SZ, PIN_PIN,
} from "../theme/theme.ts";
import { maxBy } from "../lib/fp.ts";
import { displayName } from "./names.ts";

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
  if (n.kind === "action") {
    // Reserve room for the centred action label plus captions on both sides.
    const longest = maxBy(n.label.split("\n"), l => l.length)?.length ?? 0;
    const charW = 6.0; // 11pt sans
    const captionW = (pins: readonly string[], direction: "in" | "out", visible: boolean): number =>
      visible
        ? Math.max(0, ...pins.map(pin => Math.ceil(pinLabel(n, direction, pin).length * 4.4)))
        : 0;
    const pinsOn = (side: Side, direction: "in" | "out"): string[] => {
      const selection = pinsAndSides(n, direction);
      return selection.pins.filter(pin =>
        (selection.sides?.[pin] ?? (direction === "in" ? "W" : "E")) === side);
    };
    const sides = (["W", "E"] as const).map(side => ({
      inputs: pinsOn(side, "in"),
      outputs: pinsOn(side, "out"),
    }));
    const centreLabel = Math.ceil(longest * charW);
    const baseWidth = Math.max(ACTION_W, centreLabel + 36);
    const pinSpan = (count: number, gap: number) =>
      count * PIN_SZ + Math.max(0, count - 1) * gap + 12;
    const width = Math.max(
      baseWidth,
      ...sides.map(({ inputs, outputs }) =>
        centreLabel + 2 * (Math.max(captionW(inputs, "in", !n.hideInPinLabels), captionW(outputs, "out", true)) + 12)),
    );
    const pinRows = Math.max(...sides.map(({ inputs, outputs }) => inputs.length + outputs.length));
    const height = Math.max(
      ACTION_H,
      pinRows > 2 || (pinRows === 2 && width > baseWidth) ? 56 : ACTION_H,
      pinSpan(pinRows, n.pinGap ?? PIN_PIN),
      n.label.split("\n").length * 13 + 16,
    );
    return [width, height];
  }
  if (n.kind === "note") {
    // Width = longest line; height = number of lines × line-height + padding.
    const lines = n.noteLines ?? [n.label];
    const longest = maxBy(lines, l => l.length)?.length ?? 0;
    const charW = 5.7; // 11pt regular sans
    const w = Math.max(80, Math.ceil(longest * charW) + 18);
    const h = Math.max(28, lines.length * 14 + 12);
    return [w, h];
  }
  if (n.boundaryPort) return [PIN_SZ, PIN_SZ];
  // object node: width scales with label length
  const charW = 7.2;
  const w = Math.max(OBJECT_W, n.label.length * charW + 20);
  return [w, OBJECT_H];
}
