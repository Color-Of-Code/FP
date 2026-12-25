/**
 * AST adapters — transform Langium-generated AST nodes into the
 * renderer-facing types defined in `../model/ast.ts`.
 */

import { CstUtils, GrammarUtils, type AstNode, type CstNode } from "langium";
import * as G from "../generated/ast.ts";
import { duplicatesBy, fromPairs, isNil, sortBy } from "../lib/fp.ts";
import type {
  ActionBody, ActionDef, ActionUsage, AttributeUsage, ConnectionUsage,
  DecisionNode, DirectedFeature, FlowUsage, ItemUsage, LaneBlock, MergeNode, NodePresentation, NoteUsage,
  PackageDecl, Parameter, PartDef, PartUsage, PortDef, PortUsage, PresentationMaps, PresentedNode, Role,
  SuccessionUsage, ViewUsage,
} from "../types.ts";
import type { Links } from "./link.ts";
import { boundaryPortNodeId } from "../model/names.ts";

const requiredLink = (links: Links, node: AstNode, role: string): string => {
  const definition = links.get(node);
  if (!definition) throw new Error(`Missing linked ${role} for '${node.$type}'.`);
  return definition.qualifiedName;
};

function presentationName(links: Links, metadata: G.MetadataUsage): string {
  const definition = links.get(metadata);
  if (!definition) throw new Error(`Missing linked definition for presentation metadata '${metadata.name}'.`);
  return definition.name;
}

export function presentationFieldReader(
  fields: readonly { readonly key: string; readonly value: string }[],
): (key: string) => string | undefined {
  return (key: string) => fields.find(field => field.key === key)?.value;
}

export function presentationFields(
  links: Links,
  metadata: readonly G.MetadataUsage[],
  presentation: string,
): readonly { readonly key: string; readonly value: string }[] {
  return metadata
    .filter(item => presentationName(links, item) === presentation)
    .flatMap(item => item.fields);
}

const ROLE_NAMES: readonly Role[] = [
  "hof", "type", "value", "function", "initial", "final", "decision", "merge", "note",
];

function finiteSlot(key: string, value: string | undefined): number | undefined {
  if (value === undefined) return undefined;
  const slot = Number(value);
  if (value.trim() === "" || !Number.isFinite(slot)) {
    throw new Error(
      `Invalid FpNodePresentation.${key} value ${JSON.stringify(value)}: expected a finite number.`,
    );
  }
  return slot;
}

function nodePresentation(links: Links, metadata: readonly G.MetadataUsage[] = []): NodePresentation {
  const readField = presentationFieldReader(
    presentationFields(links, metadata, "FpNodePresentation"),
  );
  const readSlot = (key: string) => finiteSlot(key, readField(key));
  const role = readField("role");
  return {
    label: readField("label"),
    typeLabel: readField("typeLabel"),
    role: ROLE_NAMES.find(candidate => candidate === role),
    tooltip: readField("tooltip"),
    laneId: readField("laneId"),
    laneLabel: readField("laneLabel"),
    laneSlot: readSlot("laneSlot"),
  };
}

function featureType(links: Links, node: AstNode & { type?: string }) {
  if (node.type === undefined) return { type: undefined };
  const typeDefinition = links.get(node);
  if (!typeDefinition) throw new Error(`Missing linked type for '${node.type}'.`);
  return { type: node.type, typeDefinition };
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
  return presentationFieldReader(
    presentationFields(links, metadata, "FpEdgePresentation"),
  )("label");
}

const adaptConnection = (links: Links) => (g: G.ConnectionUsage): ConnectionUsage => ({
  kind: "connection",
  id: g.id,
  ...adaptEndpoints(links, g),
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
  ...(g.type === undefined ? {} : { definition: requiredLink(links, g, "action type") }),
  ...nodePresentation(links, g.metadata),
});

const adaptPresentedFeatures = (
  links: Links,
  g: { id: string; features: readonly G.PinDeclaration[]; metadata: readonly G.MetadataUsage[] },
) => ({
  id: g.id,
  ...(g.features.length > 0 ? { features: g.features.map(adaptFeature(links)) } : {}),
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
  ...adaptPresentedFeatures(links, g),
});

const adaptMergeNode = (links: Links) => (g: G.MergeNode): MergeNode => ({
  kind: "merge",
  ...adaptPresentedFeatures(links, g),
});

const adaptEndpoints = (
  links: Links,
  g: { from: string; to: string; metadata: readonly G.MetadataUsage[] },
) => ({
  from: g.from,
  to: g.to,
  label: edgeLabel(links, g.metadata),
});

const adaptFlowUsage = (links: Links) => (g: G.FlowUsage): FlowUsage => ({
  kind: "flow",
  id: g.id,
  ...adaptEndpoints(links, g),
});

const adaptSuccession = (links: Links) => (g: G.SuccessionUsage): SuccessionUsage => ({
  kind: "succession",
  from: g.from,
  to: g.to,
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
  const lanes = new Map<string, PresentedNode[]>();
  for (const member of members) {
    if (!("id" in member) || G.isPinDeclaration(member) || G.isFlowUsage(member) || G.isConnectionUsage(member)) {
      continue;
    }
    const node = byId.get(G.isInlinePort(member) ? boundaryPortNodeId(member.id) : member.id);
    if (!node?.laneId) continue;
    const lane = lanes.get(node.laneId);
    if (lane) lane.push(node);
    else lanes.set(node.laneId, [node]);
  }
  return Array.from(lanes, ([id, entries]) => {
    const label = entries.find(node => node.laneLabel !== undefined)?.laneLabel;
    if (!label) throw new Error(`Missing laneLabel for lane '${id}'.`);
    if (entries.some(node => node.laneLabel !== undefined && node.laneLabel !== label)) {
      throw new Error(`Conflicting laneLabel for lane '${id}'.`);
    }
    const sorted = sortBy(entries.map((node, index) => ({
      member: node.id,
      memberSlot: node.laneSlot ?? index,
    })), entry => entry.memberSlot);
    const memberSlots = sorted.map(entry => entry.memberSlot);
    return {
      kind: "lane",
      id,
      label,
      members: sorted.map(entry => entry.member),
      ...(memberSlots.some((column, i) => column !== i) ? { memberSlots } : {}),
    };
  });
}

const adaptPartDef = (links: Links) => (g: G.PartDef): PartDef => {
  const parts = g.members.filter(G.isPartUsage).map(adaptPartUsage(links));
  const ports = g.members.filter(G.isInlinePort).map(adaptPort(links));
  const connections = g.members.filter(G.isConnectionUsage).map(adaptConnection(links));
  const notes = g.members.filter(G.isCommentUsage).map(noteAdapter(links, g.members));
  const maps = presentationMaps([...parts, ...notes]);
  const lanes = adaptLanes([
    ...parts,
    ...notes,
    ...ports.map(port => ({ ...port, id: boundaryPortNodeId(port.id) })),
  ], g.members);
  return {
    kind: "partDef", name: g.name, parts, ports, connections, notes,
    ...(lanes.length > 0 ? { lanes } : {}),
    ...maps,
  };
};

function adaptActionBody(g: G.ActionDef, links: Links): ActionBody {
  const actions = g.members.filter(G.isActionUsage).map(adaptActionUsage(links));
  const items = g.members
    .filter(member => G.isItemUsage(member) || G.isAttributeUsage(member))
    .map(adaptItem(links));
  const decisions = g.members.filter(G.isDecisionNode).map(adaptDecisionNode(links));
  const merges = g.members.filter(G.isMergeNode).map(adaptMergeNode(links));
  const flows = g.members.filter(G.isFlowUsage).map(adaptFlowUsage(links));
  const successions = g.members.filter(G.isSuccessionUsage).map(adaptSuccession(links));
  const notes = g.members.filter(G.isCommentUsage).map(noteAdapter(links, g.members));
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
  const [duplicate] = duplicatesBy(parameters, parameter => parameter.id);
  if (duplicate !== undefined) {
    throw new Error(`Duplicate parameter name '${duplicate}' in action definition '${g.name}'.`);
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
  const option = presentationFieldReader(options?.fields ?? []);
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
    viewType: requiredLink(links, g, "view type"),
    exposes: g.members.filter(G.isExpose).map(expose =>
      requiredLink(links, expose, "exposed element")),
    ...(rendering ? { rendering: requiredLink(links, rendering, "rendering reference") } : {}),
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
