import type {
  ActionBody, ActionDef, DirectedFeature, Endpoints, FlowUsage, PackageDecl, PartDef,
  SuccessionUsage,
} from "../model/ast.ts";
import { resolveEndpoint } from "../model/names.ts";
import { findActionDef } from "../model/project.ts";
import { duplicatesBy } from "../lib/fp.ts";
import { permits } from "../model/directions.ts";
import { classifyNamedFlows, type NamedFlowClassification } from "./named-flows.ts";

type Side = "source" | "target";

function duplicateIds(nodes: readonly { id: string }[], scope: string): string[] {
  return duplicatesBy(nodes, node => node.id)
    .map(id => `duplicate ID '${id}' in ${scope}`);
}

function endpointErrors(
  links: readonly (Endpoints & { kind: string })[],
  missing: (id: string, side: Side) => string | undefined,
): string[] {
  return links.flatMap(({ kind, from, to }) =>
    ([["source", from], ["target", to]] as const).flatMap(([side, id]) => {
      const error = missing(id, side);
      return error ? [`${kind} '${from}' -> '${to}': ${error}`] : [];
    }),
  );
}

export interface ActivityValidationLookups {
  readonly directedNodes: ReadonlyMap<string, readonly DirectedFeature[] | undefined>;
  readonly parameters: ReadonlyMap<string, readonly DirectedFeature[] | undefined>;
  readonly nodes: ReadonlySet<string>;
  readonly namedFlows: ReadonlyMap<string, FlowUsage>;
  readonly duplicateControllerIndexes: ReadonlySet<number>;
}

export function validateFlowEndpoint(
  path: string,
  side: Side,
  lookups: ActivityValidationLookups,
): string | undefined {
  const { node: id, feature, remainder } = resolveEndpoint(path);
  if (feature === undefined || remainder.length > 0) {
    return `expected a named feature endpoint, received '${path}'`;
  }
  const node = lookups.directedNodes.get(id);
  if (!lookups.parameters.has(id) && !node) return `unknown node '${id}'`;
  const features = lookups.parameters.get(id) ?? node;
  const match = features?.find(candidate => candidate.id === feature);
  if (!match) return `unknown feature '${path}'`;
  const required = side === "source" ? "out" : "in";
  return permits(match.direction, required) ? undefined : `feature '${path}' is not directed '${required}'`;
}

export function validateGuard(
  def: ActionBody,
  from: string,
  guard: { condition: string; negated: boolean } | undefined,
): string | undefined {
  if (!guard) return undefined;
  const decision = def.decisions.find(candidate => candidate.id === from);
  const { node: id, feature, remainder } = resolveEndpoint(guard.condition);
  const condition = decision?.features?.find(candidate => candidate.id === feature);
  const type = condition?.typeDefinition;
  const isBoolean = type?.kind === "dataType" && type.qualifiedName === "ScalarValues::Boolean";
  return id === from && remainder.length === 0 && condition && isBoolean && permits(condition.direction, "out")
    ? undefined
    : `guard '${guard.condition}' must name a Boolean output of decision '${from}'`;
}

export function validateSuccession(
  def: ActionBody,
  succession: SuccessionUsage,
  index: number,
  lookups: ActivityValidationLookups,
): string[] {
  const { from, to, guard } = succession;
  const flow = lookups.namedFlows.get(to);
  return [
    lookups.nodes.has(from) ? undefined : `unknown source '${from}'`,
    flow || lookups.nodes.has(to) ? undefined : `unknown target '${to}'`,
    flow && from !== resolveEndpoint(flow.from).node ? `flow '${to}' does not originate at '${from}'` : undefined,
    flow && lookups.duplicateControllerIndexes.has(index)
      ? `flow '${to}' already has a controlling succession` : undefined,
    validateGuard(def, from, guard),
  ].flatMap(error => error === undefined ? [] : [error]);
}

const EMPTY_BODY: ActionBody = {
  actions: [], items: [], decisions: [], merges: [], flows: [], successions: [], notes: [], lanes: [],
  shows: {}, tooltips: {},
};

function activityErrors(def: ActionBody, packages: readonly PackageDecl[]): string[] {
  const directedNodes = [...def.items, ...def.decisions, ...def.merges];
  const parameters = new Map(def.actions.map(action => [
    action.id, action.definition === undefined ? undefined : findActionDef(packages, action.definition)?.parameters,
  ]));
  const namedFlows = classifyNamedFlows(def);
  const lookups: ActivityValidationLookups = {
    directedNodes: new Map(directedNodes.map(node => [node.id, node.features])),
    parameters,
    nodes: new Set([...def.actions, ...directedNodes].map(node => node.id)),
    namedFlows: namedFlows.namedFlows,
    duplicateControllerIndexes: namedFlows.duplicateControllerIndexes,
  };
  const flowErrors = endpointErrors(def.flows, (path, side) => {
    return validateFlowEndpoint(path, side, lookups);
  });
  const nodes = [...def.actions, ...directedNodes];
  const namedFlowObjects = def.flows.flatMap(flow =>
    flow.id === undefined ? [] : [{ ...flow, id: flow.id }]);
  const successionErrors = def.successions.flatMap((succession, index) =>
    validateSuccession(def, succession, index, lookups)
      .map(error => `succession '${succession.from}' -> '${succession.to}': ${error}`),
  );
  return [
    ...duplicateIds([...nodes, ...def.notes, ...namedFlowObjects], "activity members"),
    ...directedNodes.flatMap(node => duplicateIds(node.features ?? [], `features of '${node.id}'`)),
    ...flowErrors,
    ...successionErrors,
  ];
}

export function validateConnectionEndpoint(
  def: PartDef,
  path: string,
  side: Side,
): string | undefined {
  const { node: id, feature: port, remainder } = resolveEndpoint(path);
  const part = def.parts.find(candidate => candidate.id === id);
  if (port === undefined) {
    const boundary = def.ports.find(candidate => candidate.id === id);
    if (boundary) {
      const required = side === "source" ? "in" : "out";
      return permits(boundary.direction, required)
        ? undefined : `boundary port '${path}' is not an ${required === "in" ? "input" : "output"} port`;
    }
    if (!part) return `unknown node '${path}'`;
    return part.ports.length > 0 ? `part '${path}' requires an explicit port endpoint` : undefined;
  }
  if (!part) return `unknown part '${id ?? ""}'`;
  const match = part.ports.find(candidate => candidate.id === port);
  if (remainder.length > 0 || !match) return `unknown port '${path}'`;
  const required = side === "source" ? "out" : "in";
  return permits(match.direction, required)
    ? undefined
    : `port '${path}' is not an ${required === "in" ? "input" : "output"} port`;
}

function structureErrors(def: PartDef): string[] {
  const namedConnections = def.connections.flatMap(link => link.id === undefined ? [] : [{ id: link.id }]);
  return [
    ...duplicateIds([...def.parts, ...def.ports, ...def.notes, ...namedConnections], "structure members"),
    ...def.parts.flatMap(part => duplicateIds(part.ports, `ports of part '${part.id}'`)),
    ...endpointErrors(def.connections, (path, side) =>
      validateConnectionEndpoint(def, path, side)),
  ];
}

function commentErrors(notes: PartDef["notes"], nodes: readonly { id: string }[]): string[] {
  const ids = new Set(nodes.map(node => node.id));
  return notes.flatMap(note =>
    note.target && !ids.has(note.target)
      ? [`comment '${note.id}': unknown target '${note.target}'`]
      : [],
  );
}

/** Check a definition's relationships; `packages` supplies the parameters of linked action types. */
export function graphErrors(def: ActionDef | PartDef, packages: readonly PackageDecl[] = []): string[] {
  if (def.kind === "partDef") {
    return [...commentErrors(def.notes, [...def.parts, ...def.ports, ...def.notes]), ...structureErrors(def)];
  }
  const body = def.body ?? EMPTY_BODY;
  return [
    ...commentErrors(body.notes, [...body.actions, ...body.items, ...body.decisions, ...body.merges, ...body.notes]),
    ...activityErrors(body, packages),
  ];
}

export function assertValidGraph(def: ActionDef | PartDef, packages: readonly PackageDecl[] = []): void {
  const errors = graphErrors(def, packages);
  if (errors.length > 0) throw new Error(`Invalid graph '${def.name}': ${errors.join("; ")}`);
}
