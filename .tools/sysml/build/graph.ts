/**
 * Shared graph construction helpers for activity and IBD renderers.
 *
 * Pure functions shared by the activity and IBD graph builders.
 */

import type { GNode, GEdge } from "../types.ts";
import type { LaneBlock } from "../model/ast.ts";
import type { LaneSpec } from "../layout/types.ts";
import { nodeDims } from "../types.ts";
import { indexBy, bothInMap, pipe, A, O } from "../lib/fp.ts";

/** Recompute a node's canonical width and height from its kind and labels. */
export const withNodeDimensions = (node: GNode): GNode => {
  const [w, h] = nodeDims(node);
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
  memberOrders: alignLaneColumns ? lane.memberOrders ?? lane.members.map((_, i) => i) : undefined,
}));

// ── Node-map builder (used by every renderer) ─────────────────────────────

/** Build an id→node lookup map from a flat node list. */
export const buildNodeMap = (nodes: readonly GNode[]): Map<string, GNode> =>
  indexBy(nodes, n => n.id);

// ── Edge filtering ────────────────────────────────────────────────────────

/**
 * Keep only edges whose `from` and `to` exist in the node map.
 * Curried for `pipe` use: `pipe(edges, filterEdges(nodeMap))`.
 */
export const filterEdges = <V, E extends { from: string; to: string }>(
  nodeMap: ReadonlyMap<string, V>,
) => (edges: readonly E[]): E[] => edges.filter(bothInMap(nodeMap));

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

/**
 * Build note nodes and the matching attachment edges, dropping any edges
 * whose endpoints are missing from the node map.  Used by both renderers.
 */
export const buildNotes = (
  notes: readonly { id: string; text: string; target: string }[],
  tooltips: Record<string, string>,
): { noteNodes: GNode[]; noteEdgesOf: (nodeMap: ReadonlyMap<string, GNode>) => GEdge[] } => {
  const built = notes.map(note => buildNoteNode(note, tooltips));
  const noteNodes = built.map(b => b.node);
  const noteEdgesOf = (nodeMap: ReadonlyMap<string, GNode>): GEdge[] =>
    pipe(
      built,
      A.filterMap(b => b.edge && nodeMap.has(b.edge.from) && nodeMap.has(b.edge.to)
        ? O.some(b.edge)
        : O.none),
    );
  return { noteNodes, noteEdgesOf };
};

