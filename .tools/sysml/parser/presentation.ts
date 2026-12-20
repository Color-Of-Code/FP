import { AstUtils } from "langium";
import * as G from "../generated/ast.ts";
import type { DiagramType } from "../model/ast.ts";
import { diagramTypeOf } from "../model/resolve.ts";
import { isQualified } from "../model/names.ts";

function visibleMembers(
  packages: readonly G.Package[],
  scope: G.Package,
  reference: string,
): G.PackageMember[] {
  const imports = scope.members.filter(G.isImportDeclaration).map(member => member.path);
  const qualifiedReference = isQualified(reference);
  return packages.flatMap(pkg => pkg.members.filter(member => {
    if (!("name" in member)) return false;
    const qualified = `${pkg.name}::${member.name}`;
    return qualifiedReference
      ? reference === qualified
      : member.name === reference &&
        (pkg === scope || imports.includes(qualified) || imports.includes(`${pkg.name}::*`));
  }));
}

function validateAttributeTypes(pkg: G.Package): void {
  const imports = pkg.members.filter(G.isImportDeclaration).map(member => member.path);
  pkg.members.filter(G.isMetadataDef).forEach(definition => {
    definition.attributes.forEach(({ name, type }) => {
      if (type === "ScalarValues::String" || (type === "String" &&
          (imports.includes("ScalarValues::String") || imports.includes("ScalarValues::*")))) {
        return;
      }
      throw new Error(
        `Unresolved or unsupported metadata attribute type '${type}' for '${pkg.name}::${definition.name}.${name}'; expected ScalarValues::String.`,
      );
    });
  });
}

export function validatePresentation(packages: readonly G.Package[], bundledLibrary: G.Package): void {
  const library = packages.find(pkg => pkg.name === bundledLibrary.name) ?? bundledLibrary;
  const scope = library === bundledLibrary ? [...packages, library] : packages;
  validateAttributeTypes(library);
  packages.forEach(pkg => {
    if (pkg !== library) validateAttributeTypes(pkg);
    AstUtils.streamAllContents(pkg).forEach(node => {
      if (G.isViewUsage(node)) {
        validateRendering(scope, library, pkg, node);
      }
      if (G.isMetadataUsage(node)) {
        validateMetadata(scope, library, pkg, node);
      }
    });
  });
}

function validateRendering(
  packages: readonly G.Package[],
  library: G.Package,
  scope: G.Package,
  view: G.ViewUsage,
): void {
  const declaration = { id: view.id, packageName: scope.name, viewType: view.viewType };
  const type = diagramTypeOf(declaration);
  const renderings = view.members.filter(G.isRenderUsage);
  if (renderings.length > 1) {
    throw new Error(`View '${scope.name}::${view.id}' must have exactly one render reference.`);
  }
  const rendering = renderings[0]?.rendering;
  const expected: Record<DiagramType, string> = {
    activity: "fpActivityDiagram",
    ibd: "fpIbdDiagram",
  };
  const matches = rendering === undefined ? [] : visibleMembers(packages, scope, rendering);
  const match = matches.length === 1 ? matches[0] : undefined;
  if (G.isRenderingDefinition(match)) {
    throw new Error(`Render reference '${rendering}' targets a rendering definition; expected a rendering usage.`);
  }
  const target = library.members.filter(G.isRenderingUsage).find(member => member.name === expected[type]);
  if (match && match === target) {
    if (target.type === "Views::GraphicalRendering" || (target.type === "GraphicalRendering" &&
        library.members.some(member => G.isImportDeclaration(member) &&
          (member.path === "Views::*" || member.path === "Views::GraphicalRendering")))) return;
    throw new Error(`Rendering usage '${library.name}::${target.name}' must be typed by Views::GraphicalRendering.`);
  }
  throw new Error(
    `View '${scope.name}::${view.id}' of type '${view.viewType}' requires rendering '${expected[type]}', received '${rendering ?? "<missing>"}'.`,
  );
}

function validateMetadata(
  packages: readonly G.Package[],
  library: G.Package,
  scope: G.Package,
  usage: G.MetadataUsage,
): void {
  const owner = usage.$container;
  const name = usage.name.replace(/^FpDiagram::/, "");
  const isEdge = G.isFlowUsage(owner) || G.isConnectionUsage(owner) || G.isSuccessionUsage(owner);
  const expected = G.isViewUsage(owner) ? "FpViewPresentation"
    : isEdge ? "FpEdgePresentation" : "FpNodePresentation";
  const matches = visibleMembers(packages, scope, usage.name);
  const target = library.members.filter(G.isMetadataDef).find(member => member.name === expected);
  if (name !== expected || matches.length !== 1 || !target || matches[0] !== target) {
    throw new Error(`Invalid presentation metadata '${usage.name}'; expected a reference to 'FpDiagram::${expected}'.`);
  }
  if (G.isActionDef(owner) || G.isPartDef(owner)) {
    if (usage.target === undefined) {
      throw new Error(`Presentation metadata in '${owner.name}' requires an 'about' comment target.`);
    }
    const targets = owner.members.filter(member => "id" in member && member.id === usage.target);
    if (targets.length !== 1 || !G.isCommentUsage(targets[0])) {
      throw new Error(`Presentation metadata target '${usage.target}' must resolve to exactly one comment in '${owner.name}'.`);
    }
  } else if (usage.target !== undefined) {
    throw new Error("An 'about' presentation target is only supported for comments in an action or part definition.");
  }
  usage.fields.forEach(({ key }) => {
    if (!target.attributes.some(attribute => attribute.name === key)) {
      throw new Error(`Unknown presentation field '${expected}.${key}'.`);
    }
  });
}
