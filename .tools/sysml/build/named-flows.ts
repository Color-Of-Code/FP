import type { ActionBody, FlowUsage, SuccessionUsage } from "../model/ast.ts";

export interface NamedFlowClassification {
  readonly namedFlows: ReadonlyMap<string, FlowUsage>;
  readonly controllers: ReadonlyMap<string, SuccessionUsage>;
  readonly ordinarySuccessions: readonly SuccessionUsage[];
  readonly duplicateControllerIndexes: ReadonlySet<number>;
}

export function classifyNamedFlows(body: ActionBody): NamedFlowClassification {
  const namedFlows = new Map(
    body.flows.flatMap(flow => flow.id === undefined ? [] : [[flow.id, flow] as const]),
  );
  const namedSuccessions = body.successions
    .map((succession, index) => ({ succession, index }))
    .filter(({ succession }) => namedFlows.has(succession.to));
  const groups = Map.groupBy(namedSuccessions, ({ succession }) => succession.to);
  const controllers = new Map([...groups].map(([id, entries]) => [id, entries.at(-1)!.succession]));
  const ordinarySuccessions = body.successions.filter(succession => !namedFlows.has(succession.to));
  const duplicateControllerIndexes = new Set(namedSuccessions
    .filter(({ succession, index }) => groups.get(succession.to)![0]!.index !== index)
    .map(({ index }) => index));

  return {
    namedFlows,
    controllers,
    ordinarySuccessions,
    duplicateControllerIndexes,
  };
}
