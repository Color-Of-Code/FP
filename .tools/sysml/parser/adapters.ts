/**
 * AST adapters — transform Langium-generated AST nodes into the
 * renderer-facing types defined in `../model/ast.ts`.
 */

import { CstUtils, GrammarUtils, type AstNode, type CstNode } from "langium";
import * as G from "../generated/ast.ts";
import { fromPairs, groupBy, isNil, sortBy } from "../lib/fp.ts";
import type {
  ActionBody, ActionDef, ActionUsage, AttributeUsage, ConnectionUsage,
  DecisionNode, DirectedFeature, FlowUsage, ItemUsage, LaneBlock, MergeNode, NodePresentation, NoteUsage,
  PackageDecl, Parameter, PartDef, PartUsage, PortDef, PortUsage, PresentationMaps, PresentedNode, Role,
  SuccessionUsage, ViewUsage,
} from "../types.ts";
import type { Links } from "./link.ts";

/** The linked qualified name, or the written reference when adapting unlinked syntax in tests. */
const linked = (links: Links, node: AstNode, written: string): string =>
  links.get(node)?.qualifiedName ?? written;

function presentationName(links: Links, metadata: G.MetadataUsage): string {
  const definition = links.get(metadata);
  if (!definition) {
    throw new Error(`Missing linked definition for presentation metadata '${metadata.name}'.`);
  }
  return definition.name;
}

const ROLE_NAMES: readonly Role[] = [
  "hof", "type", "value", "function", "initial", "final", "decision", "merge", "note",
];

function finiteOrder(key: string, value: string | undefined): number | undefined {
  if (value === undefined) return undefined;
  const order = Number(value);
  if (value.trim() === "" || !Number.isFinite(order)) {
    throw new Error(
      `Invalid FpNodePresentation.${key} value ${JSON.stringify(value)}: expected a finite number.`,
    );
  }
  return order;
}

function nodePresentation(links: Links, metadata: readonly G.MetadataUsage[] = []): NodePresentation {
  const fields = metadata
    .filter(item => presentationName(links, item) === "FpNodePresentation")
    .flatMap(item => item.fields);
  const readField = (key: string) => fields.find(field => field.key === key)?.value;
  const readOrder = (key: string) => finiteOrder(key, readField(key));
  const role = readField("role");
  return {
    label: readField("label"),
    typeLabel: readField("typeLabel"),
    role: ROLE_NAMES.find(candidate => candidate === role),
    tooltip: readField("tooltip"),
    laneId: readField("laneId"),
    laneLabel: readField("laneLabel"),
    laneOrder: readOrder("laneOrder"),
    laneMemberOrder: readOrder("laneMemberOrder"),
  };
}

function featureType(links: Links, node: AstNode & { type?: string }) {
  const typeDefinition = links.get(node);
  return { type: node.type, ...(typeDefinition && { typeDefinition }) };
}

const adaptFeature = (links: Links) => (g: G.PinDeclaration): DirectedFeature => ({
  id: g.id, ...featureType(links, g), direction: g.direction, value: g.value,
});

const adaptParameter = (links: Links) => (g: G.PinDeclaration): Parameter => ({
  kind: "parameter",
  ...adaptFeature(links)(g),
  ...nodePresentation(links, g.metadata),
});

function adaptPortDef(g: G.PortDef): PortDef {
  return { kind: "portDef", name: g.name };
}

/** A port's direction and payload type come from the one directed feature it owns. */
const adaptPort = (links: Links) => (port: G.InlinePort): PortUsage => {
  const [feature, ...extra] = port.features;
  if (!feature || extra.length > 0 || feature.direction === "inout") {
    throw new Error(`Port '${port.id}' must own exactly one 'in' or 'out' feature.`);
  }
  return {
    kind: "port", id: port.id, ...featureType(links, feature), direction: feature.direction,
    ...nodePresentation(links, port.metadata),
  };
};

const adaptPartUsage = (links: Links) => (g: G.PartUsage): PartUsage => {
  const id = g.id;
  return {
    kind: "part",
    id,
    ...featureType(links, g),
    ports: g.ports.map(adaptPort(links)),
    ...nodePresentation(links, g.metadata),
  };
};

function edgeLabel(links: Links, metadata: readonly G.MetadataUsage[]): string | undefined {
  return metadata.filter(item => presentationName(links, item) === "FpEdgePresentation")
    .flatMap(item => item.fields).find(field => field.key === "label")?.value;
}

const adaptConnection = (links: Links) => (g: G.ConnectionUsage): ConnectionUsage => ({
  kind: "connection",
  id: g.id,
  from: g.from,
  to: g.to,
  label: edgeLabel(links, g.metadata),
});

function skipWhitespace(node: CstNode | undefined): CstNode | undefined {
  return node?.hidden && node.text.trim() === "" ? skipWhitespace(CstUtils.getNextNode(node)) : node;
}

function noteAdapter(links: Links, members: readonly (G.ActionBodyMember | G.PartDefMember)[]) {
  const annotations = members.filter(G.isMetadataUsage);
  return (note: G.CommentUsage): NoteUsage => {
    const last = GrammarUtils.findNodeForProperty(note.$cstNode, note.target === undefined ? "id" : "target");
    // Block comments are hidden tokens elsewhere in SysML.
    const body = skipWhitespace(last && CstUtils.getNextNode(last));
    if (!body?.hidden || !body.text.startsWith("/*")) {
      throw new Error(`Comment '${note.id}' requires a block comment body.`);
    }
    return {
      kind: "note",
      id: note.id,
      target: note.target ?? "",
      text: body.text.slice(2, -2).trim(),
      ...nodePresentation(links, annotations.filter(annotation => annotation.target === note.id)),
    };
  };
}

const adaptActionUsage = (links: Links) => (g: G.ActionUsage): ActionUsage => ({
  kind: "action",
  id: g.id,
  type: g.type,
  ...(g.type === undefined ? {} : { definition: linked(links, g, g.type) }),
  ...nodePresentation(links, g.metadata),
});

const adaptItem = (links: Links) => (g: G.ItemUsage | G.AttributeUsage): ItemUsage | AttributeUsage => {
  const common = {
    id: g.id,
    ...featureType(links, g),
    ...(g.features.length > 0 ? { features: g.features.map(adaptFeature(links)) } : {}),
    ...nodePresentation(links, g.metadata),
  };
  return G.isAttributeUsage(g)
    ? { kind: "attribute", ...common, value: g.value }
    : { kind: "item", ...common };
};

const adaptDecisionNode = (links: Links) => (g: G.DecisionNode): DecisionNode => ({
  kind: "decision",
  id: g.id,
  ...(g.features.length > 0 ? { features: g.features.map(adaptFeature(links)) } : {}),
  ...nodePresentation(links, g.metadata),
});

const adaptMergeNode = (links: Links) => (g: G.MergeNode): MergeNode => ({
  kind: "merge",
  id: g.id,
  ...(g.features.length > 0 ? { features: g.features.map(adaptFeature(links)) } : {}),
  ...nodePresentation(links, g.metadata),
});

const adaptFlowUsage = (links: Links) => (g: G.FlowUsage): FlowUsage => ({
  kind: "flow",
  id: g.id,
  from: g.from,
  to: g.to,
  label: edgeLabel(links, g.metadata),
});

const adaptSuccession = (links: Links) => (g: G.SuccessionUsage): SuccessionUsage => ({
  kind: "succession", from: g.from, to: g.to,
  guard: g.guard && { condition: g.guard.condition, negated: g.guard.negated },
  label: edgeLabel(links, g.metadata),
});

function pairsFor<N extends { id: string }, V>(
  nodes: readonly N[],
  valueOf: (node: N) => V | undefined,
): [string, V][] {
  return nodes.flatMap(node => {
    const value = valueOf(node);
    return isNil(value) ? [] : [[node.id, value]];
  });
}

function presentationMaps(nodes: readonly PresentedNode[]): PresentationMaps {
  return {
    shows: fromPairs(pairsFor(nodes, node => node.role)),
    tooltips: fromPairs(pairsFor(nodes, node => node.tooltip)),
  };
}

function adaptLanes(
  nodes: readonly PresentedNode[],
  members: readonly (G.ActionBodyMember | G.PartDefMember)[],
): LaneBlock[] {
  // The adapters partition nodes by kind; implicit positions follow the original declarations.
  const byId = new Map(nodes.map(node => [node.id, node]));
  const laneEntries = members.flatMap(member => {
    if (!("id" in member) || G.isPinDeclaration(member) || G.isFlowUsage(member) || G.isConnectionUsage(member)) {
      return [];
    }
    const node = byId.get(G.isInlinePort(member) ? `port:${member.id}` : member.id);
    return node?.laneId ? [{ id: node.laneId, node }] : [];
  });
  return sortBy(
    Object.entries(groupBy(laneEntries, entry => entry.id)).map(([id, entries]) => {
      const label = entries.find(({ node }) => node.laneLabel !== undefined)?.node.laneLabel;
      const order = entries.find(({ node }) => node.laneOrder !== undefined)?.node.laneOrder;
      if (!label) throw new Error(`Missing laneLabel for lane '${id}'.`);
      if (entries.some(({ node }) => node.laneLabel !== undefined && node.laneLabel !== label)) {
        throw new Error(`Conflicting laneLabel for lane '${id}'.`);
      }
      if (entries.some(({ node }) => node.laneOrder !== undefined && node.laneOrder !== order)) {
        throw new Error(`Conflicting laneOrder for lane '${id}'.`);
      }
      const sorted = sortBy(entries.map(({ node }, index) => ({
        member: node.id,
        memberOrder: node.laneMemberOrder ?? index,
      })), entry => entry.memberOrder);
      const memberOrders = sorted.map(entry => entry.memberOrder);
      return {
        kind: "lane" as const,
        id,
        label,
        order: order ?? 0,
        members: sorted.map(entry => entry.member),
        ...(memberOrders.some((column, i) => column !== i) ? { memberOrders } : {}),
      };
    }),
    lane => lane.order,
  ).map(({ order: _order, ...lane }) => lane);
}

const adaptPartDef = (links: Links) => (g: G.PartDef): PartDef => {
  const [parts, ports, connections, notes] = partitionByKind(
    g.members,
    [G.isPartUsage, adaptPartUsage(links)],
    [G.isInlinePort, adaptPort(links)],
    [G.isConnectionUsage, adaptConnection(links)],
    [G.isCommentUsage, noteAdapter(links, g.members)],
  );
  const maps = presentationMaps([...parts, ...notes]);
  const lanes = adaptLanes([...parts, ...notes, ...ports.map(port => ({ ...port, id: `port:${port.id}` }))], g.members);
  return {
    kind: "partDef", name: g.name, parts, ports, connections, notes,
    ...(lanes.length > 0 ? { lanes } : {}),
    ...maps,
  };
};

function adaptActionBody(g: G.ActionDef, links: Links): ActionBody {
  const [actions, items, decisions, merges, flows, successions, notes] = partitionByKind(
    g.members,
    [G.isActionUsage, adaptActionUsage(links)],
    [(member): member is G.ItemUsage | G.AttributeUsage =>
      G.isItemUsage(member) || G.isAttributeUsage(member), adaptItem(links)],
    [G.isDecisionNode, adaptDecisionNode(links)],
    [G.isMergeNode, adaptMergeNode(links)],
    [G.isFlowUsage, adaptFlowUsage(links)],
    [G.isSuccessionUsage, adaptSuccession(links)],
    [G.isCommentUsage, noteAdapter(links, g.members)],
  );
  const nodes = [...actions, ...items, ...decisions, ...merges, ...notes];
  return {
    actions,
    items,
    decisions,
    merges,
    flows,
    successions,
    notes,
    lanes: adaptLanes(nodes, g.members),
    ...presentationMaps(nodes),
  };
}

const adaptActionDef = (links: Links) => (g: G.ActionDef): ActionDef => {
  const parameters = g.members.filter(G.isPinDeclaration).map(adaptParameter(links));
  const duplicate = Object.entries(groupBy(parameters, parameter => parameter.id))
    .find(([, matches]) => matches.length > 1);
  if (duplicate) {
    throw new Error(`Duplicate parameter name '${duplicate[0]}' in action definition '${g.name}'.`);
  }
  const hasBody = g.members.some(member => !G.isPinDeclaration(member));
  return {
    kind: "actionDef",
    name: g.name,
    parameters,
    ...(hasBody ? { body: adaptActionBody(g, links) } : {}),
  };
};

function adaptViewUsage(g: G.ViewUsage, packageName: string, links: Links): ViewUsage {
  const options = g.members.filter(G.isMetadataUsage)
    .find(metadata => presentationName(links, metadata) === "FpViewPresentation");
  const option = (key: string) => options?.fields.find(field => field.key === key)?.value;
  const doc = g.members.find(G.isDocumentation);
  const docMatch = doc?.text.match(/^doc\s*\/\*([\s\S]*)\*\/$/);
  const direction = option("direction");
  if (direction !== undefined && direction !== "LR" && direction !== "TB") {
    throw new Error(
      `Invalid FpViewPresentation.direction value ${JSON.stringify(direction)}: expected "LR" or "TB".`,
    );
  }
  const rendering = g.members.find(G.isRenderUsage);
  return {
    id: g.id,
    packageName,
    viewType: linked(links, g, g.viewType),
    exposes: g.members.filter(G.isExpose).map(expose => linked(links, expose, expose.target)),
    ...(rendering ? { rendering: linked(links, rendering, rendering.rendering) } : {}),
    title: docMatch?.[1] ?? doc?.text,
    name: option("name"),
    direction,
    ...(option("alignLaneColumns") === "true" ? { alignLaneColumns: true } : {}),
  };
}

export function adaptPackage(g: G.Package, links: Links): PackageDecl {
  return {
    name: g.name,
    imports: g.members.filter(G.isImportDeclaration)
      .map(declaration => ({ path: declaration.path, visibility: declaration.visibility })),
    portDefs: g.members.filter(G.isPortDef).map(adaptPortDef),
    partDefs: g.members.filter(G.isPartDef).map(adaptPartDef(links)),
    actionDefs: g.members.filter(G.isActionDef).map(adaptActionDef(links)),
    views: g.members.filter(G.isViewUsage).map(view => adaptViewUsage(view, g.name, links)),
  };
}

/** Rebuild the heterogeneous member list without losing source order. */
function partitionByKind<M, R extends readonly DispatchEntry<M, unknown>[]>(
  members: readonly M[],
  ...dispatch: R
): { [K in keyof R]: R[K] extends DispatchEntry<M, infer T> ? T[] : never } {
  const owners = members.map(member => dispatch.findIndex(([matches]) => matches(member)));
  const buckets = dispatch.map(([, adapt], index) =>
    members
      .filter((_, memberIndex) => owners[memberIndex] === index)
      // Safe: the member satisfied this entry's type guard.
      .map(member => (adapt as (member: M) => unknown)(member)),
  );
  return buckets as { [K in keyof R]: R[K] extends DispatchEntry<M, infer T> ? T[] : never };
}

// `never` accepts any single-argument adapter, whatever narrowed type it expects.
type DispatchEntry<M, T> = readonly [(member: M) => member is M & object, (member: never) => T];
