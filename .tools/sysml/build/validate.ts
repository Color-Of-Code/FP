import type { ActivityDef, Endpoints, PartDef } from "../model/ast.ts";
import { E } from "../lib/fp.ts";
import { featureChain } from "../model/names.ts";
import {
  ambiguousActionTypeMessage,
  resolveActionType,
  type AmbiguousActionType,
  type ActionResolutionContext,
} from "../model/resolve.ts";

function duplicateIds(nodes: readonly { id: string }[], scope: string): string[] {
  const ids = nodes.map(node => node.id);
  return [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))]
    .map(id => `duplicate ID '${id}' in ${scope}`);
}

function endpointErrors(
  links: readonly (Endpoints & { kind: string })[],
  missing: (id: string, side: "source" | "target") => string | undefined,
): string[] {
  return links.flatMap(({ kind, from, to }) =>
    ([["source", from], ["target", to]] as const).flatMap(([side, id]) => {
      const error = missing(id, side);
      return error ? [`${kind} '${from}' -> '${to}': ${error}`] : [];
    }),
  );
}

export function graphErrors(
  def: ActivityDef | PartDef,
  actionResolution?: ActionResolutionContext,
): string[] {
  const nodes = def.kind === "activityDef"
    ? [...def.actions, ...def.objects, ...def.decisions, ...def.merges, ...def.notes]
    : [...def.parts, ...def.ports, ...def.notes];
  const ids = new Set(nodes.map(node => node.id));
  const missingNode = (id: string) => ids.has(id) ? undefined : `unknown node '${id}'`;
  const noteErrors = def.notes.flatMap(note =>
    note.target && !ids.has(note.target)
      ? [`note '${note.id}': unknown target '${note.target}'`]
      : [],
  );
  const errors = [...duplicateIds(nodes, "graph nodes"), ...noteErrors];
  if (def.kind === "activityDef") {
    const actionErrors = actionResolution
      ? def.actions.flatMap(action => E.match(
          (problem: AmbiguousActionType) => [ambiguousActionTypeMessage(problem)],
          () => [],
        )(resolveActionType(actionResolution, action.id, action.type)))
      : [];
    return [
      ...errors,
      ...endpointErrors([...def.flows, ...def.successions], missingNode),
      ...actionErrors,
    ];
  }
  return [
    ...errors,
    ...def.parts.flatMap(part => [
      ...duplicateIds(part.ports.filter(port => port.direction !== "out"), `input ports of part '${part.id}'`),
      ...duplicateIds(part.ports.filter(port => port.direction === "out"), `output ports of part '${part.id}'`),
    ]),
    ...endpointErrors(def.connections, (id, side) => {
      const [partId, port, ...rest] = featureChain(id);
      if (port === undefined) return missingNode(id);
      const part = def.parts.find(candidate => candidate.id === partId);
      if (!part) return `unknown part '${partId ?? ""}'`;
      if (rest.length > 0 || !part.ports.some(candidate => candidate.id === port)) {
        return `unknown port '${id}'`;
      }
      const direction = side === "source" ? "output" : "input";
      return part.ports.some(candidate =>
        candidate.id === port && (candidate.direction === "out") === (side === "source"),
      ) ? undefined : `port '${id}' is not an ${direction} port`;
    }),
  ];
}

export function assertValidGraph(def: ActivityDef | PartDef): void {
  const errors = graphErrors(def);
  if (errors.length > 0) throw new Error(`Invalid graph '${def.name}': ${errors.join("; ")}`);
}
