import { indexBy, requireAt } from "../lib/fp.ts";
import { nodeDims, type GNode, type GEdge } from "../types.ts";
import { buildContext } from "./context.ts";
import {
  attachNotes, ensureArrowApproach, snapDecisionMergeEdges,
  straightenHorizontalInputs, straightenLaneEdges,
} from "./edge-paths.ts";
import { extractEdgePaths } from "./elk.ts";
import { adjustLanePositions, computeCanvasAndLanes } from "./lanes.ts";
import { optimizePlacement } from "./placement.ts";
import type { LaneSpec, LayoutResult } from "./types.ts";

export { straightenHorizontalInputs } from "./edge-paths.ts";
export type { LaneSpec } from "./types.ts";

/** Run ELK layered placement and orthogonal routing without mutating the inputs. */
export async function layoutGraph(
  nodes: readonly GNode[],
  edges: readonly GEdge[],
  rankdir: "LR" | "TB" = "LR",
  lanes: readonly LaneSpec[] = [],
): Promise<LayoutResult> {
  if (nodes.length === 0) {
    return { width: 200, height: 100, nodes: [], edgePaths: edges.map(() => []), lanes: [] };
  }

  const sizedNodes = nodes.map(n => {
    if (n.kind === "action") return n; // Action sizing depends on the resolved pin sides.
    const [w, h] = nodeDims(n);
    return { ...n, w, h };
  });

  const ctx = buildContext(sizedNodes, edges, rankdir, lanes);
  const { result: elkResult, elkEdgeIdToOrig, positioned, parallelActions } =
    await optimizePlacement(sizedNodes, edges, ctx);
  const adjusted = ctx.useLanes ? adjustLanePositions(positioned, edges, ctx) : positioned;
  const placedCtx = { ...ctx, nodeIndex: indexBy(adjusted, n => n.id) };

  const { totalW, totalH, laneGeoms } = computeCanvasAndLanes(
    adjusted, placedCtx, elkResult.width ?? 200, elkResult.height ?? 100,
  );

  const rawPaths = extractEdgePaths(elkResult, elkEdgeIdToOrig, edges.length);
  const lanePaths = ctx.useLanes ? straightenLaneEdges(edges, rawPaths, placedCtx) : rawPaths;
  const { snappedPaths: snapped } = snapDecisionMergeEdges(edges, lanePaths, placedCtx);
  const snappedPaths = attachNotes(edges, snapped, placedCtx).map((path, i) =>
    requireAt(edges, i).isNoteAttachment ? path : ensureArrowApproach(path));

  const layout = { width: totalW, height: totalH, nodes: adjusted, edgePaths: snappedPaths, lanes: laneGeoms };
  return parallelActions.size === 0 ? layout : straightenHorizontalInputs(layout, edges, parallelActions);
}
