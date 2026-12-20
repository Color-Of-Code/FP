/**
 * Build the graph model for an activity diagram.
 *
 * Converts activity AST objects into layout-ready nodes, edges, and lanes.
 */

import {
  type ActivityDef, type DiagramMeta, type GNode, type GEdge, type PackageDecl,
  ACTION_W, ACTION_H, DECISION_SZ,
} from "../types.ts";
import {
  ambiguousActionTypeMessage,
  resolveActionType,
} from "../model/resolve.ts";
import type { LaneSpec } from "../layout/types.ts";
import { assignActionPins } from "./pins.ts";
import { buildLaneSpecs, buildNodeMap, buildNotes, pinLabelOverrides, withNodeDimensions } from "./graph.ts";
import { assertValidGraph } from "./validate.ts";
import { displayName } from "../model/names.ts";

// ── Node builders (one per AST kind) ──────────────────────────────────────

const buildActionNode = (
  packages: readonly PackageDecl[],
  localPackageName: string,
  diagram: DiagramMeta,
  hideInPinLabels: boolean,
) => (a: ActivityDef["actions"][number]): GNode => {
  const resolution = resolveActionType({ packages, localPackageName }, a.id, a.type);
  if (resolution._tag === "Left") {
    throw new Error(ambiguousActionTypeMessage(resolution.left));
  }
  const actionDef = resolution.right.kind === "resolved"
    ? resolution.right.match.definition
    : undefined;
  const pinIds  = (dir: "in" | "out") =>
    actionDef ? actionDef.pins.filter(p => p.direction === dir).map(p => p.id) : [];
  return {
    id: a.id, label: a.label ?? displayName(a.id), stereotype: a.typeLabel ?? a.type,
    kind: "action", isHof: false,
    hideInPinLabels,
    tooltip: diagram.tooltips[a.id],
    x: 0, y: 0, w: ACTION_W, h: ACTION_H,
    inPins: pinIds("in"), outPins: pinIds("out"),
    pinLabels: pinLabelOverrides(actionDef?.pins ?? []),
  };
};

const buildObjectNode = (diagram: DiagramMeta) =>
  (o: ActivityDef["objects"][number]): GNode => {
    const role: GNode = {
      id: o.id, label: o.label ?? o.value ?? o.typeLabel ?? displayName(o.type ?? o.id),
      kind: "object", isHof: (diagram.shows[o.id] ?? "type") === "hof",
      tooltip: diagram.tooltips[o.id],
      x: 0, y: 0, w: 0, h: 0,
      inPins: [], outPins: [],
    };
    return withNodeDimensions(role);
  };

const buildDiamondNode = (kind: "decision" | "merge", diagram: DiagramMeta) =>
  (d: { id: string; label?: string }): GNode => ({
    id: d.id, label: d.label ?? "",
    kind, isHof: false,
    tooltip: diagram.tooltips[d.id],
    x: 0, y: 0, w: DECISION_SZ, h: DECISION_SZ,
    inPins: [], outPins: [],
  });

// ── Edge builders ─────────────────────────────────────────────────────────

const buildFlowEdge = (nodeMap: ReadonlyMap<string, GNode>) =>
  (f: ActivityDef["flows"][number]): GEdge => ({
    kind: "objectFlow",
    from: f.from, to: f.to, label: f.label,
    isHof: nodeMap.get(f.from)!.isHof,
  });

const buildSuccEdge = (s: ActivityDef["successions"][number]): GEdge => ({
  kind: "controlFlow", from: s.from, to: s.to,
});

export interface BuiltActivityGraph {
  nodes: GNode[];
  edges: GEdge[];
  lanes: LaneSpec[];
}

/** Build the layout inputs for one activity diagram. */
export function buildActivityGraph(
  actDef: ActivityDef,
  diagram: DiagramMeta,
  packages: readonly PackageDecl[],
  localPackageName: string,
): BuiltActivityGraph {
  assertValidGraph(actDef);
  const hideInPinLabels = actDef.lanes.length > 0;

  // ── Nodes ──────────────────────────────────────────────────────────────
  const actionNodes   = actDef.actions.map(buildActionNode(packages, localPackageName, diagram, hideInPinLabels));
  const objectNodes   = actDef.objects.map(buildObjectNode(diagram));
  const decisionNodes = actDef.decisions.map(buildDiamondNode("decision", diagram));
  const mergeNodes    = actDef.merges.map(buildDiamondNode("merge", diagram));
  const { noteNodes, noteEdges } = buildNotes(actDef.notes, diagram.tooltips);

  const nodes   = [...actionNodes, ...objectNodes, ...decisionNodes, ...mergeNodes, ...noteNodes];
  const nodeMap = buildNodeMap(nodes);

  // ── Edges ──────────────────────────────────────────────────────────────
  const flowEdges = actDef.flows.map(buildFlowEdge(nodeMap));
  const succEdges = actDef.successions.map(buildSuccEdge);
  const edges     = [...flowEdges, ...succEdges, ...noteEdges];

  // Match each object-flow edge to a named pin on action endpoints.
  const pinnedEdges = assignActionPins(edges, nodeMap);

  // ── Lanes (swimlane decoration) ─────────────────────────────────────────
  const laneSpecs = buildLaneSpecs(actDef.lanes, diagram.alignLaneColumns);

  return { nodes, edges: pinnedEdges, lanes: laneSpecs };
}
