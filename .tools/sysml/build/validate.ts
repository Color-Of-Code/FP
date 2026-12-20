import type { ActionBody, ActionDef, DirectedFeature, Endpoints, PackageDecl, PartDef } from "../model/ast.ts";
import { featureChain } from "../model/names.ts";
import { findActionDef } from "../model/project.ts";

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

const EMPTY_BODY: ActionBody = {
  actions: [], items: [], decisions: [], merges: [], flows: [], successions: [], notes: [], lanes: [],
  shows: {}, tooltips: {},
};

function activityErrors(def: ActionBody, packages: readonly PackageDecl[]): string[] {
  const directedNodes = [...def.items, ...def.decisions, ...def.merges];
  const parameters = new Map(def.actions.map(action => [
    action.id, action.definition === undefined ? undefined : findActionDef(packages, action.definition)?.parameters,
  ]));
  const flowErrors = endpointErrors(def.flows, (path, side) => {
    const [id, feature, ...rest] = featureChain(path);
    if (id === undefined || feature === undefined || rest.length > 0) {
      return `expected a named feature endpoint, received '${path}'`;
    }
    const node = directedNodes.find(candidate => candidate.id === id);
    if (!parameters.has(id) && !node) return `unknown node '${id}'`;
    const features = parameters.get(id) ?? node?.features;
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
      const type = condition?.typeDefinition;
      const isBoolean = type?.kind === "dataType" && type.qualifiedName === "ScalarValues::Boolean";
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
