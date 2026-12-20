/**
 * SysML name resolution for the supported subset.
 *
 * Packages are the only namespaces. An unqualified name resolves to an owned member first, then to
 * members of the package's imports, then to a root package. A qualified name `P::m` resolves to a
 * member exported by root package `P`: its owned members and its public imports. Private imports
 * are visible only inside the importing package.
 */

import { countBy, E } from "../lib/fp.ts";
import { displayName, qualifiedSegments } from "./names.ts";

export type MemberKind =
  | "package" | "actionDef" | "partDef" | "portDef" | "itemDef" | "metadataDef"
  | "viewDef" | "renderingDef" | "rendering" | "view" | "dataType";

export interface Member {
  name: string;
  kind: MemberKind;
}

export interface Import {
  path: string;
  visibility: "public" | "private";
}

export interface Namespace {
  name: string;
  members: readonly Member[];
  imports: readonly Import[];
}

export interface Resolved {
  name: string;
  qualifiedName: string;
  kind: MemberKind;
}

const KIND_LABELS: Record<MemberKind, string> = {
  package: "package",
  actionDef: "action definition",
  partDef: "part definition",
  portDef: "port definition",
  itemDef: "item definition",
  metadataDef: "metadata definition",
  viewDef: "view definition",
  renderingDef: "rendering definition",
  rendering: "rendering usage",
  view: "view usage",
  dataType: "data type",
};

export const kindLabel = (kind: MemberKind): string => KIND_LABELS[kind];

const dataTypes = (...names: string[]): Member[] => names.map(name => ({ name, kind: "dataType" }));

/**
 * The standard-library declarations the local tools reference, as published in the Systems Library
 * of the pinned Pilot release. Other library members are not modelled locally.
 */
export const STANDARD_LIBRARY: readonly Namespace[] = [
  {
    name: "ScalarValues",
    imports: [],
    members: dataTypes(
      "ScalarValue", "Boolean", "String", "NumericalValue", "Number",
      "Complex", "Real", "Rational", "Integer", "Natural", "Positive",
    ),
  },
  {
    name: "Views",
    imports: [],
    members: [
      { name: "View", kind: "viewDef" },
      ...["Rendering", "TextualRendering", "GraphicalRendering", "TabularRendering"]
        .map(name => ({ name, kind: "renderingDef" as const })),
      ...["asTextualNotation", "asTreeDiagram", "asInterconnectionDiagram", "asElementTable"]
        .map(name => ({ name, kind: "rendering" as const })),
    ],
  },
  {
    name: "StandardViewDefinitions",
    imports: [],
    members: [
      "GeneralView", "InterconnectionView", "ActionFlowView", "StateTransitionView",
      "SequenceView", "GeometryView", "GridView", "BrowserView",
    ].map(name => ({ name, kind: "viewDef" as const })),
  },
];

const duplicateNames = (names: readonly string[]): string[] =>
  Object.entries(countBy(names)).flatMap(([name, count]) => count > 1 ? [name] : []);

interface ResolvedNamespace extends Namespace {
  members: readonly Resolved[];
  root: Resolved;
}

export interface Resolver {
  /** Resolve `reference` as seen from package `scope`, requiring one of `kinds`. */
  resolve(scope: string, reference: string, kinds: readonly MemberKind[], role: string): E.Either<string, Resolved>;
  /** Report imports whose package or member does not exist. */
  importErrors(): string[];
}

export function createResolver(namespaces: readonly Namespace[]): Resolver {
  const errors = [
    ...duplicateNames(namespaces.map(namespace => namespace.name))
      .map(name => `Duplicate package '${name}'.`),
    ...namespaces.flatMap(namespace => duplicateNames(namespace.members.map(member => member.name))
      .map(name => `Duplicate member '${displayName(name)}' in package '${namespace.name}'.`)),
  ];
  if (errors.length > 0) throw new Error([...new Set(errors)].join(" "));

  // Reuse one resolved object per declaration so a Set collapses only repeated import paths.
  const roots = new Map<string, ResolvedNamespace>(namespaces.map(namespace => [namespace.name, {
    ...namespace,
    members: namespace.members.map(member => ({
      ...member,
      qualifiedName: `${namespace.name}::${member.name}`,
    })),
    root: { name: namespace.name, qualifiedName: namespace.name, kind: "package" },
  }]));

  const exported = (namespace: ResolvedNamespace, visited: ReadonlySet<string>): Resolved[] => visited.has(namespace.name)
    ? []
    : [
        ...namespace.members,
        ...namespace.imports
          .filter(({ visibility }) => visibility === "public")
          .flatMap(({ path }) => imported(path, new Set([...visited, namespace.name]))),
      ];

  const qualified = (segments: readonly string[], visited: ReadonlySet<string>): Resolved[] => {
    const [packageName, memberName, ...nested] = segments;
    const namespace = packageName === undefined ? undefined : roots.get(packageName);
    if (!namespace || nested.length > 0) return [];
    return memberName === undefined
      ? [namespace.root]
      : [...new Set(exported(namespace, visited).filter(member => member.name === memberName))];
  };

  const imported = (path: string, visited: ReadonlySet<string>): Resolved[] => {
    const segments = qualifiedSegments(path);
    if (segments.at(-1) !== "*") return qualified(segments, visited);
    const namespace = segments.length === 2 && segments[0] !== undefined ? roots.get(segments[0]) : undefined;
    return namespace ? exported(namespace, visited) : [];
  };

  const candidates = (scope: ResolvedNamespace | undefined, reference: string): Resolved[] => {
    const segments = qualifiedSegments(reference);
    const [name] = segments;
    if (segments.length !== 1 || name === undefined) return qualified(segments, new Set());
    const owned = scope?.members.filter(member => member.name === name) ?? [];
    if (owned.length > 0) return owned;
    const fromImports = [...new Set((scope?.imports ?? [])
      .flatMap(({ path }) => imported(path, new Set([scope?.name ?? ""])))
      .filter(member => member.name === name))];
    if (fromImports.length > 0) return fromImports;
    const root = roots.get(name)?.root;
    return root ? [root] : [];
  };

  return {
    resolve(scope, reference, kinds, role) {
      const matches = candidates(roots.get(scope), reference);
      const shown = displayName(reference);
      const [match, ...others] = matches;
      if (!match) return E.left(`Unresolved ${role} '${shown}' in package '${scope}'.`);
      if (others.length > 0) {
        const names = matches.map(candidate => candidate.qualifiedName).toSorted().join(", ");
        return E.left(`Ambiguous ${role} '${shown}' in package '${scope}'; candidates: ${names}.`);
      }
      if (!kinds.includes(match.kind)) {
        const expected = kinds.map(kindLabel).join(" or ");
        return E.left(
          `${role[0]?.toUpperCase() ?? ""}${role.slice(1)} '${shown}' in package '${scope}' resolves to ${kindLabel(match.kind)} '${match.qualifiedName}'; expected ${expected}.`,
        );
      }
      return E.right(match);
    },
    importErrors() {
      return namespaces.flatMap(namespace => namespace.imports.flatMap(({ path }) => {
        const segments = qualifiedSegments(path);
        const wildcard = segments.at(-1) === "*";
        const found = wildcard
          ? segments.length === 2 && segments[0] !== undefined && roots.has(segments[0])
          : qualified(segments, new Set()).length > 0;
        return found ? [] : [`Unresolved import '${displayName(path)}' in package '${namespace.name}'.`];
      }));
    },
  };
}
