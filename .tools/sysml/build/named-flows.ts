import type { ActionBody, FlowUsage, SuccessionUsage } from "../model/ast.ts";

export interface NamedFlowClassification {
  readonly namedFlows: ReadonlyMap<string, FlowUsage>;
  readonly controllers: ReadonlyMap<string, SuccessionUsage>;
  readonly ordinarySuccessions: readonly SuccessionUsage[];
  readonly duplicateControllers: readonly string[];
  readonly duplicateControllerIndexes: ReadonlySet<number>;
}

export function classifyNamedFlows(body: ActionBody): NamedFlowClassification {
  const namedFlows = new Map(
    body.flows.flatMap(flow => flow.id === undefined ? [] : [[flow.id, flow] as const]),
  );
  const controllers = new Map<string, SuccessionUsage>();
  const ordinarySuccessions: SuccessionUsage[] = [];
  const duplicateControllers: string[] = [];
  const duplicateControllerIndexes = new Set<number>();

  body.successions.forEach((succession, index) => {
    if (!namedFlows.has(succession.to)) {
      ordinarySuccessions.push(succession);
      return;
    }
    if (controllers.has(succession.to) && !duplicateControllers.includes(succession.to)) {
      duplicateControllers.push(succession.to);
    }
    if (controllers.has(succession.to)) duplicateControllerIndexes.add(index);
    controllers.set(succession.to, succession);
  });

  return {
    namedFlows,
    controllers,
    ordinarySuccessions,
    duplicateControllers,
    duplicateControllerIndexes,
  };
}
