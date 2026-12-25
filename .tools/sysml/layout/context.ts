import { indexBy } from "../lib/fp.ts";
import { isNoteAttachment, type GEdge, type GNode } from "../types.ts";
import type { LaneSpec } from "./types.ts";
import type { Side } from "../types.ts";

/** Pre-computed lookup tables shared across layout phases. */
export interface LayoutContext {
  readonly nodeIndex:  Map<string, GNode>;
  readonly mergeIds:   Set<string>;
  readonly hasOutgoing: Set<string>;
  readonly hasIncoming: Set<string>;
  readonly useLanes:   boolean;
  readonly lanes:      readonly LaneSpec[];
  readonly rankdir:    "LR" | "TB";
  readonly direction:  string;
  readonly leafRankdir: "LR" | "TB";
  readonly inSide:     Side;
  readonly outSide:    Side;
  readonly altSide:    Side;
  /** nodeId → laneId (empty when no lanes). */
  readonly laneOf:     Map<string, string>;
  /** nodeId → lane index (empty when no lanes). */
  readonly laneRankOf: Map<string, number>;
  /** nodeId → shared column in an aligned view. */
  readonly laneColumnOf: Map<string, number>;
}

export function buildContext(
  nodes: readonly GNode[],
  edges: readonly GEdge[],
  rankdir: "LR" | "TB",
  lanes: readonly LaneSpec[],
): LayoutContext {
  const nodeIndex = indexBy(nodes, n => n.id);
  const mergeIds = new Set(nodes.filter(n => n.kind === "merge").map(n => n.id));
  const nonNoteEdges = edges.filter(e => !isNoteAttachment(e));
  const hasOutgoing = new Set(nonNoteEdges.map(e => e.from));
  const hasIncoming = new Set(nonNoteEdges.map(e => e.to));
  const useLanes = lanes.length > 0;
  const direction = rankdir === "TB" ? "DOWN" : "RIGHT";
  const leafRankdir = rankdir;
  const inSide  = leafRankdir === "TB" ? "UP" : "LEFT";
  const outSide = leafRankdir === "TB" ? "DOWN" : "RIGHT";
  const altSide = leafRankdir === "TB" ? "RIGHT" : "DOWN";

  const laneOf = new Map<string, string>(
    lanes.flatMap(l => l.members.map(m => [m, l.id] as const)),
  );
  const laneRankOf = new Map<string, number>(
    lanes.flatMap((l, i) => l.members.map(m => [m, i] as const)),
  );
  const laneColumnOf = new Map(
    rankdir === "LR" ? lanes.flatMap(l => l.members.flatMap((id, i) => {
      const column = l.memberSlots?.[i];
      return column !== undefined && Number.isFinite(column) && nodeIndex.has(id)
        ? [[id, column] as const] : [];
    })) : [],
  );

  return {
    nodeIndex, mergeIds, hasOutgoing, hasIncoming,
    useLanes, lanes, rankdir, direction, leafRankdir,
    inSide, outSide, altSide, laneOf, laneRankOf, laneColumnOf,
  };
}
