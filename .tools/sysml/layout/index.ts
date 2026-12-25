import { indexBy } from "../lib/fp.ts";
import { union } from "../lib/geometry.ts";
import { isNoteAttachment, type GNode, type GEdge } from "../types.ts";
import { nodeDimensions } from "../model/measurement.ts";
import { buildContext, type LayoutContext } from "./context.ts";
import {
  attachNotes, ensureArrowApproach, snapDecisionMergeEdges,
  straightenHorizontalInputs, straightenLaneEdges,
} from "./edge-paths.ts";
import { adjustLanePositions, computeCanvasAndLanes, verticalLaneLayout } from "./lanes.ts";
import { alignBlocksWithPins } from "./pin-alignment.ts";
import { shiftCoordinates } from "./coordinates.ts";
import { nodeGeometry } from "./node-geometry.ts";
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

/** Contain visible nodes and routes, moving the composition when it extends above or left of the canvas. */
export function containLayout(layout: LayoutResult): LayoutResult {
  const points = layout.routedEdges.flatMap(({ path }) => path);
  const bounds = union([
    { x0: 0, y0: 0, x1: layout.width, y1: layout.height },
    ...layout.nodes.flatMap(node => nodeGeometry(node).visible),
    ...points.map(([x, y]) => ({ x0: x, y0: y, x1: x + ROUTE_CLEARANCE, y1: y + ROUTE_CLEARANCE })),
  ]);
  const dx = -bounds.x0, dy = -bounds.y0;
  const width = bounds.x1 + dx, height = bounds.y1 + dy;
  if (dx === 0 && dy === 0 && width === layout.width && height === layout.height) return layout;
  const { shiftedNodes, shiftedEdges, shiftedLanes } = dx === 0 && dy === 0
    ? { shiftedNodes: layout.nodes, shiftedEdges: layout.routedEdges, shiftedLanes: layout.lanes }
    : shiftCoordinates(layout.nodes, layout.routedEdges, layout.lanes, dx, dy);
  const touches = (edge: number, limit: number) => Math.abs(edge - limit) < 0.5;
  return {
    ...layout,
    width,
    height,
    nodes: shiftedNodes,
    routedEdges: shiftedEdges,
    lanes: shiftedLanes.map((lane, i) => ({
      ...lane,
      w: touches(layout.lanes[i]!.x + lane.w, layout.width) ? width - lane.x : lane.w,
      h: touches(layout.lanes[i]!.y + lane.h, layout.height) ? height - lane.y : lane.h,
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
  return containLayout(alignBlocksWithPins(finalized));
}
