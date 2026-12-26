import ElkBundle from "elkjs/lib/elk.bundled.js";
import type { ElkExtendedEdge, ElkNode, ElkPoint, ElkPort } from "elkjs";
import { indexBy } from "../lib/fp.ts";
import { anchor, SIDE_TANGENT } from "../lib/geometry.ts";
import {
  directedPinSlots, defaultPinSide, pinPlacementForSlot, type PinSlot,
} from "./pin-geometry.ts";
import {
  isControlFlow, isControlNode, isNoteAttachment, isObjectFlow, PIN_SZ, EDGE_EDGE, EDGE_LABEL, EDGE_LABEL_CHAR_W, EDGE_LABEL_PAD,
  EDGE_NODE, EDGE_NODE_BETWEEN_LAYERS, NODE_NODE, NODE_NODE_BETWEEN_LAYERS, PIN_PIN,
  type GNode, type GEdge, type PinSides, type Side,
} from "../types.ts";
import { nodeDimensions } from "../model/measurement.ts";
import type { LayoutContext } from "./context.ts";
import type { PlacementCandidate, RoutedEdge } from "./types.ts";

const ELK_SIDE: Readonly<Record<Side, string>> = {
  UP: "NORTH", DOWN: "SOUTH", LEFT: "WEST", RIGHT: "EAST",
};
const EDGE_LABEL_H = 14;
const LANE_TOP = 14;
const LANE_ROW = 74;

/**
 * Position of a pin in ELK's fixed port order, which runs clockwise from the
 * top-left: top side left→right, east top→bottom, bottom right→left, west
 * bottom→top. The first pin declared on a side is the top / leftmost one.
 */
const clockwiseRank = ({ side, index, total }: PinSlot): number =>
  side === "UP" ? index
  : side === "RIGHT" ? 1000 + index
  : side === "DOWN" ? 2000 + (total - 1 - index)
  : 3000 + (total - 1 - index);

const portIdOf = (nodeId: string, side: "in" | "out", pin: string): string =>
  `${nodeId}__${side}__${pin}`;

const elkEdgeId = (index: number): string => `e${index}`;

const controlPortIdOf = (nodeId: string, edgeIndex: number): string =>
  `${nodeId}__ctl${edgeIndex}`;

const decisionPortIdOf = (nodeId: string, role: "in" | "outFwd" | "outAlt", i: number): string =>
  `${nodeId}__d__${role}__${i}`;

const objectPortIdOf = (nodeId: string, side: string): string =>
  `${nodeId}__obj__${side}`;

function isTerminalSink(n: GNode, ctx: LayoutContext): boolean {
  return (n.kind === "object" || n.kind === "final") &&
    ctx.hasIncoming.has(n.id) && !ctx.hasOutgoing.has(n.id);
}

function isInitialSource(n: GNode, ctx: LayoutContext): boolean {
  return (n.kind === "object" || n.kind === "initial") &&
    !n.isHof && ctx.hasOutgoing.has(n.id) && !ctx.hasIncoming.has(n.id);
}

interface ElkGraphInput {
  graph: ElkNode;
  /** The input nodes with the side of every action pin resolved. */
  nodes: GNode[];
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
  const rounds = nodes.map((_, i) => i);
  const valueOf = (values: ReadonlyMap<string, number>, id: string) => values.get(id) ?? 0;
  /* eslint-disable functional/immutable-data -- local relaxation maps avoid copying on every graph edge */
  const component = new Map(nodes.map((n, i) => [n.id, i]));
  rounds.forEach(() => {
    links.forEach(e => {
      const low = Math.min(valueOf(component, e.from), valueOf(component, e.to));
      component.set(e.from, low);
      component.set(e.to, low);
    });
  });
  const depth = new Map(nodes.map(n => [n.id, 1]));
  rounds.forEach(() => {
    links.forEach(e => {
      depth.set(e.to, Math.min(nodes.length, Math.max(valueOf(depth, e.to), valueOf(depth, e.from) + 1)));
    });
  });
  /* eslint-enable functional/immutable-data */
  const groups = [...new Set(component.values())].map(key => nodes.filter(n => component.get(n.id) === key));
  const depths = groups.map(group => Math.max(...group.map(n => valueOf(depth, n.id))));
  return groups.length > 1 && groups.every(group => group.length > 1)
    && Math.max(...depths) - Math.min(...depths) <= 1;
}

export interface ControlNodePorts {
  readonly ports: readonly ElkPort[];
  readonly sourcePorts: ReadonlyMap<number, string>;
  readonly targetPorts: ReadonlyMap<number, string>;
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
  const localBox = { x: node.w / 2, y: node.h / 2, w: node.w, h: node.h };
  const vertexPort = (id: string, side: Side): ElkPort => {
    const elkSide = ELK_SIDE[side];
    const [x, y] = anchor(localBox, side);
    return { id, x, y, width: 0, height: 0, layoutOptions: { "port.side": elkSide } };
  };
  const ports = [
    ...(node.kind === "merge" && incoming.length > 0
      ? [vertexPort(decisionPortIdOf(node.id, "in", 0), inSide)]
      : incoming.map((_, i) =>
        vertexPort(decisionPortIdOf(node.id, "in", i), inSide))),
    ...outgoing.map(({ edge }, i) => {
      const toMerge = mergeIds.has(edge.to);
      const side = node.kind === "decision" && toMerge ? altSide : outSide;
      const role = side === outSide ? "outFwd" : "outAlt";
      return vertexPort(decisionPortIdOf(node.id, role, i), side);
    }),
  ];
  const targetPorts = new Map(incoming.map(({ index }, i) => [
    index,
    node.kind === "merge" && incoming.length > 0
      ? decisionPortIdOf(node.id, "in", 0)
      : decisionPortIdOf(node.id, "in", i),
  ]));
  const sourcePorts = new Map(outgoing.map(({ edge, index }, i) => {
    const toMerge = mergeIds.has(edge.to);
    const side = node.kind === "decision" && toMerge ? altSide : outSide;
    const role = side === outSide ? "outFwd" : "outAlt";
    return [index, decisionPortIdOf(node.id, role, i)];
  }));
  return { ports, sourcePorts, targetPorts };
}

export function elkEndpointIds(
  edge: GEdge,
  index: number,
  source: GNode,
  target: GNode,
  sourcePorts: ReadonlyMap<number, string>,
  targetPorts: ReadonlyMap<number, string>,
  objectSourcePorts: ReadonlyMap<number, string>,
): readonly [string, string] {
  const sourceId = sourcePorts.get(index)
    ?? objectSourcePorts.get(index)
    ?? (source.kind === "action" && isObjectFlow(edge) && edge.srcPin
      ? portIdOf(source.id, "out", edge.srcPin)
      : source.kind === "action" && isControlFlow(edge)
        ? controlPortIdOf(source.id, index)
        : source.id);
  const targetId = targetPorts.get(index)
    ?? (target.kind === "action" && isObjectFlow(edge) && edge.dstPin
      ? portIdOf(target.id, "in", edge.dstPin)
      : target.kind === "action" && isControlFlow(edge)
        ? controlPortIdOf(target.id, index)
        : target.id);
  return [sourceId, targetId];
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
  const inSide: Side = ctx.rankdir === "TB" ? "UP" : "LEFT";
  const outSide: Side = ctx.rankdir === "TB" ? "DOWN" : "RIGHT";
  const altSide: Side = ctx.rankdir === "TB" ? "RIGHT" : "DOWN";

  // ── Cross-lane pin-side overrides ──────────────────────────────────────
  interface CrossLaneState {
    readonly objectSrcPort:   ReadonlyMap<number, string>;
    readonly objectPorts:     ReadonlyMap<string, readonly { side: Side; portId: string }[]>;
    readonly pinSidePatches:  ReadonlyMap<string, Readonly<PinSides>>;
    readonly outPinSidePatches: ReadonlyMap<string, Readonly<PinSides>>;
  }
  const noCrossLane: CrossLaneState = {
    objectSrcPort: new Map(), objectPorts: new Map(), pinSidePatches: new Map(), outPinSidePatches: new Map(),
  };
  // An action output feeding a value directly across a lane boundary leaves through the facing side.
  const facingOutSide = (e: GEdge): Side | undefined => {
    if (!isObjectFlow(e) || !e.srcPin) return undefined;
    const src = nodeIndex.get(e.from);
    const tgt = nodeIndex.get(e.to);
    const column = ctx.laneColumnOf.get(e.from);
    const sr = ctx.laneRankOf.get(e.from);
    const tr = ctx.laneRankOf.get(e.to);
    if (src?.kind !== "action" || tgt?.kind !== "object" || column === undefined
      || column !== ctx.laneColumnOf.get(e.to) || sr === undefined || tr === undefined || sr === tr) return undefined;
    return ctx.rankdir === "TB" ? (sr < tr ? "RIGHT" : "LEFT") : (sr < tr ? "DOWN" : "UP");
  };

  /* eslint-disable functional/immutable-data -- local maps build cross-lane indexes in one pass */
  const crossLane: CrossLaneState = useLanes
    ? (() => {
        const objectSrcPort = new Map<number, string>();
        const objectPorts = new Map<string, readonly { side: Side; portId: string }[]>();
        const pinSidePatches = new Map<string, Readonly<PinSides>>();
        const outPinSidePatches = new Map<string, Readonly<PinSides>>();
        edges.forEach((e, idx) => {
          const outSide = facingOutSide(e);
          if (outSide && isObjectFlow(e) && e.srcPin) {
            outPinSidePatches.set(e.from, {
              ...outPinSidePatches.get(e.from),
              [e.srcPin]: outSide,
            });
          }
          if (!isObjectFlow(e) || !e.dstPin) return;
          const src = nodeIndex.get(e.from);
          const tgt = nodeIndex.get(e.to);
          if (!src || !tgt || (src.kind !== "object" && src.kind !== "decision") || tgt.kind !== "action") return;
          const sr = ctx.laneRankOf.get(src.id);
          const tr = ctx.laneRankOf.get(tgt.id);
          if (sr === undefined || tr === undefined || sr === tr) return;
          const [actSide, objSide]: readonly [Side, Side] = ctx.rankdir === "TB"
            ? (sr < tr ? ["LEFT", "RIGHT"] : ["RIGHT", "LEFT"])
            : (sr < tr ? ["UP", "DOWN"] : ["DOWN", "UP"]);

          pinSidePatches.set(tgt.id, {
            ...pinSidePatches.get(tgt.id),
            [e.dstPin]: actSide,
          });
          if (src.kind === "decision") return;

          const elkObjSide = ELK_SIDE[objSide];
          const portId = objectPortIdOf(src.id, elkObjSide);
          const list = objectPorts.get(src.id) ?? [];
          if (!list.find(p => p.portId === portId)) {
            objectPorts.set(src.id, [...list, { side: objSide, portId }]);
          }
          objectSrcPort.set(idx, portId);
        });
        return { objectSrcPort, objectPorts, pinSidePatches, outPinSidePatches };
      })()
    : noCrossLane;
  /* eslint-enable functional/immutable-data */

  const { objectSrcPort, objectPorts } = crossLane;
  // Resolve the side of every action pin (produces new nodes; inputs are not mutated).
  const sidesOf = (
    pins: readonly string[],
    given: Readonly<PinSides> | undefined,
    patch: Readonly<PinSides> | undefined,
    direction: "in" | "out",
  ): PinSides =>
    Object.fromEntries(pins.map(p => [p, patch?.[p] ?? given?.[p] ?? defaultPinSide(direction, ctx.rankdir)]));
  const patchedNodes = nodes.map(n => {
    if (n.kind !== "action") return n;
    const resolved = {
      ...n,
      inPinSides: sidesOf(n.inPins, n.inPinSides, crossLane.pinSidePatches.get(n.id), "in"),
      outPinSides: sidesOf(n.outPins, n.outPinSides, crossLane.outPinSidePatches.get(n.id), "out"),
    };
    const [w, h] = nodeDimensions(resolved);
    return { ...resolved, w: Math.max(w, minWidths.get(n.id) ?? 0), h };
  });

  // ── Build decision/merge port tables ───────────────────────────────────
  // Pre-compute edge→port assignments for decision/merge nodes, keyed by node
  // id so the per-node result can be reused when building ELK children below.
  const decMergeNodes = patchedNodes.filter(isControlNode);
  const controlPortsByNode = new Map(decMergeNodes.map(n => {
    const inEdges = ctx.incomingEdges.get(n.id) ?? [];
    const outEdges = ctx.outgoingEdges.get(n.id) ?? [];
    return [n.id, controlNodePorts(n, inEdges, outEdges, mergeIds, inSide, outSide, altSide)] as const;
  }));
  const controlPorts = [...controlPortsByNode.values()];
  const edgeSrcPort = new Map(controlPorts.flatMap(({ sourcePorts }) => [...sourcePorts]));
  const edgeTgtPort = new Map(controlPorts.flatMap(({ targetPorts }) => [...targetPorts]));

  // ── Build ELK children ─────────────────────────────────────────────────
  const children = patchedNodes.map((n): ElkNode => {
    if (isControlNode(n)) {
      const { ports } = controlPortsByNode.get(n.id)!;

      return {
        id: n.id, width: n.w, height: n.h, ports: [...ports],
        layoutOptions: { "portConstraints": "FIXED_POS" },
      };
    }
    if (n.kind !== "action") {
      const isLast  = isTerminalSink(n, ctx);
      const isFirst = isInitialSource(n, ctx);
      const baseLayout = {
        ...(isLast  ? { "elk.layered.layering.layerConstraint": "LAST" }  : {}),
        ...(isFirst ? { "elk.layered.layering.layerConstraint": "FIRST" } : {}),
      };
      const objPorts = objectPorts.get(n.id);
      const hasPorts = objPorts && objPorts.length > 0;
      return {
        id: n.id, width: n.w, height: n.h,
        ...(Object.keys(baseLayout).length > 0 || hasPorts
          ? { layoutOptions: { ...baseLayout, ...(hasPorts ? { "portConstraints": "FIXED_SIDE" } : {}) } }
          : {}),
        ...(hasPorts
          ? { ports: objPorts.map(p => ({
              id: p.portId, width: 1, height: 1,
              layoutOptions: { "port.side": ELK_SIDE[p.side] },
            })) }
          : {}),
      };
    }
    // Action node — one port per pin; ELK places them and the result is
    // recorded on the node (see applyElkPositions) so the pins are drawn where
    // the wires end.
    const slots = directedPinSlots(n, ctx.rankdir).map(slot => ({
      slot,
      direction: slot.direction,
    }));
    const clockwise = [...slots].sort((a, b) => clockwiseRank(a.slot) - clockwiseRank(b.slot));
    // Control-flow edges attach to zero-size ports on the top side (east side
    // in TB layouts) after any pins there, so they never land on a pin. When
    // no object flow uses the node's flow-facing side, a pure sequence keeps
    // that side instead, so `first a then b` chains read straight.
    const crossSide: Side = ctx.rankdir === "TB" ? "RIGHT" : "UP";
    const dataOut = edges.some(e => isObjectFlow(e) && e.from === n.id);
    const dataIn = edges.some(e => isObjectFlow(e) && e.to === n.id);
    const controlSide = (e: GEdge): Side => e.from === n.id
      ? (dataOut ? crossSide : ctx.rankdir === "TB" ? "DOWN" : "RIGHT")
      : (dataIn ? crossSide : ctx.rankdir === "TB" ? "UP" : "LEFT");
    const controlPorts = edges.flatMap((e, i) =>
      isControlFlow(e) && (e.from === n.id || e.to === n.id) ? [i] : []);
    const localBox = { w: n.w, h: n.h, x: n.w / 2, y: n.h / 2 };
    const position = ({ side, index, total }: PinSlot) => {
      if (n.pinGap === undefined) return {};
      const placement = pinPlacementForSlot(side, index, total, localBox, n.pinGap);
      const [x, y] = anchor(localBox, side, placement.offset);
      return { x: x - PIN_SZ / 2, y: y - PIN_SZ / 2 };
    };
    return {
      id: n.id,
      width: n.w, height: n.h,
      ports: [...controlPorts.map((edgeIndex, k): ElkPort => ({
        id: controlPortIdOf(n.id, edgeIndex),
        width: 0, height: 0,
        layoutOptions: {
          "port.index": String(slots.length + k),
          "port.side":  ELK_SIDE[controlSide(edges[edgeIndex]!)],
        },
      })), ...slots.map(({ slot, direction }): ElkPort => ({
        id: portIdOf(n.id, direction, slot.pin),
        width: PIN_SZ, height: PIN_SZ,
        ...position(slot),
        layoutOptions: {
          "port.borderOffset": String(-PIN_SZ / 2), // straddle the node border like the drawn pin
          "port.index":        String(clockwise.findIndex(c => c.direction === direction && c.slot.pin === slot.pin)),
          "port.side":         ELK_SIDE[slot.side],
        },
      }))],
      layoutOptions: {
        "elk.portAlignment.default": "CENTER",
        "elk.spacing.portPort":      String(PIN_PIN),
        "portConstraints":           n.pinGap === undefined ? "FIXED_ORDER" : "FIXED_POS",
      },
    };
  });

  // ── Build ELK edges ────────────────────────────────────────────────────
  const edgeEntries = edges.flatMap((e, i) => {
    const src = nodeIndex.get(e.from);
    const tgt = nodeIndex.get(e.to);
    return src && tgt ? [{ e, i, src, tgt }] : [];
  });

  const elkEdges: ElkExtendedEdge[] = edgeEntries.map(({ e, i, src, tgt }) => {
    const [sourceId, targetId] = elkEndpointIds(
      e, i, src, tgt, edgeSrcPort, edgeTgtPort, objectSrcPort,
    );

    return {
      id: elkEdgeId(i), sources: [sourceId], targets: [targetId],
      ...(!isNoteAttachment(e) && e.label && e.label.length > 0
        ? { labels: [{
            text: e.label,
            width:  Math.ceil(e.label.length * EDGE_LABEL_CHAR_W) + EDGE_LABEL_PAD,
            height: EDGE_LABEL_H,
          }] }
        : {}),
    };
  });

  const rootLayoutOptions = buildRootLayoutOptions(ctx.direction, useLanes, !useLanes && parallelComponents(nodes, edges));
  const anchoredChildren = useLanes
    ? children.map(c => {
        const r = ctx.laneRankOf.get(c.id);
        if (r === undefined) return c;
        const offset = LANE_TOP + r * LANE_ROW;
        return ctx.rankdir === "TB" ? { ...c, x: offset } : { ...c, y: offset };
      })
    : children;

  return {
    graph: { id: "root", layoutOptions: rootLayoutOptions, children: anchoredChildren, edges: elkEdges },
    nodes: patchedNodes,
  };
}

/** Return nodes with ELK-computed centre coordinates applied. */
function hasCoordinates<T extends { x?: number; y?: number }>(
  value: T,
): value is T & { x: number; y: number } {
  return Number.isFinite(value.x) && Number.isFinite(value.y);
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
    if (!hasCoordinates(c)) throw new Error(`ELK result has invalid position for node "${n.id}"`);
    const placed = indexBy(c.ports ?? [], p => p.id);
    const slots = directedPinSlots(n, ctx.rankdir);
    const solitary = (side: Side): boolean => slots.filter(slot => slot.side === side).length === 1;
    const placementsOf = (direction: "in" | "out") =>
      Object.fromEntries(slots.filter(slot => slot.direction === direction).flatMap(({ pin, side }) => {
        const port = placed.get(portIdOf(n.id, direction, pin));
        if (!port) throw new Error(`ELK result is missing pin port "${direction}:${pin}" on node "${n.id}"`);
        if (!hasCoordinates(port)) {
          throw new Error(`ELK result has invalid position for pin port "${direction}:${pin}" on node "${n.id}"`);
        }
        // Grid rows route again after placement. Keep solitary side pins on the row
        // baseline even if ELK offsets them to leave room for a perpendicular pin.
        const vertical = ctx.useLanes && ctx.rankdir === "TB";
        const centred = solitary(side) && (vertical || ctx.laneColumnOf.has(n.id));
        const sidePin = side === "LEFT" || side === "RIGHT";
        const x = centred && !sidePin ? (n.w - PIN_SZ) / 2 : port.x;
        const y = centred && sidePin ? (n.h - PIN_SZ) / 2 : port.y;
        const [tx] = SIDE_TANGENT[side];
        const offset = tx === 1
          ? x + PIN_SZ / 2 - n.w / 2
          : y + PIN_SZ / 2 - n.h / 2;
        return [[pin, { side, offset }]];
      }));
    return {
      ...n,
      x: c.x + n.w / 2,
      y: c.y + n.h / 2,
      ...(n.kind === "action" && (slots.length > 0 || (c.ports?.length ?? 0) > 0)
        ? { pinPlacements: { in: placementsOf("in"), out: placementsOf("out") } }
        : {}),
    };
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
