import type { Model } from "../model/ast.ts";
import type { Projection } from "../model/project.ts";
import { projectDiagram } from "../model/project.ts";
import { E, pipe } from "../lib/fp.ts";
import { graphErrors } from "./validate.ts";

export const NODE_BUDGET = 20;

export function nodeCount(projection: Projection): number {
  if (projection.type === "ibd") return projection.definition.parts.length + projection.definition.notes.length;
  const { body } = projection.definition;
  return body.actions.length + body.items.length + body.decisions.length + body.merges.length + body.notes.length;
}

export function checkTitle(title: string | undefined): string[] {
  return title ? [] : ["view documentation must provide a title"];
}

export function checkNodeBudget(projection: Projection): string[] {
  const count = nodeCount(projection);
  return count > NODE_BUDGET
    ? [`${count} rendered nodes exceeds the budget of ${NODE_BUDGET}`]
    : [];
}

export function diagnosticErrors(relativeSource: string, model: Model): string[] {
  const views = model.packages.flatMap((pkg) => pkg.views);
  const title = views.length === 1 ? views[0]?.title?.trim() : undefined;
  const errors = [
    ...(views.length === 1 ? checkTitle(title) : []),
    ...pipe(
      projectDiagram(model),
      E.match(
        error => [error],
        projection => [
          ...checkNodeBudget(projection),
          ...graphErrors(projection.definition, model.packages),
        ],
      ),
    ),
  ].map((error) => `${relativeSource}: ${error}`);
  return errors;
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
