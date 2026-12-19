import { indexBy } from "../lib/fp.ts";
import { nodeDims, type GNode, type GEdge } from "../types.ts";
import { buildContext, type LayoutContext } from "./context.ts";
import {
  attachNotes, ensureArrowApproach, snapDecisionMergeEdges,
  straightenHorizontalInputs, straightenLaneEdges,
} from "./edge-paths.ts";
import { adjustLanePositions, computeCanvasAndLanes } from "./lanes.ts";
import { optimizePlacement } from "./placement.ts";
import type { LaneSpec, LayoutResult, RoutedEdge } from "./types.ts";

export { straightenHorizontalInputs } from "./edge-paths.ts";
export type { LaneSpec } from "./types.ts";

interface PreparedGraph {
  nodes: GNode[];
  context: LayoutContext;
}

type PositionedGraph = Awaited<ReturnType<typeof optimizePlacement>>;

function prepareGraph(
  nodes: readonly GNode[],
  edges: readonly GEdge[],
  rankdir: "LR" | "TB",
  lanes: readonly LaneSpec[],
): PreparedGraph {
  const sizedNodes = nodes.map(node => {
    if (node.kind === "action") return node; // Action sizing depends on the resolved pin sides.
    const [w, h] = nodeDims(node);
    return { ...node, w, h };
  });

  return {
    nodes: sizedNodes,
    context: buildContext(sizedNodes, edges, rankdir, lanes),
  };
}

function routeEdges(
  routedEdges: readonly RoutedEdge[],
  context: LayoutContext,
): RoutedEdge[] {
  const laneEdges = context.useLanes
    ? straightenLaneEdges(routedEdges, context)
    : routedEdges;
  const snappedEdges = snapDecisionMergeEdges(laneEdges, context);

  return attachNotes(snappedEdges, context).map(wire =>
    wire.edge.isNoteAttachment ? wire : { ...wire, path: ensureArrowApproach(wire.path) });
}

function finalizeLayout(
  positioned: PositionedGraph,
  edges: readonly GEdge[],
  context: LayoutContext,
): LayoutResult {
  const adjustedNodes = context.useLanes
    ? adjustLanePositions(positioned.positioned, edges, context)
    : positioned.positioned;
  const adjustedContext = {
    ...context,
    nodeIndex: indexBy(adjustedNodes, node => node.id),
  };
  const { totalW, totalH, laneGeoms } = computeCanvasAndLanes(
    adjustedNodes,
    adjustedContext,
    positioned.width ?? 200,
    positioned.height ?? 100,
  );
  const layout: LayoutResult = {
    width: totalW,
    height: totalH,
    nodes: adjustedNodes,
    routedEdges: routeEdges(positioned.routedEdges, adjustedContext),
    lanes: laneGeoms,
  };

  return positioned.parallelActions.size === 0
    ? layout
    : straightenHorizontalInputs(layout, positioned.parallelActions);
}

/** Run ELK layered placement and orthogonal routing without mutating the inputs. */
export async function layoutGraph(
  nodes: readonly GNode[],
  edges: readonly GEdge[],
  rankdir: "LR" | "TB" = "LR",
  lanes: readonly LaneSpec[] = [],
): Promise<LayoutResult> {
  if (nodes.length === 0) {
    return { width: 200, height: 100, nodes: [], routedEdges: edges.map(edge => ({ edge, path: [] })), lanes: [] };
  }

  const prepared = prepareGraph(nodes, edges, rankdir, lanes);
  const positioned = await optimizePlacement(prepared.nodes, edges, prepared.context);
  return finalizeLayout(positioned, edges, prepared.context);
}
