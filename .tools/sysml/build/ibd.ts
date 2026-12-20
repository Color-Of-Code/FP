/**
 * Build the graph model for an Internal Block Diagram.
 *
 * Resolves connection endpoints and turns parts, block ports, notes, and
 * connections into layout-ready nodes and edges.
 */

import {
  type PartDef, type PartUsage, type DiagramMeta, type GNode, type GEdge, type PortUsage,
  PIN_SZ,
} from "../types.ts";
import type { LaneSpec } from "../layout/types.ts";
import { assignActionPins } from "./pins.ts";
import { buildLaneSpecs, buildNodeMap, buildNotes, pinLabelOverrides, withNodeDimensions } from "./graph.ts";
import { assertValidGraph } from "./validate.ts";
import { displayName, featureChain } from "../model/names.ts";

interface Endpoint {
  node: string;
  pin?: string;
}

const BOUNDARY_PREFIX = "port:";
export const boundaryPortNodeId = (id: string): string => BOUNDARY_PREFIX + id;

export function structureLabel(node: PartUsage | PortUsage): string {
  const name = displayName(node.id);
  const type = node.typeLabel ?? (node.type === undefined ? undefined : displayName(node.type));
  return node.label ?? (type === undefined ? name : `${name} : ${type}`);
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
  assertValidGraph(partDef);
  const inPorts = partDef.ports.filter(p => p.direction === "in" || p.direction === "inout");
  const outPorts = partDef.ports.filter(p => p.direction === "out");
  const boundaryIds = new Set(partDef.ports.map(p => p.id));
  const nodeIdOf = (id: string): string => boundaryIds.has(id) ? boundaryPortNodeId(id) : id;
  const resolveEndpoint = (path: string): Endpoint => {
    const [id = path, pin] = featureChain(path);
    return { node: id, pin };
  };

  const partNodes: GNode[] = partDef.parts.map(p => {
    const role = diagram.shows[p.id] ?? "type";
    const hasPorts = p.ports.length > 0;
    const base: GNode = {
      id: p.id, label: structureLabel(p), stereotype: undefined,
      kind: role === "function" || hasPorts ? "action" : "object",
      isHof: role === "hof",
      tooltip: diagram.tooltips[p.id],
      x: 0, y: 0, w: 0, h: 0,
      inPins: p.ports.filter(q => q.direction !== "out").map(q => q.id),
      outPins: p.ports.filter(q => q.direction === "out").map(q => q.id),
      pinLabels: pinLabelOverrides(p.ports),
    };
    return withNodeDimensions(base);
  });
  const portNodes: GNode[] = partDef.ports.map(p => ({
    id: boundaryPortNodeId(p.id), label: "", kind: "object", isHof: false,
    boundaryPort: p.direction === "out" ? "out" : "in",
    x: 0, y: 0, w: PIN_SZ, h: PIN_SZ,
    inPins: [], outPins: [],
  }));
  const { noteNodes, noteEdges } = buildNotes(
    partDef.notes.map(note => ({ ...note, target: nodeIdOf(note.target) })),
    diagram.tooltips,
  );

  const nodes = [...partNodes, ...portNodes, ...noteNodes];
  const nodeMap = buildNodeMap(nodes);
  const connectionEdges: GEdge[] = partDef.connections.map(connection => {
    const src = resolveEndpoint(connection.from);
    const dst = resolveEndpoint(connection.to);
    const srcRole = diagram.shows[src.node] ?? "type";
    const isHof = (connection.via?.toLowerCase().includes("hof") ?? false) || srcRole === "hof";
    return {
      kind: "objectFlow", from: nodeIdOf(src.node), to: nodeIdOf(dst.node), label: connection.label, isHof,
      ...(src.pin === undefined ? {} : { srcPin: src.pin }),
      ...(dst.pin === undefined ? {} : { dstPin: dst.pin }),
    };
  });
  const edges = [...connectionEdges, ...noteEdges];
  const pinnedEdges = assignActionPins(edges, nodeMap);
  const lanes = buildLaneSpecs(partDef.lanes, diagram.alignLaneColumns);

  return { nodes, edges: pinnedEdges, lanes, inPorts, outPorts };
}
