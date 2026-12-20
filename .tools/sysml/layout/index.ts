import { indexBy } from "../lib/fp.ts";
import { isNoteAttachment, nodeDims, type GNode, type GEdge } from "../types.ts";
import { buildContext, type LayoutContext } from "./context.ts";
import {
  attachNotes, ensureArrowApproach, snapDecisionMergeEdges,
  straightenHorizontalInputs, straightenLaneEdges,
} from "./edge-paths.ts";
import { adjustLanePositions, computeCanvasAndLanes, verticalLaneLayout } from "./lanes.ts";
import { optimizePlacement } from "./placement.ts";
import type { LaneSpec, LayoutResult, RoutedEdge } from "./types.ts";

export { straightenHorizontalInputs } from "./edge-paths.ts";
export type { LaneSpec } from "./types.ts";

interface PreparedGraph {
  nodes: GNode[];
  edges: readonly GEdge[];
  context: LayoutContext;
}

interface PositionedGraph {
  width: number;
  height: number;
  nodes: GNode[];
  routedEdges: RoutedEdge[];
  context: LayoutContext;
  parallelActions: ReadonlySet<string>;
}

interface RoutedGraph {
  width: number;
  height: number;
  nodes: GNode[];
  routedEdges: RoutedEdge[];
  lanes: LayoutResult["lanes"];
  parallelActions: ReadonlySet<string>;
}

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
    edges,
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
    isNoteAttachment(wire.edge) ? wire : { ...wire, path: ensureArrowApproach(wire.path) });
}

async function positionGraph(prepared: PreparedGraph): Promise<PositionedGraph> {
  const placement = await optimizePlacement(prepared.nodes, prepared.edges, prepared.context);
  return {
    width: placement.width ?? 200,
    height: placement.height ?? 100,
    nodes: placement.positioned,
    routedEdges: placement.routedEdges,
    context: prepared.context,
    parallelActions: placement.parallelActions,
  };
}

function routeGraph(positioned: PositionedGraph): RoutedGraph {
  const { context } = positioned;
  const edges = positioned.routedEdges.map(wire => wire.edge);
  const vertical = context.useLanes && context.rankdir === "TB"
    ? verticalLaneLayout(positioned.nodes, context) : undefined;
  const adjustedNodes = vertical?.nodes ?? (context.useLanes
    ? adjustLanePositions(positioned.nodes, edges, context)
    : positioned.nodes);
  const adjustedContext = {
    ...context,
    nodeIndex: indexBy(adjustedNodes, node => node.id),
  };
  const { totalW, totalH, laneGeoms } = vertical ?? computeCanvasAndLanes(
    adjustedNodes,
    adjustedContext,
    positioned.width,
    positioned.height,
  );
  return {
    width: totalW,
    height: totalH,
    nodes: adjustedNodes,
    routedEdges: routeEdges(positioned.routedEdges, adjustedContext),
    lanes: laneGeoms,
    parallelActions: positioned.parallelActions,
  };
}

function finalizeLayout(routed: RoutedGraph): LayoutResult {
  const { parallelActions, ...layout } = routed;
  return parallelActions.size === 0
    ? layout
    : straightenHorizontalInputs(layout, parallelActions);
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
  const positioned = await positionGraph(prepared);
  return finalizeLayout(routeGraph(positioned));
}
