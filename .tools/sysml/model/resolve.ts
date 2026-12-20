import type { DiagramType, PackageDecl, ViewUsage } from "./ast.ts";

export function diagramTypeOf(view: ViewUsage | undefined): DiagramType {
  return view?.viewType === "FpIbdView" ? "ibd" : "activity";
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
  return { view, match };
}
