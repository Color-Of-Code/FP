import ElkBundle from "elkjs/lib/elk.bundled.js";
import type { ElkExtendedEdge, ElkNode, ElkPoint, ElkPort } from "elkjs";
import { indexBy, O } from "../lib/fp.ts";
import { anchor, oppositeSide, SIDE_TANGENT, type CenteredBox, type Size } from "../lib/geometry.ts";
import {
  clockwisePinIndexes, directedPinSlots, FLOW_SIDES, pinKey, pinPlacementForSlot,
  type FlowSides, type PinSlot,
} from "./pin-geometry.ts";
import {
  isControlFlow, isControlNode, isNoteAttachment, isObjectFlow, PIN_SZ, EDGE_EDGE, EDGE_LABEL, EDGE_LABEL_CHAR_W, EDGE_LABEL_PAD,
  EDGE_NODE, EDGE_NODE_BETWEEN_LAYERS, NODE_NODE, NODE_NODE_BETWEEN_LAYERS, PIN_PIN,
  defaultPinSide, type GNode, type GEdge, type PinPlacement, type PinSides, type Side,
} from "../types.ts";
import { nodeDimensions } from "../model/measurement.ts";
import { resolveCrossLaneEndpoints, type LayoutContext } from "./context.ts";
import type { PlacementCandidate, RoutedEdge } from "./types.ts";

const ELK_SIDE: Readonly<Record<Side, string>> = {
  UP: "NORTH", DOWN: "SOUTH", LEFT: "WEST", RIGHT: "EAST",
};
const EDGE_LABEL_H = 14;
const LANE_TOP = 14;
const LANE_ROW = 74;

const portIdOf = (nodeId: string, side: "in" | "out", pin: string): string =>
  `${nodeId}__${side}__${pin}`;

const elkEdgeId = (index: number): string => `e${index}`;

const controlPortIdOf = (nodeId: string, edgeIndex: number): string =>
  `${nodeId}__ctl${edgeIndex}`;

const decisionPortIdOf = (nodeId: string, role: "in" | "outFwd" | "outAlt", i: number): string =>
  `${nodeId}__d__${role}__${i}`;

const objectPortIdOf = (nodeId: string, side: string): string =>
  `${nodeId}__obj__${side}`;

export const localBox = ({ w, h }: Size): CenteredBox => ({
  x: w / 2,
  y: h / 2,
  w,
  h,
});

export function toElkPinPosition(
  size: Size,
  placement: { readonly side: Side; readonly offset: number },
): { readonly x: number; readonly y: number } {
  const [x, y] = anchor(localBox(size), placement.side, placement.offset);
  return { x: x - PIN_SZ / 2, y: y - PIN_SZ / 2 };
}

export function fromElkPinPosition(
  size: Size,
  side: Side,
  position: { readonly x: number; readonly y: number },
): { readonly side: Side; readonly offset: number } {
  const [tx] = SIDE_TANGENT[side];
  const centerX = position.x + PIN_SZ / 2;
  const centerY = position.y + PIN_SZ / 2;
  return {
    side,
    offset: tx === 1 ? centerX - size.w / 2 : centerY - size.h / 2,
  };
}

export function fromElkNodePosition(
  size: Size,
  position: { readonly x: number; readonly y: number },
): { readonly x: number; readonly y: number } {
  return { x: position.x + size.w / 2, y: position.y + size.h / 2 };
}

function isTerminalSink(n: GNode, ctx: LayoutContext): boolean {
  return (n.kind === "object" || n.kind === "final") &&
    ctx.hasIncoming.has(n.id) && !ctx.hasOutgoing.has(n.id);
}

function isInitialSource(n: GNode, ctx: LayoutContext): boolean {
  return (n.kind === "object" || n.kind === "initial") &&
    !n.isHof && ctx.hasOutgoing.has(n.id) && !ctx.hasIncoming.has(n.id);
}

const nodeAttrs = ({ id, w, h }: GNode): Pick<ElkNode, "id" | "width" | "height"> =>
  ({ id, width: w, height: h });

export function controlChild(n: GNode, ports: readonly ElkPort[]): ElkNode {
  return {
    ...nodeAttrs(n),
    ports: [...ports],
    layoutOptions: { "portConstraints": "FIXED_POS" },
  };
}

export interface ElkObjectPort {
  readonly portId: string;
  readonly side: Side;
}

export function blockChild(
  n: GNode,
  ctx: LayoutContext,
  objectPorts: readonly ElkObjectPort[] = [],
): ElkNode {
  const isLast = isTerminalSink(n, ctx);
  const isFirst = isInitialSource(n, ctx);
  const baseLayout = {
    ...(isLast ? { "elk.layered.layering.layerConstraint": "LAST" } : {}),
    ...(isFirst ? { "elk.layered.layering.layerConstraint": "FIRST" } : {}),
  };
  const hasPorts = objectPorts.length > 0;
  return {
    ...nodeAttrs(n),
    ...(Object.keys(baseLayout).length > 0 || hasPorts
      ? { layoutOptions: { ...baseLayout, ...(hasPorts ? { "portConstraints": "FIXED_SIDE" } : {}) } }
      : {}),
    ...(hasPorts
      ? { ports: objectPorts.map(p => ({
          id: p.portId, width: 1, height: 1,
          layoutOptions: { "port.side": ELK_SIDE[p.side] },
        })) }
      : {}),
  };
}

export function actionChild(
  n: GNode,
  edges: readonly GEdge[],
  ctx: LayoutContext,
  flowSides: FlowSides,
): ElkNode {
  const slots = directedPinSlots(n, ctx.rankdir);
  const clockwiseIndexes = clockwisePinIndexes(slots);
  const crossSide = ctx.rankdir === "TB" ? flowSides.nextLane : flowSides.previousLane;
  const { dataIn, dataOut, controlIndexes } = actionIncidentEdges(n.id, ctx);
  const controlSide = (edge: GEdge): Side => edge.from === n.id
    ? (dataOut ? crossSide : flowSides.output)
    : (dataIn ? crossSide : flowSides.input);
  const box = localBox(n);
  const position = ({ side, index, total }: PinSlot) => {
    if (n.pinGap === undefined) return {};
    const placement = pinPlacementForSlot(side, index, total, box, n.pinGap);
    return toElkPinPosition(n, placement);
  };
  return {
    ...nodeAttrs(n),
    ports: [...controlIndexes.map((edgeIndex, k): ElkPort => ({
      id: controlPortIdOf(n.id, edgeIndex),
      width: 0,
      height: 0,
      layoutOptions: {
        "port.index": String(slots.length + k),
        "port.side": ELK_SIDE[controlSide(edges[edgeIndex]!)],
      },
    })), ...slots.map(slot => ({
      id: portIdOf(n.id, slot.direction, slot.pin),
      width: PIN_SZ,
      height: PIN_SZ,
      ...position(slot),
      layoutOptions: {
        "port.borderOffset": String(-PIN_SZ / 2),
        "port.index": String(clockwiseIndexes.get(pinKey(slot.direction, slot.pin))),
        "port.side": ELK_SIDE[slot.side],
      },
    }))],
    layoutOptions: {
      "elk.portAlignment.default": "CENTER",
      "elk.spacing.portPort": String(PIN_PIN),
      "portConstraints": n.pinGap === undefined ? "FIXED_ORDER" : "FIXED_POS",
    },
  };
}

export function elkChild(
  n: GNode,
  edges: readonly GEdge[],
  ctx: LayoutContext,
  controlPorts: ReadonlyMap<string, ControlNodePorts>,
  objectPorts: ReadonlyMap<string, readonly ElkObjectPort[]>,
  flowSides: FlowSides,
): ElkNode {
  if (isControlNode(n)) {
    return controlChild(n, controlPorts.get(n.id)?.ports ?? []);
  }
  if (n.kind !== "action") {
    return blockChild(n, ctx, objectPorts.get(n.id));
  }
  return actionChild(n, edges, ctx, flowSides);
}

interface ElkGraphInput {
  graph: ElkNode;
  /** The input nodes with the side of every action pin resolved. */
  nodes: GNode[];
}

interface LaneConnection {
  readonly kind: "input" | "output";
  readonly index: number;
  readonly source: GNode;
  readonly target: GNode;
  readonly sourceSide: Side;
  readonly targetSide: Side;
  readonly pin: string;
}

interface PinSideAssignment {
  readonly nodeId: string;
  readonly pin: string;
  readonly side: Side;
}

function pinSidePatches(assignments: readonly PinSideAssignment[]): ReadonlyMap<string, Readonly<PinSides>> {
  const byNode = Map.groupBy(assignments, assignment => assignment.nodeId);
  return new Map([...byNode].map(([nodeId, pins]) => [
    nodeId, Object.fromEntries(pins.map(({ pin, side }) => [pin, side])),
  ]));
}

interface CrossLanePortPlan {
  readonly inputPinSides: ReadonlyMap<string, Readonly<PinSides>>;
  readonly outputPinSides: ReadonlyMap<string, Readonly<PinSides>>;
  readonly objectSources: ReadonlyMap<number, string>;
  readonly objectPorts: ReadonlyMap<string, readonly ElkObjectPort[]>;
}

function resolveCrossLanePorts(
  edges: readonly GEdge[],
  ctx: LayoutContext,
  flowSides: FlowSides,
): CrossLanePortPlan {
  const { nodeIndex, useLanes } = ctx;
  const resolveEndpoints = resolveCrossLaneEndpoints(nodeIndex, ctx.laneRankOf);
  const connections = useLanes ? edges.flatMap((edge, index): LaneConnection[] => {
    if (!isObjectFlow(edge)) return [];
    const endpoints = resolveEndpoints(edge);
    if (O.isNone(endpoints)) return [];
    const { source, target, sourceRank, targetRank } = endpoints.value;
    const sourceSide = sourceRank < targetRank ? flowSides.nextLane : flowSides.previousLane;
    const connection = { index, source, target, sourceSide, targetSide: oppositeSide(sourceSide) };
    if ((source.kind === "object" || source.kind === "decision") && target.kind === "action" && edge.dstPin) {
      return [{ ...connection, kind: "input", pin: edge.dstPin }];
    }
    const column = ctx.laneColumnOf.get(source.id);
    if (source.kind === "action" && target.kind === "object" && edge.srcPin
      && column !== undefined && column === ctx.laneColumnOf.get(target.id)) {
      return [{ ...connection, kind: "output", pin: edge.srcPin }];
    }
    return [];
  }) : [];
  const inputs = connections.filter(connection => connection.kind === "input");
  const outputs = connections.filter(connection => connection.kind === "output");
  const objectAssignments = inputs.filter(({ source }) => source.kind === "object")
    .map(({ index, source, sourceSide }) => ({
      index, nodeId: source.id, side: sourceSide, portId: objectPortIdOf(source.id, ELK_SIDE[sourceSide]),
    }));
  const objectPortsByNode = Map.groupBy(objectAssignments, assignment => assignment.nodeId);

  return {
    inputPinSides: pinSidePatches(inputs.map(({ target, pin, targetSide }) => ({
      nodeId: target.id, pin, side: targetSide,
    }))),
    outputPinSides: pinSidePatches(outputs.map(({ source, pin, sourceSide }) => ({
      nodeId: source.id, pin, side: sourceSide,
    }))),
    objectSources: new Map(objectAssignments.map(({ index, portId }) => [index, portId])),
    objectPorts: new Map([...objectPortsByNode].map(([nodeId, assignments]) => [
      nodeId, [...new Map(assignments.map(({ side, portId }) => [portId, { side, portId }])).values()],
    ])),
  };
}

function resolveActionNodes(
  nodes: readonly GNode[],
  ctx: LayoutContext,
  minWidths: ReadonlyMap<string, number>,
  inputPinSides: ReadonlyMap<string, Readonly<PinSides>>,
  outputPinSides: ReadonlyMap<string, Readonly<PinSides>>,
): GNode[] {
  const sidesOf = (
    pins: readonly string[],
    given: Readonly<PinSides> | undefined,
    patch: Readonly<PinSides> | undefined,
    direction: "in" | "out",
  ): PinSides =>
    Object.fromEntries(pins.map(pin => [
      pin,
      patch?.[pin] ?? given?.[pin] ?? defaultPinSide(direction, ctx.rankdir),
    ]));
  return nodes.map(node => {
    if (node.kind !== "action") return node;
    const resolved = {
      ...node,
      inPinSides: sidesOf(node.inPins, node.inPinSides, inputPinSides.get(node.id), "in"),
      outPinSides: sidesOf(node.outPins, node.outPinSides, outputPinSides.get(node.id), "out"),
    };
    const [w, h] = nodeDimensions(resolved, ctx.rankdir);
    return { ...resolved, w: Math.max(w, minWidths.get(node.id) ?? 0), h };
  });
}

/** ELK options for the root graph, in alphabetical order. */
export function buildRootLayoutOptions(
  direction: string,
  useLanes: boolean,
  joinComponents = false,
): Record<string, string> {
  const base: Record<string, string> = {
    "elk.algorithm":                                     "layered",
    "elk.direction":                                     direction,
    "elk.edgeLabels.inline":                             "false",
    "elk.edgeLabels.placement":                          "CENTER",
    "elk.edgeRouting":                                   "ORTHOGONAL",
    "elk.layered.crossingMinimization.semiInteractive":  "true",
    "elk.layered.edgeLabels.sideSelection":              "ALWAYS_DOWN",
    "elk.layered.mergeEdges":                            "true",
    "elk.layered.nodePlacement.strategy":                "NETWORK_SIMPLEX",
    "elk.layered.spacing.edgeNodeBetweenLayers":         String(EDGE_NODE_BETWEEN_LAYERS),
    "elk.layered.spacing.nodeNodeBetweenLayers":         String(NODE_NODE_BETWEEN_LAYERS),
    "elk.padding":                                       "[top=12,left=30,bottom=12,right=30]",
    ...(joinComponents ? { "elk.separateConnectedComponents": "false" } : {}),
    "elk.spacing.edgeEdge":                              String(EDGE_EDGE),
    "elk.spacing.edgeLabel":                             String(EDGE_LABEL),
    "elk.spacing.edgeNode":                              String(EDGE_NODE),
    "elk.spacing.nodeNode":                              String(NODE_NODE),
  };
  return useLanes
    ? {
        ...base,
        "elk.edgeLabels.inline":                     "true",
        "elk.layered.mergeEdges":                    "false",
        "elk.layered.nodePlacement.strategy":        "INTERACTIVE",
        "elk.layered.spacing.nodeNodeBetweenLayers": String(Math.max(34, Math.floor(NODE_NODE_BETWEEN_LAYERS * 0.6))),
      }
    : base;
}

/**
 * True when the graph splits into several chains of similar depth (longest paths differ by at most
 * one node) and no isolated nodes. Such chains read as parallel rows, so ELK lays them out on shared
 * layers instead of packing each component separately with its own column offsets.
 */
export function parallelComponents(nodes: readonly GNode[], edges: readonly GEdge[]): boolean {
  const ids = new Set(nodes.map(n => n.id));
  const links = edges.filter(e => e.from !== e.to && ids.has(e.from) && ids.has(e.to));
  const valueOf = (values: ReadonlyMap<string, number>, id: string) => values.get(id) ?? 0;
  /* eslint-disable functional/immutable-data -- local relaxation maps avoid copying on every graph edge */
  const component = new Map(nodes.map((n, i) => [n.id, i]));
  nodes.some(() => {
    const changed = links.reduce((didChange, e) => {
      const low = Math.min(valueOf(component, e.from), valueOf(component, e.to));
      const changedFrom = valueOf(component, e.from) !== low;
      const changedTo = valueOf(component, e.to) !== low;
      if (changedFrom) component.set(e.from, low);
      if (changedTo) component.set(e.to, low);
      return didChange || changedFrom || changedTo;
    }, false);
    return !changed;
  });
  const groups = Map.groupBy(nodes, node => valueOf(component, node.id));
  if (groups.size < 2 || [...groups.values()].some(group => group.length === 1)) return false;

  const depth = new Map(nodes.map(n => [n.id, 1]));
  nodes.some(() => {
    const changed = links.reduce((didChange, e) => {
      const current = valueOf(depth, e.to);
      const next = Math.min(nodes.length, Math.max(current, valueOf(depth, e.from) + 1));
      if (next === current) return didChange;
      depth.set(e.to, next);
      return true;
    }, false);
    return !changed;
  });
  /* eslint-enable functional/immutable-data */
  const componentDepths = [...groups.values()].map(group =>
    Math.max(...group.map(node => valueOf(depth, node.id))));
  return Math.max(...componentDepths) - Math.min(...componentDepths) <= 1;
}

export interface ControlNodePorts {
  readonly ports: readonly ElkPort[];
  readonly sourcePorts: ReadonlyMap<number, string>;
  readonly targetPorts: ReadonlyMap<number, string>;
}

export interface ActionIncidentEdges {
  readonly dataIn: boolean;
  readonly dataOut: boolean;
  readonly controlIndexes: readonly number[];
}

export function actionIncidentEdges(nodeId: string, ctx: LayoutContext): ActionIncidentEdges {
  const incoming = ctx.incomingEdges.get(nodeId) ?? [];
  const outgoing = ctx.outgoingEdges.get(nodeId) ?? [];
  const controlIndexes = [...new Set(
    [...incoming, ...outgoing]
      .filter(({ edge }) => isControlFlow(edge))
      .map(({ index }) => index),
  )].sort((a, b) => a - b);
  return {
    dataIn: incoming.some(({ edge }) => isObjectFlow(edge)),
    dataOut: outgoing.some(({ edge }) => isObjectFlow(edge)),
    controlIndexes,
  };
}

interface PortAssignment {
  readonly edgeIndex: number;
  readonly portId: string;
  readonly side: Side;
}

export function controlNodePorts(
  node: GNode,
  incoming: readonly { edge: GEdge; index: number }[],
  outgoing: readonly { edge: GEdge; index: number }[],
  mergeIds: ReadonlySet<string>,
  inSide: Side,
  outSide: Side,
  altSide: Side,
): ControlNodePorts {
  const box = localBox(node);
  const vertexPort = (id: string, side: Side): ElkPort => {
    const elkSide = ELK_SIDE[side];
    const [x, y] = anchor(box, side);
    return { id, x, y, width: 0, height: 0, layoutOptions: { "port.side": elkSide } };
  };
  const targetAssignments: PortAssignment[] = incoming.map(({ index }, i) => ({
    edgeIndex: index,
    portId: node.kind === "merge"
      ? decisionPortIdOf(node.id, "in", 0)
      : decisionPortIdOf(node.id, "in", i),
    side: inSide,
  }));
  const sourceAssignments: PortAssignment[] = outgoing.map(({ edge, index }, i) => {
    const side = node.kind === "decision" && mergeIds.has(edge.to) ? altSide : outSide;
    const role = side === outSide ? "outFwd" : "outAlt";
    return {
      edgeIndex: index,
      portId: decisionPortIdOf(node.id, role, i),
      side,
    };
  });
  const assignments = [...targetAssignments, ...sourceAssignments];
  const ports = [...new Map(assignments.map(assignment => [
    assignment.portId,
    vertexPort(assignment.portId, assignment.side),
  ])).values()];
  const targetPorts = new Map(targetAssignments.map(({ edgeIndex, portId }) =>
    [edgeIndex, portId]));
  const sourcePorts = new Map(sourceAssignments.map(({ edgeIndex, portId }) =>
    [edgeIndex, portId]));
  return { ports, sourcePorts, targetPorts };
}

interface EndpointPorts {
  readonly controlSources: ReadonlyMap<number, string>;
  readonly controlTargets: ReadonlyMap<number, string>;
  readonly objectSources: ReadonlyMap<number, string>;
}

interface ElkEndpointInput {
  readonly edge: GEdge;
  readonly index: number;
  readonly source: GNode;
  readonly target: GNode;
  readonly ports: EndpointPorts;
}

export function elkEndpointIds({
  edge, index, source, target, ports,
}: ElkEndpointInput): readonly [string, string] {
  const sourceId = ports.controlSources.get(index)
    ?? ports.objectSources.get(index)
    ?? (source.kind === "action" && isObjectFlow(edge) && edge.srcPin
      ? portIdOf(source.id, "out", edge.srcPin)
      : source.kind === "action" && isControlFlow(edge)
        ? controlPortIdOf(source.id, index)
        : source.id);
  const targetId = ports.controlTargets.get(index)
    ?? (target.kind === "action" && isObjectFlow(edge) && edge.dstPin
      ? portIdOf(target.id, "in", edge.dstPin)
      : target.kind === "action" && isControlFlow(edge)
        ? controlPortIdOf(target.id, index)
        : target.id);
  return [sourceId, targetId];
}

function buildElkEdges(
  edges: readonly GEdge[],
  nodeIndex: ReadonlyMap<string, GNode>,
  ports: EndpointPorts,
): ElkExtendedEdge[] {
  return edges.flatMap((edge, index) => {
    const source = nodeIndex.get(edge.from);
    const target = nodeIndex.get(edge.to);
    if (!source || !target) return [];
    const [sourceId, targetId] = elkEndpointIds({ edge, index, source, target, ports });
    return [{
      id: elkEdgeId(index),
      sources: [sourceId],
      targets: [targetId],
      ...(!isNoteAttachment(edge) && edge.label && edge.label.length > 0
        ? { labels: [{
            text: edge.label,
            width: Math.ceil(edge.label.length * EDGE_LABEL_CHAR_W) + EDGE_LABEL_PAD,
            height: EDGE_LABEL_H,
          }] }
        : {}),
    }];
  });
}

function anchorLaneChildren(children: ElkNode[], ctx: LayoutContext): ElkNode[] {
  if (!ctx.useLanes) return children;
  return children.map(child => {
    const rank = ctx.laneRankOf.get(child.id);
    if (rank === undefined) return child;
    const offset = LANE_TOP + rank * LANE_ROW;
    return ctx.rankdir === "TB" ? { ...child, x: offset } : { ...child, y: offset };
  });
}

/**
 * Build the full ELK input graph from nodes, edges, and context.
 *
 * Every action pin gets a side (`inPinSides` / `outPinSides` on the returned nodes) and an
 * ELK port at exactly the position where the pin is drawn.
 */
function buildElkGraph(
  nodes: readonly GNode[],
  edges: readonly GEdge[],
  ctx: LayoutContext,
  minWidths: ReadonlyMap<string, number> = new Map(),
): ElkGraphInput {
  const { nodeIndex, useLanes } = ctx;
  const mergeIds = new Set([...nodeIndex.values()].filter(n => n.kind === "merge").map(n => n.id));
  const flowSides = FLOW_SIDES[ctx.rankdir];
  const inSide = flowSides.input;
  const outSide = flowSides.output;
  const altSide = flowSides.nextLane;

  const crossLanePorts = resolveCrossLanePorts(edges, ctx, flowSides);
  const patchedNodes = resolveActionNodes(
    nodes,
    ctx,
    minWidths,
    crossLanePorts.inputPinSides,
    crossLanePorts.outputPinSides,
  );

  // ── Build decision/merge port tables ───────────────────────────────────
  // Pre-compute edge→port assignments for decision/merge nodes, keyed by node
  // id so the per-node result can be reused when building ELK children below.
  const decMergeNodes = patchedNodes.filter(isControlNode);
  const controlPortsByNode = new Map<string, ControlNodePorts>(decMergeNodes.map(n => {
    const inEdges = ctx.incomingEdges.get(n.id) ?? [];
    const outEdges = ctx.outgoingEdges.get(n.id) ?? [];
    const ports: readonly [string, ControlNodePorts] = [
      n.id,
      controlNodePorts(n, inEdges, outEdges, mergeIds, inSide, outSide, altSide),
    ];
    return ports;
  }));
  const controlPorts = [...controlPortsByNode.values()];
  const edgeSrcPort = new Map(controlPorts.flatMap(({ sourcePorts }) => [...sourcePorts]));
  const edgeTgtPort = new Map(controlPorts.flatMap(({ targetPorts }) => [...targetPorts]));
  const endpointPorts: EndpointPorts = {
    controlSources: edgeSrcPort,
    controlTargets: edgeTgtPort,
    objectSources: crossLanePorts.objectSources,
  };

  // ── Build ELK children ─────────────────────────────────────────────────
  const children = patchedNodes.map(n =>
    elkChild(n, edges, ctx, controlPortsByNode, crossLanePorts.objectPorts, flowSides));
  const elkEdges = buildElkEdges(edges, nodeIndex, endpointPorts);

  const rootLayoutOptions = buildRootLayoutOptions(ctx.direction, useLanes, !useLanes && parallelComponents(nodes, edges));
  const anchoredChildren = anchorLaneChildren(children, ctx);

  return {
    graph: { id: "root", layoutOptions: rootLayoutOptions, children: anchoredChildren, edges: elkEdges },
    nodes: patchedNodes,
  };
}

/** Return nodes with ELK-computed centre coordinates applied. */
interface CoordinateBearing {
  readonly x?: number;
  readonly y?: number;
}

function hasCoordinates(value: CoordinateBearing): value is CoordinateBearing & { x: number; y: number } {
  return Number.isFinite(value.x) && Number.isFinite(value.y);
}

function requireCoordinates(
  value: CoordinateBearing,
  errorMessage: string,
): { readonly x: number; readonly y: number } {
  if (!hasCoordinates(value)) throw new Error(errorMessage);
  return { x: value.x, y: value.y };
}

function readPinPlacements(
  node: GNode,
  child: ElkNode,
  ctx: LayoutContext,
): GNode["pinPlacements"] {
  const slots = directedPinSlots(node, ctx.rankdir);
  const slotsBySide = Map.groupBy(slots, slot => slot.side);
  const centerSolitaryPins = (ctx.useLanes && ctx.rankdir === "TB") || ctx.laneColumnOf.has(node.id);
  const ports = indexBy(child.ports ?? [], port => port.id);
  const placementOf = ({ pin, side }: PinSlot, direction: "in" | "out"): PinPlacement => {
    const port = ports.get(portIdOf(node.id, direction, pin));
    if (!port) {
      throw new Error(`ELK result is missing pin port "${direction}:${pin}" on node "${node.id}"`);
    }
    const { x, y } = requireCoordinates(
      port,
      `ELK result has invalid position for pin port "${direction}:${pin}" on node "${node.id}"`,
    );
    const solitary = slotsBySide.get(side)?.length === 1;
    const centred = solitary && centerSolitaryPins;
    const sidePin = side === "LEFT" || side === "RIGHT";
    // Keep solitary pins on the grid-row baseline even when ELK offsets them around perpendicular pins.
    const pinPosition = {
      x: centred && !sidePin ? (node.w - PIN_SZ) / 2 : x,
      y: centred && sidePin ? (node.h - PIN_SZ) / 2 : y,
    };
    return fromElkPinPosition(node, side, pinPosition);
  };
  const placementsOf = (direction: "in" | "out"): Record<string, PinPlacement> =>
    Object.fromEntries(slots
      .filter(slot => slot.direction === direction)
      .map(slot => [slot.pin, placementOf(slot, direction)]));

  return {
    in: placementsOf("in"),
    out: placementsOf("out"),
  };
}

function applyNodePosition(node: GNode, child: ElkNode, ctx: LayoutContext): GNode {
  const position = requireCoordinates(child, `ELK result has invalid position for node "${node.id}"`);
  const center = fromElkNodePosition(node, position);
  const hasActionPorts = node.kind === "action"
    && (node.inPins.length + node.outPins.length > 0 || (child.ports?.length ?? 0) > 0);
  return {
    ...node,
    ...center,
    ...(hasActionPorts ? { pinPlacements: readPinPlacements(node, child, ctx) } : {}),
  };
}

export function applyElkPositions(
  elkResult: ElkNode,
  nodes: readonly GNode[],
  ctx: LayoutContext,
): GNode[] {
  const childMap = indexBy(elkResult.children ?? [], c => c.id);
  return nodes.map(n => {
    const c = childMap.get(n.id);
    if (!c) throw new Error(`ELK result is missing node "${n.id}"`);
    return applyNodePosition(n, c, ctx);
  });
}

/** Match ELK sections to input edges, keeping edges without sections in input order. */
export function extractRoutedEdges(
  elkResult: ElkNode,
  edges: readonly GEdge[],
): RoutedEdge[] {
  const byId = indexBy(elkResult.edges ?? [], edge => edge.id);
  return edges.map((edge, index) => {
    const elkEdge = byId.get(elkEdgeId(index));
    const section = elkEdge?.sections?.[0];
    const pointOf = ({ x, y }: ElkPoint): readonly [number, number] => {
      if (!Number.isFinite(x) || !Number.isFinite(y)) {
        throw new Error(`ELK result has invalid route point for edge "${elkEdge?.id}"`);
      }
      return [x, y];
    };
    return {
      edge,
      path: section ? [
        pointOf(section.startPoint),
        ...(section.bendPoints ?? []).map(pointOf),
        pointOf(section.endPoint),
      ] : [],
    };
  });
}

// elkjs is CommonJS with ESM-style typings; under NodeNext the default import is
// `module.exports`, which the bundle also exposes as `.default`.
const elk = new ElkBundle.default();

export async function runElk(
  nodes: readonly GNode[], edges: readonly GEdge[], ctx: LayoutContext, widths?: ReadonlyMap<string, number>,
): Promise<PlacementCandidate> {
  const { graph, nodes: resolvedNodes } = buildElkGraph(nodes, edges, ctx, widths);
  const result = await elk.layout(graph);
  return {
    width: result.width,
    height: result.height,
    positioned: applyElkPositions(result, resolvedNodes, ctx),
    routedEdges: extractRoutedEdges(result, edges),
  };
}
