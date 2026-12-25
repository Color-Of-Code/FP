/**
 * Top-level orchestrator.
 *
 * The projection selects the one view, its rendering, and the exposed definition. Each diagram type
 * has a direct switch branch.
 */

import type { Model } from "../types.ts";
import { requireProjection, type Projection } from "../model/project.ts";
import { renderActivity } from "./activity.ts";
import { renderIbd } from "./ibd.ts";
import { createSvgDocument, type RenderPlan } from "./title.ts";

const plan = (model: Model, projection: Projection): Promise<RenderPlan> => {
  switch (projection.type) {
    case "ibd":
      return renderIbd(projection.definition, projection.diagram);
    case "activity":
      return renderActivity(projection.definition, projection.diagram, model.packages);
  }
};

/**
 * Convert a parsed SysML v2 model to a standalone SVG string.
 * `baseName` is used as a fallback title when the view has none.
 */
export async function modelToSvg(model: Model, baseName: string): Promise<string> {
  const projection = requireProjection(model);
  const rendered = await plan(model, projection);
  return createSvgDocument(projection.diagram.title ?? baseName, rendered.width, rendered.height, rendered.draw())
    .serialize();
}
