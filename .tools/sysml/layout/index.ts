import { indexBy } from "../lib/fp.ts";
import { isNoteAttachment, type GNode, type GEdge } from "../types.ts";
import { nodeDimensions } from "../model/measurement.ts";
import { buildContext, type LayoutContext } from "./context.ts";
import {
  attachNotes, ensureArrowApproach, snapDecisionMergeEdges,
  straightenHorizontalInputs, straightenLaneEdges,
} from "./edge-paths.ts";
import { adjustLanePositions, computeCanvasAndLanes, verticalLaneLayout } from "./lanes.ts";
import { alignBlocksWithPins } from "./pin-alignment.ts";
import { optimizePlacement } from "./placement.ts";
import type { LaneSpec, LayoutResult, RoutedEdge } from "./types.ts";

export { straightenHorizontalInputs } from "./edge-paths.ts";
export type { LaneSpec } from "./types.ts";

function prepareGraph(
  nodes: readonly GNode[],
  edges: readonly GEdge[],
  rankdir: "LR" | "TB",
  lanes: readonly LaneSpec[],
): { nodes: GNode[]; context: LayoutContext } {
  const sizedNodes = nodes.map(node => {
    if (node.kind === "action") return node; // Action sizing depends on the resolved pin sides.
    const [w, h] = nodeDimensions(node);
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
    isNoteAttachment(wire.edge) ? wire : { ...wire, path: ensureArrowApproach(wire.path) });
}

// Matches the lane padding below the lowest node.
const ROUTE_CLEARANCE = 12;

/** Grow the canvas, and lanes that touch its edges, so that every routed wire stays inside. */
function containRoutes(layout: LayoutResult): LayoutResult {
  const points = layout.routedEdges.flatMap(({ path }) => path);
  const width = Math.max(layout.width, ...points.map(([x]) => x + ROUTE_CLEARANCE));
  const height = Math.max(layout.height, ...points.map(([, y]) => y + ROUTE_CLEARANCE));
  if (width === layout.width && height === layout.height) return layout;
  const touches = (edge: number, limit: number) => Math.abs(edge - limit) < 0.5;
  return {
    ...layout,
    width,
    height,
    lanes: layout.lanes.map(lane => ({
      ...lane,
      w: touches(lane.x + lane.w, layout.width) ? width - lane.x : lane.w,
      h: touches(lane.y + lane.h, layout.height) ? height - lane.y : lane.h,
    })),
  };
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
  const placement = await optimizePlacement(prepared.nodes, edges, prepared.context);
  const width = placement.width ?? 200;
  const height = placement.height ?? 100;
  const positionedEdges = placement.routedEdges.map(wire => wire.edge);
  const vertical = prepared.context.useLanes && prepared.context.rankdir === "TB"
    ? verticalLaneLayout(placement.positioned, prepared.context) : undefined;
  const adjustedNodes = vertical?.nodes ?? (prepared.context.useLanes
    ? adjustLanePositions(placement.positioned, positionedEdges, prepared.context)
    : placement.positioned);
  const context = {
    ...prepared.context,
    nodeIndex: indexBy(adjustedNodes, node => node.id),
  };
  const canvas = vertical ?? computeCanvasAndLanes(adjustedNodes, context, width, height);
  const base: LayoutResult = {
    width: canvas.totalW,
    height: canvas.totalH,
    nodes: adjustedNodes,
    routedEdges: routeEdges(placement.routedEdges, context),
    lanes: canvas.laneGeoms,
  };
  const finalized = placement.parallelActions.size === 0
    ? base
    : straightenHorizontalInputs(base, placement.parallelActions);
  return containRoutes(alignBlocksWithPins(finalized));
}
