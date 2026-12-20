import type { ActivityDef, DirectedFeature, Endpoints, PartDef } from "../model/ast.ts";
import { E } from "../lib/fp.ts";
import { featureChain } from "../model/names.ts";
import {
  ambiguousActionTypeMessage,
  type ActionResolutionContext,
  resolveActionType,
  type AmbiguousActionType,
} from "../model/resolve.ts";

type Side = "source" | "target";

function duplicateIds(nodes: readonly { id: string }[], scope: string): string[] {
  const ids = nodes.map(node => node.id);
  return [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))]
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

function permits(direction: DirectedFeature["direction"] | undefined, required: "in" | "out"): boolean {
  return direction === required || direction === "inout";
}

function activityErrors(def: ActivityDef, context: ActionResolutionContext | undefined): string[] {
  const directedNodes = [...def.objects, ...def.decisions, ...def.merges];
  const parameters = new Map(def.actions.map(action => [
    action.id, context && resolveActionType(context, action.id, action.type),
  ]));
  const flowErrors = endpointErrors(def.flows, (path, side) => {
    const [id, feature, ...rest] = featureChain(path);
    if (id === undefined || feature === undefined || rest.length > 0) {
      return `expected a named feature endpoint, received '${path}'`;
    }
    const action = parameters.get(id);
    const node = directedNodes.find(candidate => candidate.id === id);
    if (action?._tag === "Left") return;
    if (!parameters.has(id) && !node) return `unknown node '${id}'`;
    const features = action?.right.kind === "resolved" ? action.right.match.definition.pins : node?.features;
    const match = features?.find(candidate => candidate.id === feature);
    if (!match) return `unknown feature '${path}'`;
    const required = side === "source" ? "out" : "in";
    if (!permits(match.direction, required)) return `feature '${path}' is not directed '${required}'`;
  });
  const namedFlows = def.flows.flatMap(flow => flow.id === undefined ? [] : [{ ...flow, id: flow.id }]);
  const nodes = [...def.actions, ...directedNodes];
  const successionErrors = def.successions.flatMap(({ from, to, guard }, index) => {
    const flow = namedFlows.find(candidate => candidate.id === to);
    const conditionError = (): string | undefined => {
      if (!guard) return undefined;
      const decision = def.decisions.find(candidate => candidate.id === from);
      const [id, feature, ...rest] = featureChain(guard.condition);
      const condition = decision?.features?.find(candidate => candidate.id === feature);
      const isBoolean = condition?.type === "Boolean" || condition?.type === "ScalarValues::Boolean";
      return id === from && rest.length === 0 && condition && isBoolean && permits(condition.direction, "out")
        ? undefined
        : `guard '${guard.condition}' must name a Boolean output of decision '${from}'`;
    };
    const errors = [
      nodes.some(node => node.id === from) ? undefined : `unknown source '${from}'`,
      flow || nodes.some(node => node.id === to) ? undefined : `unknown target '${to}'`,
      flow && from !== featureChain(flow.from)[0] ? `flow '${to}' does not originate at '${from}'` : undefined,
      flow && def.successions.slice(0, index).some(earlier => earlier.to === to)
        ? `flow '${to}' already has a controlling succession` : undefined,
      conditionError(),
    ];
    return errors.flatMap(error => error === undefined ? [] : [`succession '${from}' -> '${to}': ${error}`]);
  });
  return [
    ...duplicateIds([...nodes, ...def.notes, ...namedFlows], "activity members"),
    ...directedNodes.flatMap(node => duplicateIds(node.features ?? [], `features of '${node.id}'`)),
    ...flowErrors,
    ...successionErrors,
    ...[...parameters.values()].flatMap(problem => problem === undefined ? [] : E.match(
      (error: AmbiguousActionType) => [ambiguousActionTypeMessage(error)],
      () => [],
    )(problem)),
  ];
}

function structureErrors(def: PartDef): string[] {
  const namedConnections = def.connections.flatMap(link => link.id === undefined ? [] : [{ id: link.id }]);
  return [
    ...duplicateIds([...def.parts, ...def.ports, ...def.notes, ...namedConnections], "structure members"),
    ...def.parts.flatMap(part => duplicateIds(part.ports, `ports of part '${part.id}'`)),
    ...endpointErrors(def.connections, (path, side) => {
      const [id, port, ...rest] = featureChain(path);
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
      if (rest.length > 0 || !match) return `unknown port '${path}'`;
      const required = side === "source" ? "out" : "in";
      if (!permits(match.direction, required)) {
        return `port '${path}' is not an ${required === "in" ? "input" : "output"} port`;
      }
    }),
  ];
}

export function graphErrors(
  def: ActivityDef | PartDef,
  actionResolution?: ActionResolutionContext,
): string[] {
  const nodes = def.kind === "activityDef"
    ? [...def.actions, ...def.objects, ...def.decisions, ...def.merges, ...def.notes]
    : [...def.parts, ...def.ports, ...def.notes];
  const ids = new Set(nodes.map(node => node.id));
  const noteErrors = def.notes.flatMap(note =>
    note.target && !ids.has(note.target)
      ? [`comment '${note.id}': unknown target '${note.target}'`]
      : [],
  );
  return [
    ...noteErrors,
    ...(def.kind === "activityDef" ? activityErrors(def, actionResolution) : structureErrors(def)),
  ];
}

export function assertValidGraph(def: ActivityDef | PartDef, actionResolution?: ActionResolutionContext): void {
  const errors = graphErrors(def, actionResolution);
  if (errors.length > 0) throw new Error(`Invalid graph '${def.name}': ${errors.join("; ")}`);
}
