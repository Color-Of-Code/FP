/**
 * Top-level orchestrator.
 *
 * The projection selects the one view, its rendering, and the exposed definition. Each diagram type
 * has one entry in the `renderers` registry; adding a type means writing a renderer module and
 * adding one entry here.
 */

import type { DiagramType, Model } from "../types.ts";
import { requireProjection, type Projection } from "../model/project.ts";
import { renderActivity } from "./activity.ts";
import { renderIbd } from "./ibd.ts";
import { createSvgDocument, type RenderPlan } from "./title.ts";

type DiagramRenderer<T extends DiagramType> =
  (model: Model, projection: Extract<Projection, { type: T }>) => Promise<RenderPlan>;

const renderers: { [T in DiagramType]: DiagramRenderer<T> } = {
  ibd: (_model, { definition, diagram }) => renderIbd(definition, diagram),
  activity: (model, { definition, diagram }) => renderActivity(definition, diagram, model.packages),
};

/** The registry pairs each type with its renderer, so the looked-up renderer accepts this projection. */
const plan = (model: Model, projection: Projection): Promise<RenderPlan> =>
  (renderers[projection.type] as (model: Model, projection: Projection) => Promise<RenderPlan>)(model, projection);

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
