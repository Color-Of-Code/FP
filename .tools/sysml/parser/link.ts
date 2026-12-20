/**
 * Link the references the renderer depends on before any projection.
 *
 * Linked: imports, view types and specializations, render references, rendering and metadata
 * attribute types, metadata names, exposures, and declared usage and feature types.
 */

import { AstUtils, type AstNode } from "langium";
import * as G from "../generated/ast.ts";
import {
  createResolver, STANDARD_LIBRARY, type Member, type MemberKind, type Namespace, type Resolved, type Resolver,
} from "../model/namespace.ts";

/** Resolved targets keyed by the referencing syntax node. */
export type Links = ReadonlyMap<AstNode, Resolved>;

export interface LinkedModel {
  resolver: Resolver;
  links: Links;
}

const ALL_KINDS: readonly MemberKind[] = [
  "package", "actionDef", "partDef", "portDef", "itemDef", "metadataDef",
  "viewDef", "renderingDef", "rendering", "view", "dataType",
];

const ITEM_TYPES = ["itemDef", "partDef"] as const;
const FEATURE_TYPES = ["dataType", ...ITEM_TYPES] as const;

function memberOf(member: G.PackageMember): Member[] {
  if (G.isActionDef(member)) return [{ name: member.name, kind: "actionDef" }];
  if (G.isPartDef(member)) return [{ name: member.name, kind: "partDef" }];
  if (G.isPortDef(member)) return [{ name: member.name, kind: "portDef" }];
  if (G.isItemDef(member)) return [{ name: member.name, kind: "itemDef" }];
  if (G.isMetadataDef(member)) return [{ name: member.name, kind: "metadataDef" }];
  if (G.isViewDefinition(member)) return [{ name: member.name, kind: "viewDef" }];
  if (G.isRenderingDefinition(member)) return [{ name: member.name, kind: "renderingDef" }];
  if (G.isRenderingUsage(member)) return [{ name: member.name, kind: "rendering" }];
  if (G.isViewUsage(member)) return [{ name: member.id, kind: "view" }];
  return [];
}

function namespaceOf(pkg: G.Package): Namespace {
  return {
    name: pkg.name,
    members: pkg.members.flatMap(memberOf),
    imports: pkg.members.filter(G.isImportDeclaration)
      .map(declaration => ({ path: declaration.path, visibility: declaration.visibility ?? "public" })),
  };
}

interface Reference {
  node: AstNode;
  reference: string;
  kinds: readonly MemberKind[];
  role: string;
}

function referencesOf(node: AstNode): Reference[] {
  const one = (reference: string | undefined, kinds: readonly MemberKind[], role: string): Reference[] =>
    reference === undefined ? [] : [{ node, reference, kinds, role }];
  if (G.isViewDefinition(node)) return one(node.superType, ["viewDef"], "view specialization");
  if (G.isRenderingDefinition(node)) return one(node.superType, ["renderingDef"], "rendering specialization");
  if (G.isRenderingUsage(node)) return one(node.type, ["renderingDef"], "rendering type");
  if (G.isMetadataAttribute(node)) return one(node.type, ["dataType"], "attribute type");
  if (G.isViewUsage(node)) return one(node.viewType, ["viewDef"], "view type");
  if (G.isExpose(node)) return one(node.target, ALL_KINDS, "exposed element");
  if (G.isRenderUsage(node)) return one(node.rendering, ["rendering"], "render reference");
  if (G.isMetadataUsage(node)) return one(node.name, ["metadataDef"], "metadata");
  if (G.isActionUsage(node)) return one(node.type, ["actionDef"], "action type");
  if (G.isPinDeclaration(node)) {
    const role = G.isActionDef(node.$container) ? "parameter type" : "directed feature type";
    return one(node.type, FEATURE_TYPES, role);
  }
  if (G.isAttributeUsage(node)) return one(node.type, ["dataType"], "attribute type");
  if (G.isItemUsage(node)) return one(node.type, ITEM_TYPES, "item type");
  if (G.isPartUsage(node)) return one(node.type, ["partDef"], "part type");
  return [];
}

function structuralErrors(packages: readonly G.Package[]): string[] {
  const names = packages.map(pkg => pkg.name);
  const duplicatePackages = [...new Set(names.filter((name, index) => names.indexOf(name) !== index))]
    .map(name => `Duplicate package '${name}'.`);
  const multipleRenders = packages.flatMap(pkg => pkg.members.filter(G.isViewUsage)
    .filter(view => view.members.filter(G.isRenderUsage).length > 1)
    .map(view => `View '${pkg.name}::${view.id}' has more than one render reference.`));
  return [...duplicatePackages, ...multipleRenders];
}

/**
 * Resolve every supported reference in `packages` and the bundled library. A source package with
 * the library's name replaces the bundled copy. Throws with all diagnostics when any link fails.
 */
export function linkModel(packages: readonly G.Package[], library: G.Package): LinkedModel {
  const declared = new Set(packages.map(pkg => pkg.name));
  const sources = declared.has(library.name) ? packages : [...packages, library];
  const resolver = createResolver([
    ...sources.map(namespaceOf),
    ...STANDARD_LIBRARY.filter(namespace => !declared.has(namespace.name)),
  ]);
  const results = sources.flatMap(pkg => AstUtils.streamAllContents(pkg).toArray()
    .flatMap(referencesOf)
    .map(({ node, reference, kinds, role }) => ({ node, result: resolver.resolve(pkg.name, reference, kinds, role) })));
  const errors = [
    ...structuralErrors(sources),
    ...resolver.importErrors(),
    ...results.flatMap(({ result }) => result._tag === "Left" ? [result.left] : []),
  ];
  if (errors.length > 0) throw new Error([...new Set(errors)].join(" "));
  return {
    resolver,
    links: new Map(results.flatMap(({ node, result }) => result._tag === "Right" ? [[node, result.right]] : [])),
  };
}
