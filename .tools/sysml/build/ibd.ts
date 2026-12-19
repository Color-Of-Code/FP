/**
 * Build the graph model for an Internal Block Diagram.
 *
 * Resolves connection endpoints and turns parts, block ports, notes, and
 * connections into layout-ready nodes and edges.
 */

import {
  type PartDef, type DiagramMeta, type GNode, type GEdge, type PortUsage,
  PIN_SZ, nodeDims,
} from "../types.ts";
import type { LaneSpec } from "../layout/types.ts";
import { assignActionPins } from "./pins.ts";
import { buildNodeMap, buildNotes } from "./graph.ts";

interface Endpoint {
  node: string;
  pin?: string;
}

const BOUNDARY_PREFIX = "port:";
export const boundaryPortNodeId = (id: string): string => BOUNDARY_PREFIX + id;

function resolveEndpoint(path: string, partDef: PartDef): Endpoint {
  const [head = path, pin] = path.split(".");
  if (pin === undefined) return { node: head };
  const part = partDef.parts.find(p => p.id === head);
  if (!part?.ports.some(q => q.id === pin)) {
    throw new Error(`IBD ${partDef.name}: unknown port '${path}'`);
  }
  return { node: head, pin };
}

export interface BuiltIbdGraph {
  nodes: GNode[];
  edges: GEdge[];
  lanes: LaneSpec[];
  inPorts: PortUsage[];
  outPorts: PortUsage[];
}

/** Build the layout inputs for one IBD. */
export function buildIbdGraph(partDef: PartDef, diagram: DiagramMeta): BuiltIbdGraph {
  const inPorts = partDef.ports.filter(p => p.direction === "in" || p.direction === "inout");
  const outPorts = partDef.ports.filter(p => p.direction === "out");
  const boundaryIds = new Set(partDef.ports.map(p => p.id));

  const partNodes: GNode[] = partDef.parts.map(p => {
    const role = diagram.shows[p.id] ?? "type";
    const hasPorts = p.ports.length > 0;
    const base: GNode = {
      id: p.id, label: `${p.id} : ${p.type}`, stereotype: undefined,
      kind: role === "function" || hasPorts ? "action" : "object",
      isHof: role === "hof",
      tooltip: diagram.tooltips[p.id],
      x: 0, y: 0, w: 0, h: 0,
      inPins: p.ports.filter(q => q.direction !== "out").map(q => q.id),
      outPins: p.ports.filter(q => q.direction === "out").map(q => q.id),
    };
    const [w, h] = nodeDims(base);
    return { ...base, w, h };
  });
  const portNodes: GNode[] = partDef.ports.map(p => ({
    id: boundaryPortNodeId(p.id), label: "", kind: "object", isHof: false,
    boundaryPort: p.direction === "out" ? "out" : "in",
    x: 0, y: 0, w: PIN_SZ, h: PIN_SZ,
    inPins: [], outPins: [],
  }));
  const { noteNodes, noteEdgesOf } = buildNotes(partDef.notes, diagram.tooltips);

  const nodes = [...partNodes, ...portNodes, ...noteNodes];
  const nodeMap = buildNodeMap(nodes);
  const nodeIdOf = (endpoint: Endpoint): string =>
    endpoint.pin === undefined && boundaryIds.has(endpoint.node) && !nodeMap.has(endpoint.node)
      ? boundaryPortNodeId(endpoint.node)
      : endpoint.node;
  const connectionEdges: GEdge[] = partDef.connections.map(connection => {
    const src = resolveEndpoint(connection.from, partDef);
    const dst = resolveEndpoint(connection.to, partDef);
    const srcRole = diagram.shows[src.node] ?? "type";
    const isHof = (connection.via?.toLowerCase().includes("hof") ?? false) || srcRole === "hof";
    return {
      kind: "objectFlow", from: nodeIdOf(src), to: nodeIdOf(dst), label: connection.label, isHof,
      ...(src.pin === undefined ? {} : { srcPin: src.pin }),
      ...(dst.pin === undefined ? {} : { dstPin: dst.pin }),
    };
  });
  const edges = [...connectionEdges, ...noteEdgesOf(nodeMap)];
  const pinnedEdges = assignActionPins(edges, nodeMap);
  const lanes: LaneSpec[] = (partDef.lanes ?? []).map(lane => ({
    id: lane.id, label: lane.label, members: lane.members,
    memberOrders: diagram.alignLaneColumns ? lane.memberOrders ?? lane.members.map((_, i) => i) : undefined,
  }));

  return { nodes, edges: pinnedEdges, lanes, inPorts, outPorts };
}
