/**
 * Top-level orchestrator.
 *
 * Each diagram type is described by a `DiagramRenderer` entry registered in
 * the `renderers` map.  Adding a new diagram type (state machine, sequence,
 * …) means writing a renderer module and adding one entry here — no
 * branches in the dispatcher need to change.
 */

import type { DiagramMeta, DiagramType, Model } from "../types.ts";
import { resolveDiagram } from "../model/resolve.ts";
import { renderActivity } from "./activity.ts";
import { renderIbd } from "./ibd.ts";
import { createSvgDocument, statusMessage, type RenderPlan } from "./title.ts";

type ResolvedDiagram = ReturnType<typeof resolveDiagram>;

interface DiagramRenderer {
  /** Build a render plan for the given model + diagram metadata. */
  plan(model: Model, diag: DiagramMeta, match: ResolvedDiagram["match"]): Promise<RenderPlan | null>;
  /** Message displayed when nothing matching is found. */
  notFoundMessage: string;
}

const ibdRenderer: DiagramRenderer = {
  notFoundMessage: "No part def found",
  async plan(_model, diag, match) {
    return match?.definition.kind === "partDef" ? renderIbd(match.definition, diag) : null;
  },
};

const activityRenderer: DiagramRenderer = {
  notFoundMessage: "No activity def found",
  async plan(model, diag, match) {
    if (match?.definition.kind !== "activityDef") return null;
    const { definition, pkg } = match;
    const actionDefs = new Map(
      [...model.packages.filter(p => p !== pkg), pkg].flatMap(p => p.actionDefs).map(a => [a.name, a]),
    );
    return renderActivity(definition, diag, actionDefs);
  },
};

const renderers: Record<DiagramType, DiagramRenderer> = {
  ibd:      ibdRenderer,
  activity: activityRenderer,
};

/**
 * Convert a parsed SysML v2 model to a standalone SVG string.
 * `baseName` is used as a fallback title when the model has none.
 */
export async function modelToSvg(model: Model, baseName: string): Promise<string> {
  const diag     = model.diagram;
  const title    = diag.title ?? baseName;
  const renderer = renderers[diag.diagType];
  const { view, match } = resolveDiagram(model.packages);
  if (!match && view?.expose !== undefined) {
    throw new Error(`Exposed definition '${view.expose}' was not found for view '${view.packageName}::${view.id}'`);
  }
  const plan     = await renderer.plan(model, diag, match);
  return createSvgDocument(
    title,
    plan?.width ?? 400,
    plan?.height ?? 100,
    plan?.draw() ?? statusMessage(renderer.notFoundMessage),
  ).serialize();
}
