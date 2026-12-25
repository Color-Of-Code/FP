/**
 * Shared graph construction helpers for activity and IBD renderers.
 *
 * Pure functions shared by the activity and IBD graph builders.
 */

import type { GNode, GEdge } from "../types.ts";
import type { LaneBlock } from "../model/ast.ts";
import type { LaneSpec } from "../layout/types.ts";
import { nodeDimensions } from "../model/measurement.ts";
/** Recompute a node's canonical width and height from its kind and labels. */
export const withNodeDimensions = (node: GNode): GNode => {
  const [w, h] = nodeDimensions(node);
  return { ...node, w, h };
};

/** Convert AST swimlanes to layout specs, optionally assigning shared columns. */
export const buildLaneSpecs = (
  lanes: readonly LaneBlock[] | undefined,
  alignLaneColumns: boolean | undefined,
): LaneSpec[] => (lanes ?? []).map(lane => ({
  id: lane.id,
  label: lane.label,
  members: lane.members,
  memberSlots: alignLaneColumns ? lane.memberSlots ?? lane.members.map((_, i) => i) : undefined,
}));

// ── Note node helper ──────────────────────────────────────────────────────

/** Build a GNode + GEdge pair for a note annotation. */
export function buildNoteNode(
  note: { id: string; text: string; target: string },
  tooltips: Record<string, string>,
): { node: GNode; edge: GEdge | null } {
  const lines = note.text.split(/\\n|\n/);
  const base: GNode = {
    id: note.id,
    label: lines[0] ?? "",
    kind: "note",
    isHof: false,
    tooltip: tooltips[note.id],
    x: 0, y: 0, w: 0, h: 0,
    inPins: [], outPins: [],
    noteLines: lines,
  };
  const node = withNodeDimensions(base);
  const edge: GEdge | null = note.target
    ? {
        kind: "noteAttachment",
        from: note.id,
        to: note.target,
      }
    : null;
  return { node, edge };
}

export const buildNotes = (
  notes: readonly { id: string; text: string; target: string }[],
  tooltips: Record<string, string>,
): { noteNodes: GNode[]; noteEdges: GEdge[] } => {
  const built = notes.map(note => buildNoteNode(note, tooltips));
  return {
    noteNodes: built.map(b => b.node),
    noteEdges: built.flatMap(b => b.edge ? [b.edge] : []),
  };
};

