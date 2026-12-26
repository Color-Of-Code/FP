import { indexBy } from "../lib/fp.ts";
import { isNoteAttachment, isObjectFlow, type GEdge, type GNode, type LayoutDirection, type ObjectFlowEdge } from "../types.ts";
import type { LaneSpec } from "./types.ts";
import { O } from "../lib/fp.ts";
import { FLOW_SIDES } from "./pin-geometry.ts";

/** Pre-computed lookup tables shared across layout phases. */
export interface LayoutContext {
  readonly nodeIndex:  ReadonlyMap<string, GNode>;
  readonly hasOutgoing: ReadonlySet<string>;
  readonly hasIncoming: ReadonlySet<string>;
  readonly useLanes:   boolean;
  readonly lanes:      readonly LaneSpec[];
  readonly rankdir:    LayoutDirection;
  readonly direction:  string;
  /** nodeId → lane index (empty when no lanes). */
  readonly laneRankOf: ReadonlyMap<string, number>;
  /** nodeId → shared column in an aligned view. */
  readonly laneColumnOf: ReadonlyMap<string, number>;
  readonly incomingEdges: ReadonlyMap<string, readonly { edge: GEdge; index: number }[]>;
  readonly outgoingEdges: ReadonlyMap<string, readonly { edge: GEdge; index: number }[]>;
}

export interface CrossLaneEndpoints {
  readonly source: GNode;
  readonly target: GNode;
  readonly sourceRank: number;
  readonly targetRank: number;
}

export function objectFlowsAt(
  index: LayoutContext["incomingEdges"],
  nodeId: string,
): ObjectFlowEdge[] {
  return (index.get(nodeId) ?? []).map(({ edge }) => edge).filter(isObjectFlow);
}

export function resolveCrossLaneEndpoints(
  nodeIndex: ReadonlyMap<string, GNode>,
  laneRankOf: LayoutContext["laneRankOf"],
): (edge: GEdge) => O.Option<CrossLaneEndpoints> {
  return edge => {
    const source = nodeIndex.get(edge.from);
    const target = nodeIndex.get(edge.to);
    if (!source || !target) return O.none;
    const sourceRank = laneRankOf.get(source.id);
    const targetRank = laneRankOf.get(target.id);
    if (sourceRank === undefined || targetRank === undefined || sourceRank === targetRank) {
      return O.none;
    }
    return O.some({ source, target, sourceRank, targetRank });
  };
}

export function buildContext(
  nodes: readonly GNode[],
  edges: readonly GEdge[],
  rankdir: LayoutDirection,
  lanes: readonly LaneSpec[],
): LayoutContext {
  const nodeIndex = indexBy(nodes, n => n.id);
  const nonNoteEdges = edges.filter(e => !isNoteAttachment(e));
  const hasOutgoing = new Set(nonNoteEdges.map(e => e.from));
  const hasIncoming = new Set(nonNoteEdges.map(e => e.to));
  const useLanes = lanes.length > 0;
  const direction = FLOW_SIDES[rankdir].output;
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
  const indexedEdges = edges.map((edge, index) => ({ edge, index }));
  const incomingEdges = Map.groupBy(indexedEdges, entry => entry.edge.to);
  const outgoingEdges = Map.groupBy(indexedEdges, entry => entry.edge.from);

  return {
    nodeIndex, hasOutgoing, hasIncoming,
    useLanes, lanes, rankdir, direction,
    laneRankOf, laneColumnOf,
    incomingEdges, outgoingEdges,
  };
}
