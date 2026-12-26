/**
 * Project a linked model into the single diagram the renderer draws.
 *
 * These are renderer limits, not SysML validity rules: a model may declare any number of views
 * and exposures, but a source renders only when it has exactly one supported view that exposes
 * exactly one renderable definition.
 */

import type {
  ActionBody, ActionDef, ActionUsage, DiagramMeta, DiagramType, Model, PackageDecl, Parameter, PartDef, ViewUsage,
} from "./ast.ts";
import { E } from "../lib/fp.ts";
import { qualifiedSegments } from "./names.ts";

const VIEW_TYPES: Readonly<Record<string, { type: DiagramType; rendering: string } | undefined>> = {
  "FpDiagram::FpActivityView": { type: "activity", rendering: "FpDiagram::fpActivityDiagram" },
  "FpDiagram::FpIbdView": { type: "ibd", rendering: "FpDiagram::fpIbdDiagram" },
};

interface ProjectionBase {
  view: ViewUsage;
  diagram: DiagramMeta;
}

export type Projection =
  | ProjectionBase & { type: "activity"; definition: ActionDef & { body: ActionBody } }
  | ProjectionBase & { type: "ibd"; definition: PartDef };

function findDefinition<D extends { name: string }>(
  packages: readonly PackageDecl[],
  qualifiedName: string,
  select: (pkg: PackageDecl) => readonly D[],
): D | undefined {
  const [packageName, name, ...nested] = qualifiedSegments(qualifiedName);
  const pkg = nested.length === 0 ? packages.find(candidate => candidate.name === packageName) : undefined;
  return pkg && select(pkg).find(definition => definition.name === name);
}

/** Look up a linked action definition by its qualified name. */
export const findActionDef = (packages: readonly PackageDecl[], qualifiedName: string): ActionDef | undefined =>
  findDefinition(packages, qualifiedName, pkg => pkg.actionDefs);

export function actionParameters(packages: readonly PackageDecl[], action: ActionUsage): readonly Parameter[] {
  return action.definition === undefined ? [] : findActionDef(packages, action.definition)?.parameters ?? [];
}

const listed = (names: readonly string[]): string =>
  names.length === 0 ? "none" : `${names.length}: ${names.join(", ")}`;

function diagramMeta(view: ViewUsage, type: DiagramType, maps: Pick<DiagramMeta, "shows" | "tooltips">): DiagramMeta {
  return {
    diagType: type,
    title: view.title,
    name: view.name,
    direction: view.direction,
    ...(view.alignLaneColumns ? { alignLaneColumns: true } : {}),
    shows: maps.shows,
    tooltips: maps.tooltips,
  };
}

/** Select the one view, its rendering, and its exposed definition, or explain why it cannot be drawn. */
export function projectDiagram(model: Model): E.Either<string, Projection> {
  const views = model.packages.flatMap(pkg => pkg.views);
  const [view, ...otherViews] = views;
  if (!view || otherViews.length > 0) {
    return E.left(`Rendering requires exactly one view; found ${listed(views.map(v => `${v.packageName}::${v.id}`))}.`);
  }
  const name = `${view.packageName}::${view.id}`;
  const supported = VIEW_TYPES[view.viewType];
  if (!supported) {
    return E.left(
      `Unsupported view type '${view.viewType}' for view '${name}'. Supported types: ${Object.keys(VIEW_TYPES).join(", ")}.`,
    );
  }
  if (view.rendering !== supported.rendering) {
    return E.left(
      `View '${name}' of type '${view.viewType}' requires rendering '${supported.rendering}', received '${view.rendering ?? "<missing>"}'.`,
    );
  }
  const [exposed, ...otherExposures] = view.exposes;
  if (exposed === undefined || otherExposures.length > 0) {
    return E.left(`View '${name}' must expose exactly one definition to render; found ${listed(view.exposes)}.`);
  }
  const cannotRender = (expected: string) =>
    E.left(`View '${name}' of type '${view.viewType}' cannot render '${exposed}'; expected ${expected}.`);
  if (supported.type === "ibd") {
    const definition = findDefinition(model.packages, exposed, pkg => pkg.partDefs);
    return definition
      ? E.right({ type: "ibd", view, definition, diagram: diagramMeta(view, "ibd", definition) })
      : cannotRender("a part definition");
  }
  const definition = findActionDef(model.packages, exposed);
  const body = definition?.body;
  return definition && body
    ? E.right({ type: "activity", view, definition: { ...definition, body }, diagram: diagramMeta(view, "activity", body) })
    : cannotRender("an action definition with a body");
}

/** Like `projectDiagram`, but throws the explanation. */
export function requireProjection(model: Model): Projection {
  const projection = projectDiagram(model);
  if (projection._tag === "Left") throw new Error(projection.left);
  return projection.right;
}
