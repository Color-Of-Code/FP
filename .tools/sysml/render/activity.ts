/**
 * Activity diagram renderer.
 *
 * Delegates graph construction and layout, then returns a plan for drawing
 * the positioned diagram.
 */

import {
  type ActionBody,
  type ActionDef,
  type DiagramMeta,
  type PackageDecl,
  FRAME_PAD,
  FRAME_TAB_H,
} from "../types.ts";
import { buildActivityGraph } from "../build/activity.ts";
import { translateLayout } from "../layout/coordinates.ts";
import { layoutGraph } from "../layout/index.ts";
import { diagramFrame } from "./frame.ts";
import { diagramElements } from "./diagram.ts";
import { displayName } from "../model/names.ts";
import type { RenderPlan } from "./title.ts";

/** Build the render plan for the body of one action definition. */
export async function renderActivity(
  actDef: ActionDef & { body: ActionBody },
  diagram: DiagramMeta,
  packages: readonly PackageDecl[],
): Promise<RenderPlan> {
  const { nodes, edges, lanes } = buildActivityGraph(actDef, diagram, packages);
  const layout = translateLayout(
    await layoutGraph(nodes, edges, diagram.direction ?? "LR", lanes),
    [FRAME_PAD, FRAME_PAD + FRAME_TAB_H],
  );
  const width = layout.width + 2 * FRAME_PAD;
  const height = layout.height + 2 * FRAME_PAD + FRAME_TAB_H;

  return {
    width,
    height,
    draw: () => [
      diagramFrame("activity", diagram.name ?? displayName(actDef.name), width, height),
      diagramElements(layout.nodes, layout.routedEdges, layout.lanes),
    ],
  };
}
