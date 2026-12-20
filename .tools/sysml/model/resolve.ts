import type { ActionDef, DiagramType, PackageDecl, ViewUsage } from "./ast.ts";

interface ActionDefMatch {
  packageName: string;
  definition: ActionDef;
}

export type ActionDefResolution =
  | { kind: "untyped" }
  | { kind: "missing" }
  | { kind: "resolved"; match: ActionDefMatch }
  | { kind: "ambiguous"; matches: readonly ActionDefMatch[] };

const VIEW_CONFIGURATIONS: Record<string, { type: DiagramType; rendering: string }> = {
  FpActivityView: { type: "activity", rendering: "fpActivityDiagram" },
  FpIbdView: { type: "ibd", rendering: "fpIbdDiagram" },
};

export function diagramTypeOf(view: ViewUsage | undefined): DiagramType {
  if (!view) return "activity";

  const configuration = VIEW_CONFIGURATIONS[view.viewType];
  if (!configuration) {
    throw new Error(
      `Unsupported view type '${view.viewType}' for view '${view.packageName}::${view.id}'. Supported types: ${Object.keys(VIEW_CONFIGURATIONS).join(", ")}`,
    );
  }
  if (view.rendering !== configuration.rendering) {
    throw new Error(
      `View '${view.packageName}::${view.id}' of type '${view.viewType}' requires rendering '${configuration.rendering}', received '${view.rendering ?? "<missing>"}'.`,
    );
  }
  return configuration.type;
}

export function resolveActionDef(
  packages: readonly PackageDecl[],
  localPackageName: string,
  target: string | undefined,
): ActionDefResolution {
  if (target === undefined) return { kind: "untyped" };

  const qualified = target.includes("::");
  const candidates = packages.flatMap(pkg => pkg.actionDefs
    .filter(definition =>
      qualified
        ? target === `${pkg.name}::${definition.name}`
        : target === definition.name,
    )
    .map(definition => ({ packageName: pkg.name, definition })),
  );
  const local = qualified
    ? []
    : candidates.filter(candidate => candidate.packageName === localPackageName);
  const selected = qualified
    ? candidates
    : local.length > 0
      ? local
      : candidates.filter(candidate => candidate.packageName !== localPackageName);
  const matches = selected.toSorted((a, b) =>
    `${a.packageName}::${a.definition.name}`.localeCompare(`${b.packageName}::${b.definition.name}`),
  );

  if (matches.length === 0) return { kind: "missing" };
  if (matches.length > 1) return { kind: "ambiguous", matches };
  const match = matches[0];
  if (!match) return { kind: "missing" };
  return { kind: "resolved", match };
}

/** Resolve the first view's target; only an absent target permits default selection. */
export function resolveDiagram(packages: readonly PackageDecl[]) {
  const view = packages.flatMap(pkg => pkg.views)[0];
  const target = view?.expose;
  const type = diagramTypeOf(view);
  const match = packages.flatMap(pkg => {
    const definitions = type === "ibd" ? pkg.partDefs : pkg.activityDefs;
    return definitions.map(definition => ({ pkg, definition }));
  }).find(({ pkg, definition }) =>
    target === undefined ||
    (target.includes("::")
      ? target === `${pkg.name}::${definition.name}`
      : pkg.name === view?.packageName && target === definition.name),
  );
  return { view, match, type };
}
