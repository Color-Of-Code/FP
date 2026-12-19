/**
 * Activity diagram renderer.
 *
 * Delegates graph construction and layout, then returns a plan for drawing
 * the positioned diagram.
 */

import { type ActionDef, type ActivityDef, type DiagramMeta, FRAME_PAD, FRAME_TAB_H } from "../types.ts";
import { buildActivityGraph } from "../build/activity.ts";
import { shiftCoordinates } from "../layout/coordinates.ts";
import { layoutGraph } from "../layout/index.ts";
import { appendDiagramFrame } from "./frame.ts";
import { appendDiagramElements } from "./diagram.ts";
import type { RenderPlan } from "./title.ts";

/** Build the render plan for one activity diagram. */
export async function renderActivity(
  actDef: ActivityDef,
  diagram: DiagramMeta,
  actionDefs: Map<string, ActionDef>,
): Promise<RenderPlan> {
  const { nodes, edges, lanes } = buildActivityGraph(actDef, diagram, actionDefs);
  const { width: innerW, height: innerH, nodes: positioned, edgePaths, lanes: laneGeoms } =
    await layoutGraph(nodes, edges, diagram.direction ?? "LR", lanes);

  const dx = FRAME_PAD;
  const dy = FRAME_PAD + FRAME_TAB_H;
  const { shiftedNodes, shiftedPaths, shiftedLanes } =
    shiftCoordinates(positioned, edgePaths, laneGeoms, dx, dy);

  const width = innerW + 2 * FRAME_PAD;
  const height = innerH + 2 * FRAME_PAD + FRAME_TAB_H;

  return {
    width,
    height,
    draw(parent) {
      appendDiagramFrame(parent, "activity", diagram.name ?? actDef.name, width, height);
      appendDiagramElements(parent, shiftedNodes, edges, shiftedPaths, shiftedLanes);
    },
  };
}
