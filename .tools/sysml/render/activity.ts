/**
 * Activity diagram renderer.
 *
 * Delegates graph construction and layout, then returns a plan for drawing
 * the positioned diagram.
 */

import {
  type ActivityDef,
  type DiagramMeta,
  type PackageDecl,
  FRAME_PAD,
  FRAME_TAB_H,
} from "../types.ts";
import { buildActivityGraph } from "../build/activity.ts";
import { shiftCoordinates } from "../layout/coordinates.ts";
import { layoutGraph } from "../layout/index.ts";
import { diagramFrame } from "./frame.ts";
import { diagramElements } from "./diagram.ts";
import { displayName } from "../model/names.ts";
import type { RenderPlan } from "./title.ts";

/** Build the render plan for one activity diagram. */
export async function renderActivity(
  actDef: ActivityDef,
  diagram: DiagramMeta,
  packages: readonly PackageDecl[],
  localPackageName: string,
): Promise<RenderPlan> {
  const { nodes, edges, lanes } = buildActivityGraph(
    actDef,
    diagram,
    packages,
    localPackageName,
  );
  const { width: innerW, height: innerH, nodes: positioned, routedEdges, lanes: laneGeoms } =
    await layoutGraph(nodes, edges, diagram.direction ?? "LR", lanes);

  const dx = FRAME_PAD;
  const dy = FRAME_PAD + FRAME_TAB_H;
  const { shiftedNodes, shiftedEdges, shiftedLanes } =
    shiftCoordinates(positioned, routedEdges, laneGeoms, dx, dy);

  const width = innerW + 2 * FRAME_PAD;
  const height = innerH + 2 * FRAME_PAD + FRAME_TAB_H;

  return {
    width,
    height,
    draw: () => [
      diagramFrame("activity", diagram.name ?? displayName(actDef.name), width, height),
      diagramElements(shiftedNodes, shiftedEdges, shiftedLanes),
    ],
  };
}
