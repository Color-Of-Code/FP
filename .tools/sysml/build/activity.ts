/**
 * Build the graph model for an activity diagram.
 *
 * Converts activity AST objects into layout-ready nodes, edges, and lanes.
 */

import {
  type ActivityDef, type ActionDef, type DiagramMeta, type GNode, type GEdge,
  ACTION_W, ACTION_H, DECISION_SZ,
  nodeDims,
} from "../types.ts";
import type { LaneSpec } from "../layout/types.ts";
import { assignActionPins } from "./pins.ts";
import { buildNodeMap, buildNotes, filterEdges } from "./graph.ts";
import { pipe, A } from "../lib/fp.ts";

// ── Node builders (one per AST kind) ──────────────────────────────────────

const buildActionNode = (
  actionDefs: Map<string, ActionDef>,
  diagram: DiagramMeta,
  hideInPinLabels: boolean,
) => (a: ActivityDef["actions"][number]): GNode => {
  const ad      = actionDefs.get(a.type);
  const pinIds  = (dir: "in" | "out") =>
    ad ? ad.pins.filter(p => p.direction === dir).map(p => p.id) : [];
  return {
    id: a.id, label: a.id, stereotype: a.type,
    kind: "action", isHof: false,
    hideInPinLabels,
    tooltip: diagram.tooltips[a.id],
    x: 0, y: 0, w: ACTION_W, h: ACTION_H,
    inPins: pinIds("in"), outPins: pinIds("out"),
  };
};

const buildObjectNode = (diagram: DiagramMeta) =>
  (o: ActivityDef["objects"][number]): GNode => {
    const role: GNode = {
      id: o.id, label: o.type ?? o.id,
      kind: "object", isHof: (diagram.shows[o.id] ?? "type") === "hof",
      tooltip: diagram.tooltips[o.id],
      x: 0, y: 0, w: 0, h: 0,
      inPins: [], outPins: [],
    };
    const [w, h] = nodeDims(role);
    return { ...role, w, h };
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
    from: f.from, to: f.to, label: f.label,
    isHof: nodeMap.get(f.from)!.isHof, isObjectFlow: true,
  });

const buildSuccEdge = (s: ActivityDef["successions"][number]): GEdge => ({
  from: s.from, to: s.to, label: undefined, isHof: false, isObjectFlow: false,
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
  actionDefs: Map<string, ActionDef>,
): BuiltActivityGraph {
  const hideInPinLabels = actDef.lanes.length > 0;

  // ── Nodes ──────────────────────────────────────────────────────────────
  const actionNodes   = actDef.actions.map(buildActionNode(actionDefs, diagram, hideInPinLabels));
  const objectNodes   = actDef.objects.map(buildObjectNode(diagram));
  const decisionNodes = actDef.decisions.map(buildDiamondNode("decision", diagram));
  const mergeNodes    = actDef.merges.map(buildDiamondNode("merge", diagram));
  const { noteNodes, noteEdgesOf } = buildNotes(actDef.notes, diagram.tooltips);

  const nodes   = [...actionNodes, ...objectNodes, ...decisionNodes, ...mergeNodes, ...noteNodes];
  const nodeMap = buildNodeMap(nodes);

  // ── Edges ──────────────────────────────────────────────────────────────
  const flowEdges = pipe(actDef.flows,       filterEdges(nodeMap), A.map(buildFlowEdge(nodeMap)));
  const succEdges = pipe(actDef.successions, filterEdges(nodeMap), A.map(buildSuccEdge));
  const noteEdges = noteEdgesOf(nodeMap);
  const edges     = [...flowEdges, ...succEdges, ...noteEdges];

  // Match each object-flow edge to a named pin on action endpoints.
  const pinnedEdges = assignActionPins(edges, nodeMap);

  // ── Lanes (swimlane decoration) ─────────────────────────────────────────
  const laneSpecs: LaneSpec[] = actDef.lanes.map(l => ({
    id: l.id, label: l.label, members: l.members,
    memberOrders: diagram.alignLaneColumns ? l.memberOrders ?? l.members.map((_, i) => i) : undefined,
  }));

  return { nodes, edges: pinnedEdges, lanes: laneSpecs };
}
