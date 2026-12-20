/**
 * AST adapters — transform Langium-generated AST nodes into the
 * renderer-facing types defined in `../model/ast.ts`.
 */

import { CstUtils, GrammarUtils, type CstNode } from "langium";
import * as G from "../generated/ast.ts";
import { fromPairs, groupBy, isNil, sortBy } from "../lib/fp.ts";
import type {
  ActivityDef, ActionDef, ActionUsage, ConnectionUsage, DiagramMeta,
  DecisionNode, DirectedFeature, FlowUsage, LaneBlock, MergeNode, NodePresentation, NoteUsage, ObjectNode,
  PackageDecl, PartDef, PartUsage, PortDef, PortUsage, PresentationMaps, PresentedNode, Role,
  SuccessionUsage, ViewUsage,
} from "../types.ts";
import { diagramTypeOf } from "../model/resolve.ts";

function presentationName(metadata: G.MetadataUsage): string {
  return metadata.name.replace(/^FpDiagram::/, "");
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

function nodePresentation(metadata: readonly G.MetadataUsage[] = []): NodePresentation {
  const fields = metadata
    .filter(item => presentationName(item) === "FpNodePresentation")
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

function adaptFeature(g: G.PinDeclaration): DirectedFeature {
  return { id: g.id, type: g.type, direction: g.direction, value: g.value };
}

function adaptPin(g: G.PinDeclaration): PortUsage {
  return {
    kind: "port",
    ...adaptFeature(g),
    ...nodePresentation(g.metadata),
  };
}

function adaptPortDef(g: G.PortDef): PortDef {
  return { kind: "portDef", name: g.name };
}

/** A port's direction and payload type come from the one directed feature it owns. */
function adaptPort(port: G.InlinePort): PortUsage {
  const [feature, ...extra] = port.features;
  if (!feature || extra.length > 0 || feature.direction === "inout") {
    throw new Error(`Port '${port.id}' must own exactly one 'in' or 'out' feature.`);
  }
  return {
    kind: "port", id: port.id, type: feature.type, direction: feature.direction,
    ...nodePresentation(port.metadata),
  };
}

function adaptPartUsage(g: G.PartUsage): PartUsage {
  const id = g.id;
  return {
    kind: "part",
    id,
    type: g.type,
    ports: g.ports.map(adaptPort),
    ...nodePresentation(g.metadata),
  };
}

function edgeLabel(metadata: readonly G.MetadataUsage[]): string | undefined {
  return metadata.filter(item => presentationName(item) === "FpEdgePresentation")
    .flatMap(item => item.fields).find(field => field.key === "label")?.value;
}

function adaptConnection(g: G.ConnectionUsage): ConnectionUsage {
  return {
    kind: "connection",
    id: g.id,
    from: g.from,
    to: g.to,
    label: edgeLabel(g.metadata),
  };
}

function skipWhitespace(node: CstNode | undefined): CstNode | undefined {
  return node?.hidden && node.text.trim() === "" ? skipWhitespace(CstUtils.getNextNode(node)) : node;
}

function noteAdapter(members: readonly (G.ActionBodyMember | G.PartDefMember)[]) {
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
      ...nodePresentation(annotations.filter(annotation => annotation.target === note.id)),
    };
  };
}

function adaptActionUsage(g: G.ActionUsage): ActionUsage {
  const id = g.id;
  return {
    kind: "action",
    id,
    type: g.type,
    ...nodePresentation(g.metadata),
  };
}

function adaptObjectNode(g: G.ItemUsage | G.AttributeUsage): ObjectNode {
  return {
    kind: "object",
    id: g.id,
    type: g.type,
    ...(G.isAttributeUsage(g) ? { value: g.value } : {}),
    ...(g.features.length > 0 ? { features: g.features.map(adaptFeature) } : {}),
    ...nodePresentation(g.metadata),
  };
}

function adaptDecisionNode(g: G.DecisionNode): DecisionNode {
  return {
    kind: "decision",
    id: g.id,
    ...(g.features.length > 0 ? { features: g.features.map(adaptFeature) } : {}),
    ...nodePresentation(g.metadata),
  };
}

function adaptMergeNode(g: G.MergeNode): MergeNode {
  return {
    kind: "merge",
    id: g.id,
    ...(g.features.length > 0 ? { features: g.features.map(adaptFeature) } : {}),
    ...nodePresentation(g.metadata),
  };
}

function adaptFlowUsage(g: G.FlowUsage): FlowUsage {
  return {
    kind: "flow",
    id: g.id,
    from: g.from,
    to: g.to,
    label: edgeLabel(g.metadata),
  };
}

function adaptSuccession(g: G.SuccessionUsage): SuccessionUsage {
  return { kind: "succession", from: g.from, to: g.to,
    guard: g.guard && { condition: g.guard.condition, negated: g.guard.negated },
    label: edgeLabel(g.metadata),
  };
}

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

function adaptLanes(nodes: readonly PresentedNode[]): LaneBlock[] {
  const laneEntries = nodes.flatMap(node =>
    node.laneId && node.laneLabel
      ? [{
          id: node.laneId,
          label: node.laneLabel,
          member: node.id,
          order: node.laneOrder ?? 0,
          memberOrder: node.laneMemberOrder ?? 0,
        }]
      : [],
  );
  return sortBy(
    Object.entries(groupBy(laneEntries, entry => entry.id)).map(([id, entries]) => {
      const sorted = sortBy(entries, entry => entry.memberOrder);
      const memberOrders = sorted.map(entry => entry.memberOrder);
      return {
        kind: "lane" as const,
        id,
        label: entries[0]?.label,
        order: entries[0]?.order ?? 0,
        members: sorted.map(entry => entry.member),
        ...(memberOrders.some((column, i) => column !== i) ? { memberOrders } : {}),
      };
    }),
    lane => lane.order,
  ).map(({ order: _order, ...lane }) => lane);
}

function adaptPartDef(g: G.PartDef): PartDef {
  const [parts, ports, connections, notes] = partitionByKind(
    g.members,
    [G.isPartUsage, adaptPartUsage],
    [G.isInlinePort, adaptPort],
    [G.isConnectionUsage, adaptConnection],
    [G.isCommentUsage, noteAdapter(g.members)],
  );
  const maps = presentationMaps([...parts, ...notes]);
  const lanes = adaptLanes([...parts, ...notes, ...ports.map(port => ({ ...port, id: `port:${port.id}` }))]);
  return {
    kind: "partDef", name: g.name, parts, ports, connections, notes,
    ...(lanes.length > 0 ? { lanes } : {}),
    ...maps,
  };
}

function adaptActivityDef(g: G.ActionDef): ActivityDef {
  const [actions, objects, decisions, merges, flows, successions, notes] = partitionByKind(
    g.members,
    [G.isActionUsage, adaptActionUsage],
    [(member): member is G.ItemUsage | G.AttributeUsage =>
      G.isItemUsage(member) || G.isAttributeUsage(member), adaptObjectNode],
    [G.isDecisionNode, adaptDecisionNode],
    [G.isMergeNode, adaptMergeNode],
    [G.isFlowUsage, adaptFlowUsage],
    [G.isSuccessionUsage, adaptSuccession],
    [G.isCommentUsage, noteAdapter(g.members)],
  );
  const nodes = [...actions, ...objects, ...decisions, ...merges, ...notes];
  return {
    kind: "activityDef",
    name: g.name,
    actions,
    objects,
    decisions,
    merges,
    flows,
    successions,
    notes,
    lanes: adaptLanes(nodes),
    ...presentationMaps(nodes),
  };
}

function adaptActionDef(g: G.ActionDef): ActionDef {
  const pins = g.members.filter(G.isPinDeclaration).map(adaptPin);
  const duplicate = Object.entries(groupBy(pins, pin => pin.id)).find(([, matches]) => matches.length > 1);
  if (duplicate) {
    throw new Error(`Duplicate parameter name '${duplicate[0]}' in action definition '${g.name}'.`);
  }
  const hasBodyNodes = g.members.some(member => !G.isPinDeclaration(member));
  const activity = hasBodyNodes ? adaptActivityDef(g) : undefined;
  return { kind: "actionDef", name: g.name, pins, activity };
}

function adaptViewUsage(g: G.ViewUsage, packageName: string): ViewUsage {
  const options = g.members.filter(G.isMetadataUsage)
    .find(metadata => presentationName(metadata) === "FpViewPresentation");
  const option = (key: string) => options?.fields.find(field => field.key === key)?.value;
  const doc = g.members.find(G.isDocumentation);
  const docMatch = doc?.text.match(/^doc\s*\/\*([\s\S]*)\*\/$/);
  const direction = option("direction");
  if (direction !== undefined && direction !== "LR" && direction !== "TB") {
    throw new Error(
      `Invalid FpViewPresentation.direction value ${JSON.stringify(direction)}: expected "LR" or "TB".`,
    );
  }
  return {
    id: g.id,
    packageName,
    viewType: g.viewType,
    expose: g.members.find(G.isExpose)?.target,
    rendering: g.members.find(G.isRenderUsage)?.rendering,
    title: docMatch?.[1] ?? doc?.text,
    name: option("name"),
    direction,
    ...(option("alignLaneColumns") === "true" ? { alignLaneColumns: true } : {}),
  };
}

export function adaptPackage(g: G.Package): PackageDecl {
  const portDefs = g.members.filter(G.isPortDef).map(adaptPortDef);
  const partDefs = g.members.filter(G.isPartDef).map(adaptPartDef);
  const actionDefs = g.members.filter(G.isActionDef).map(adaptActionDef);
  const activityDefs = actionDefs.flatMap(action => action.activity ? [action.activity] : []);
  const views = g.members.filter(G.isViewUsage).map(view => adaptViewUsage(view, g.name));
  return {
    name: g.name,
    portDefs,
    partDefs,
    actionDefs,
    activityDefs,
    views,
  };
}

export function adaptDiagramMeta(
  view: ViewUsage | undefined,
  graph: PartDef | ActivityDef | undefined,
): DiagramMeta {
  if (!view) return { diagType: "activity", shows: {}, tooltips: {} };
  return {
    diagType: diagramTypeOf(view),
    title: view.title,
    name: view.name,
    direction: view.direction,
    ...(view.alignLaneColumns ? { alignLaneColumns: true } : {}),
    render: view.expose,
    shows: graph?.shows ?? {},
    tooltips: graph?.tooltips ?? {},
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
