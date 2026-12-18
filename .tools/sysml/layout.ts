/**
 * Graph layout: ELK-based layered placement plus orthogonal edge routing.
 *
 * The public entry point is `layoutGraph`, which orchestrates a pipeline of
 * smaller, focused functions:
 *
 *   buildContext  →  buildElkGraph  →  ELK  →  applyElkPositions
 *     →  adjustLanePositions  →  computeCanvasAndLanes
 *     →  extractEdgePaths  →  straightenLaneEdges  →  snapDecisionMergeEdges
 *
 * Node `x`/`y` are written back as the centre of each node (matching the
 * existing renderer convention).
 */

import ElkBundle from "elkjs/lib/elk.bundled.js";
import type { GNode, GEdge, PinSides, Side } from "./types.ts";
import { defaultPinSide, findPinAnchor, nodePinSlots, type PinSlot } from "./pin-geometry.ts";
import { findClearRoute, pathClearsBoxes, routeBetween, type Box, type Point, type Port, type Vec } from "./routing.ts";
import {
  nodeDims, ACTION_RX, ARROW_APPROACH, PIN_SZ,
  EDGE_EDGE, EDGE_LABEL, EDGE_NODE, EDGE_NODE_BETWEEN_LAYERS,
  NODE_NODE, NODE_NODE_BETWEEN_LAYERS, PIN_PIN,
} from "./types.ts";
import { indexBy, requireAt, sortBy, times } from "./lib/fp.ts";

// ── Public types ──────────────────────────────────────────────────────────

/** A routed polyline.  Always at least two points (start and end). */
export type EdgePolyline = readonly (readonly [number, number])[];

/** Definition of a swimlane for the layout engine. */
export interface LaneSpec {
  id:      string;
  label?:  string;
  members: string[];
  /** Shared column numbers for views that opt in; otherwise members are only ordered. */
  memberOrders?: number[];
}

/** Geometry of one rendered lane band (absolute SVG coordinates). */
export interface LaneGeom {
  id:     string;
  label?: string;
  x:      number;
  y:      number;
  w:      number;
  h:      number;
}

export interface LayoutResult {
  width:  number;
  height: number;
  /** Positioned nodes with updated x/y centre coordinates. */
  nodes:    GNode[];
  /** Polyline geometry per edge, in input order.  Empty array for skipped edges. */
  edgePaths: EdgePolyline[];
  /** Geometry for each lane band, in lane-declaration order.  Empty when no lanes. */
  lanes:    LaneGeom[];
}

// ── Internal ELK types ────────────────────────────────────────────────────

interface ElkPort {
  id: string;
  width?: number;
  height?: number;
  layoutOptions?: Record<string, string>;
  x?: number; y?: number;
}

interface ElkNode {
  id: string;
  width?: number; height?: number;
  ports?: ElkPort[];
  layoutOptions?: Record<string, string>;
  x?: number; y?: number;
  children?: ElkNode[];
  labels?: { text: string; width?: number; height?: number; layoutOptions?: Record<string, string> }[];
}

interface ElkPoint { x: number; y: number; }
interface ElkEdgeSection {
  startPoint: ElkPoint;
  endPoint: ElkPoint;
  bendPoints?: ElkPoint[];
}
interface ElkEdgeOut {
  id: string;
  sections?: ElkEdgeSection[];
}
interface ElkResult {
  width?: number;
  height?: number;
  children?: (ElkNode & { x?: number; y?: number; ports?: (ElkPort & { x?: number; y?: number })[]; children?: ElkNode[] })[];
  edges?: ElkEdgeOut[];
}
interface ElkLabelIn {
  text: string;
  width: number;
  height: number;
}
interface ElkEdgeIn {
  id: string;
  sources: string[];
  targets: string[];
  labels?: ElkLabelIn[];
}

// ── Constants ─────────────────────────────────────────────────────────────

const ELK_SIDE: Readonly<Record<Side, string>> = { N: "NORTH", S: "SOUTH", E: "EAST", W: "WEST" };

/**
 * Position of a pin in ELK's fixed port order, which runs clockwise from the
 * top-left: top side left→right, east top→bottom, bottom right→left, west
 * bottom→top.  The first pin declared on a side is the top / leftmost one.
 */
const clockwiseRank = ({ side, index, total }: PinSlot): number =>
  side === "N" ? index
  : side === "E" ? 1000 + index
  : side === "S" ? 2000 + (total - 1 - index)
  : 3000 + (total - 1 - index);

const EDGE_LABEL_CHAR_W   = 5.0;
const EDGE_LABEL_PAD      = 4;
const EDGE_LABEL_H        = 14;
const LANE_TOP            = 14;
const LANE_ROW            = 74;
const LANE_PAD_Y          = 12;
const LANE_HEADER_H       = 18;
const ALIGNED_HEADER_GAP  = 8;
const TOP_LANE_CLEARANCE  = 10;
const LANE_WIRE_CLEARANCE = 8;
const LANE_COLUMN_GAP = 2 * ARROW_APPROACH;
/** Vertical room between the lowest node of one lane and the highest of the next (header included). */
const LANE_BAND_GAP        = 40;

const boxOf = (n: GNode): Box => ({ x0: n.x - n.w / 2, y0: n.y - n.h / 2, x1: n.x + n.w / 2, y1: n.y + n.h / 2 });
const TOP_LANE_NODE_SHIFT   = 8;
const LOWER_LANE_NODE_SHIFT = 14;

// ── Port ID helpers (pure, module-level) ──────────────────────────────────

const portIdOf = (nodeId: string, side: "in" | "out", pin: string): string =>
  `${nodeId}__${side}__${pin}`;

const controlPortIdOf = (nodeId: string, edgeIndex: number): string =>
  `${nodeId}__ctl${edgeIndex}`;

const decisionPortIdOf = (nodeId: string, role: "in" | "outFwd" | "outAlt", i: number): string =>
  `${nodeId}__d__${role}__${i}`;

const objectPortIdOf = (nodeId: string, side: string): string =>
  `${nodeId}__obj__${side}`;

// ── LayoutContext ─────────────────────────────────────────────────────────

/** Pre-computed lookup tables shared across layout phases. */
export interface LayoutContext {
  readonly nodeIndex:  Map<string, GNode>;
  readonly mergeIds:   Set<string>;
  readonly hasOutgoing: Set<string>;
  readonly hasIncoming: Set<string>;
  readonly useLanes:   boolean;
  readonly lanes:      readonly LaneSpec[];
  readonly rankdir:    "LR" | "TB";
  readonly direction:  string;
  readonly leafRankdir: "LR" | "TB";
  readonly inSide:     string;
  readonly outSide:    string;
  readonly altSide:    string;
  /** nodeId → laneId (empty when no lanes). */
  readonly laneOf:     Map<string, string>;
  /** nodeId → lane index (empty when no lanes). */
  readonly laneRankOf: Map<string, number>;
  /** nodeId → shared column in an aligned view. */
  readonly laneColumnOf: Map<string, number>;
}

export function buildContext(
  nodes: readonly GNode[],
  edges: readonly GEdge[],
  rankdir: "LR" | "TB",
  lanes: readonly LaneSpec[],
): LayoutContext {
  const nodeIndex = indexBy(nodes, n => n.id);
  const mergeIds = new Set(nodes.filter(n => n.kind === "merge").map(n => n.id));
  const nonNoteEdges = edges.filter(e => !e.isNoteAttachment);
  const hasOutgoing = new Set(nonNoteEdges.map(e => e.from));
  const hasIncoming = new Set(nonNoteEdges.map(e => e.to));
  const useLanes = lanes.length > 0;
  const direction = rankdir === "TB" ? "DOWN" : "RIGHT";
  const leafRankdir = rankdir;
  const inSide  = leafRankdir === "TB" ? "NORTH" : "WEST";
  const outSide = leafRankdir === "TB" ? "SOUTH" : "EAST";
  const altSide = leafRankdir === "TB" ? "EAST"  : "SOUTH";

  const laneOf = new Map<string, string>(
    lanes.flatMap(l => l.members.map(m => [m, l.id] as const)),
  );
  const laneRankOf = new Map<string, number>(
    lanes.flatMap((l, i) => l.members.map(m => [m, i] as const)),
  );
  const laneColumnOf = new Map(
    rankdir === "LR" ? lanes.flatMap(l => l.members.flatMap((id, i) => {
      const column = l.memberOrders?.[i];
      return column !== undefined && Number.isFinite(column) && nodeIndex.has(id)
        ? [[id, column] as const] : [];
    })) : [],
  );

  return {
    nodeIndex, mergeIds, hasOutgoing, hasIncoming,
    useLanes, lanes, rankdir, direction, leafRankdir,
    inSide, outSide, altSide, laneOf, laneRankOf, laneColumnOf,
  };
}

function isTerminalSink(n: GNode, ctx: LayoutContext): boolean {
  return (n.kind === "object" || n.kind === "final") &&
    ctx.hasIncoming.has(n.id) && !ctx.hasOutgoing.has(n.id);
}

function isInitialSource(n: GNode, ctx: LayoutContext): boolean {
  return (n.kind === "object" || n.kind === "initial") &&
    !n.isHof && ctx.hasOutgoing.has(n.id) && !ctx.hasIncoming.has(n.id);
}

// ── ELK graph construction ────────────────────────────────────────────────

/** A succession edge: control flow between nodes, not a value passing through a pin. */
const isControlEdge = (e: GEdge): boolean => !e.isObjectFlow && !e.isNoteAttachment;

interface ElkGraphResult {
  graph: {
    id: string;
    layoutOptions: Record<string, string>;
    children: ElkNode[];
    edges: ElkEdgeIn[];
  };
  /** Map from ELK edge id (`e0`, `e1`, …) back to the original `edges[]` index. */
  elkEdgeIdToOrig: Map<string, number>;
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
  const component = rounds.reduce<ReadonlyMap<string, number>>(labels => links.reduce((acc, e) => {
    const low = Math.min(valueOf(acc, e.from), valueOf(acc, e.to));
    return new Map([...acc, [e.from, low], [e.to, low]]);
  }, labels), new Map(nodes.map((n, i) => [n.id, i])));
  const depth = rounds.reduce<ReadonlyMap<string, number>>(depths => links.reduce((acc, e) => new Map([...acc,
    [e.to, Math.min(nodes.length, Math.max(valueOf(acc, e.to), valueOf(acc, e.from) + 1))]]), depths),
  new Map(nodes.map(n => [n.id, 1])));
  const groups = [...new Set(component.values())].map(key => nodes.filter(n => component.get(n.id) === key));
  const depths = groups.map(group => Math.max(...group.map(n => valueOf(depth, n.id))));
  return groups.length > 1 && groups.every(group => group.length > 1)
    && Math.max(...depths) - Math.min(...depths) <= 1;
}

/**
 * Build the full ELK input graph from nodes, edges, and context.
 *
 * Every action pin gets a side (`inPinSides` / `outPinSides` on the returned nodes) and an
 * ELK port at exactly the position where the pin is drawn.
 */
export function buildElkGraph(
  nodes: readonly GNode[],
  edges: readonly GEdge[],
  ctx: LayoutContext,
  minWidths: ReadonlyMap<string, number> = new Map(),
): ElkGraphResult {
  const { nodeIndex, mergeIds, inSide, outSide, altSide, leafRankdir, useLanes } = ctx;

  // ── Cross-lane pin-side overrides ──────────────────────────────────────
  interface CrossLaneState {
    readonly objectSrcPort:   ReadonlyMap<number, string>;
    readonly objectPorts:     ReadonlyMap<string, readonly { side: string; portId: string }[]>;
    readonly pinSidePatches:  ReadonlyMap<string, Readonly<PinSides>>;
  }

  const crossLane: CrossLaneState = useLanes
    ? edges.reduce<CrossLaneState>((acc, e, idx) => {
        if (!e.isObjectFlow || !e.dstPin) return acc;
        const src = nodeIndex.get(e.from);
        const tgt = nodeIndex.get(e.to);
        if (!src || !tgt || src.kind !== "object" || tgt.kind !== "action") return acc;
        const sr = ctx.laneRankOf.get(src.id);
        const tr = ctx.laneRankOf.get(tgt.id);
        if (sr === undefined || tr === undefined || sr === tr) return acc;
        const [actSide, objSide] = leafRankdir === "TB"
          ? (sr < tr ? ["WEST", "EAST"] : ["EAST", "WEST"])
          : (sr < tr ? ["NORTH", "SOUTH"] : ["SOUTH", "NORTH"]);

        const compass = actSide[0] as Side;
        const existingPatch = acc.pinSidePatches.get(tgt.id) ?? {};
        const newPatches = new Map([...acc.pinSidePatches, [tgt.id, { ...existingPatch, [e.dstPin]: compass }]]);

        const portId = objectPortIdOf(src.id, objSide);
        const list = acc.objectPorts.get(src.id) ?? [];
        const newObjPorts = list.find(p => p.portId === portId)
          ? acc.objectPorts
          : new Map([...acc.objectPorts, [src.id, [...list, { side: objSide, portId }]]]);
        const newSrcPort = new Map([...acc.objectSrcPort, [idx, portId]]);

        return { objectSrcPort: newSrcPort, objectPorts: newObjPorts, pinSidePatches: newPatches };
      }, { objectSrcPort: new Map(), objectPorts: new Map(), pinSidePatches: new Map() })
    : { objectSrcPort: new Map(), objectPorts: new Map(), pinSidePatches: new Map() };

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
      outPinSides: sidesOf(n.outPins, n.outPinSides, undefined, "out"),
    };
    const [w, h] = nodeDims(resolved);
    return { ...resolved, w: Math.max(w, minWidths.get(n.id) ?? 0), h };
  });

  // ── Build decision/merge port tables ───────────────────────────────────
  // Pre-compute edge→port assignments for decision/merge nodes.
  interface PortAssignments {
    readonly edgeSrcPort: ReadonlyMap<number, string>;
    readonly edgeTgtPort: ReadonlyMap<number, string>;
  }
  const decMergeNodes = patchedNodes.filter(n => n.kind === "decision" || n.kind === "merge");
  const portAssignments = decMergeNodes.reduce<PortAssignments>((acc, n) => {
    const inEdges  = edges.flatMap((e, idx) => e.to   === n.id ? [{ edge: e, idx }] : []);
    const outEdges = edges.flatMap((e, idx) => e.from === n.id ? [{ edge: e, idx }] : []);

    const inTgt = (n.kind === "merge" && inEdges.length > 0)
      ? (() => {
          const pid = decisionPortIdOf(n.id, "in", 0);
          return inEdges.map(({ idx }) => [idx, pid] as const);
        })()
      : inEdges.map(({ idx }, i) => [idx, decisionPortIdOf(n.id, "in", i)] as const);

    const outSrc = outEdges.map(({ edge, idx }, i) => {
      const toMerge = mergeIds.has(edge.to);
      const side = (n.kind === "decision" && toMerge) ? altSide : outSide;
      const role = side === outSide ? "outFwd" : "outAlt";
      return [idx, decisionPortIdOf(n.id, role, i)] as const;
    });

    return {
      edgeSrcPort: new Map([...acc.edgeSrcPort, ...outSrc]),
      edgeTgtPort: new Map([...acc.edgeTgtPort, ...inTgt]),
    };
  }, { edgeSrcPort: new Map(), edgeTgtPort: new Map() });
  const { edgeSrcPort, edgeTgtPort } = portAssignments;

  // ── Build ELK children ─────────────────────────────────────────────────
  const children = patchedNodes.map((n): ElkNode => {
    if (n.kind === "decision" || n.kind === "merge") {
      const inEdges  = edges.flatMap((e, idx) => e.to   === n.id ? [{ edge: e, idx }] : []);
      const outEdges = edges.flatMap((e, idx) => e.from === n.id ? [{ edge: e, idx }] : []);

      const sideOfElk = (elkSide: string): Side =>
        (Object.entries(ELK_SIDE).find(([, v]) => v === elkSide)?.[0] ?? "W") as Side;
      // Ports have zero size and sit on the diamond's vertices, so every wire
      // touches a vertex even when several share one side.
      const vertexPort = (id: string, elkSide: string): ElkPort => {
        const side = sideOfElk(elkSide);
        const x = side === "E" ? n.w : side === "W" ? 0 : n.w / 2;
        const y = side === "S" ? n.h : side === "N" ? 0 : n.h / 2;
        return { id, x, y, width: 0, height: 0, layoutOptions: { "port.side": elkSide } };
      };

      const inPorts: ElkPort[] = (n.kind === "merge" && inEdges.length > 0)
        ? [vertexPort(decisionPortIdOf(n.id, "in", 0), inSide)]
        : inEdges.map((_, i) => vertexPort(decisionPortIdOf(n.id, "in", i), inSide));

      const outPorts: ElkPort[] = outEdges.map(({ edge }, i) => {
        const toMerge = mergeIds.has(edge.to);
        const side = (n.kind === "decision" && toMerge) ? altSide : outSide;
        const role = side === outSide ? "outFwd" : "outAlt";
        return vertexPort(decisionPortIdOf(n.id, role, i), side);
      });

      return {
        id: n.id, width: n.w, height: n.h, ports: [...inPorts, ...outPorts],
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
          ? { ports: objPorts.map(p => ({ id: p.portId, width: 1, height: 1, layoutOptions: { "port.side": p.side } })) }
          : {}),
      };
    }
    // Action node — one port per pin; ELK places them and the result is
    // recorded on the node (see applyElkPositions) so the pins are drawn where
    // the wires end.
    const slots = [
      ...nodePinSlots(n, "in", ctx.rankdir).map(slot => ({ slot, direction: "in" as const })),
      ...nodePinSlots(n, "out", ctx.rankdir).map(slot => ({ slot, direction: "out" as const })),
    ];
    const clockwise = [...slots].sort((a, b) => clockwiseRank(a.slot) - clockwiseRank(b.slot));
    // Control-flow edges attach to zero-size ports on the top side (west side
    // in TB layouts) after any pins there, so they never land on a pin.
    const controlSide: Side = ctx.rankdir === "TB" ? "E" : "N";
    const controlPorts = edges.flatMap((e, i) =>
      isControlEdge(e) && (e.from === n.id || e.to === n.id) ? [i] : []);
    return {
      id: n.id,
      width: n.w, height: n.h,
      ports: [...controlPorts.map((edgeIndex, k): ElkPort => ({
        id: controlPortIdOf(n.id, edgeIndex),
        width: 0, height: 0,
        layoutOptions: {
          "port.index": String(slots.length + k),
          "port.side":  ELK_SIDE[controlSide],
        },
      })), ...slots.map(({ slot, direction }): ElkPort => ({
        id: portIdOf(n.id, direction, slot.pin),
        width: PIN_SZ, height: PIN_SZ,
        layoutOptions: {
          "port.borderOffset": String(-PIN_SZ / 2), // straddle the node border like the drawn pin
          "port.index":        String(clockwise.findIndex(c => c.direction === direction && c.slot.pin === slot.pin)),
          "port.side":         ELK_SIDE[slot.side],
        },
      }))],
      layoutOptions: {
        "elk.portAlignment.default": "CENTER",
        "elk.spacing.portPort":      String(PIN_PIN),
        "portConstraints":           "FIXED_ORDER",
      },
    };
  });

  // ── Build ELK edges ────────────────────────────────────────────────────
  const edgeEntries = edges
    .map((e, i) => ({ e, i, src: nodeIndex.get(e.from), tgt: nodeIndex.get(e.to) }))
    .filter(({ src, tgt }) => src != null && tgt != null);

  const elkEdgeIdToOrig = new Map(edgeEntries.map(({ i }) => [`e${i}`, i] as const));

  const elkEdges: ElkEdgeIn[] = edgeEntries.map(({ e, i, src, tgt }) => {
    const sourceId =
      edgeSrcPort.get(i) ??
      objectSrcPort.get(i) ??
      (src!.kind === "action" && e.isObjectFlow && e.srcPin
        ? portIdOf(src!.id, "out", e.srcPin)
        : src!.kind === "action" && isControlEdge(e)
          ? controlPortIdOf(src!.id, i)
          : src!.id);
    const targetId =
      edgeTgtPort.get(i) ??
      (tgt!.kind === "action" && e.isObjectFlow && e.dstPin
        ? portIdOf(tgt!.id, "in", e.dstPin)
        : tgt!.kind === "action" && isControlEdge(e)
          ? controlPortIdOf(tgt!.id, i)
          : tgt!.id);

    return {
      id: `e${i}`, sources: [sourceId], targets: [targetId],
      ...(e.label && e.label.length > 0
        ? { labels: [{
            text: e.label,
            width:  Math.ceil(e.label.length * EDGE_LABEL_CHAR_W) + EDGE_LABEL_PAD,
            height: EDGE_LABEL_H,
          }] }
        : {}),
    };
  });

  // ── Layout options ─────────────────────────────────────────────────────
  const rootLayoutOptions = buildRootLayoutOptions(ctx.direction, useLanes, !useLanes && parallelComponents(nodes, edges));

  // ── Anchor lane rows ──────────────────────────────────────────────────
  const anchoredChildren = useLanes
    ? children.map(c => {
        const r = ctx.laneRankOf.get(c.id);
        return r !== undefined ? { ...c, y: LANE_TOP + r * LANE_ROW } : c;
      })
    : children;

  return {
    graph: { id: "root", layoutOptions: rootLayoutOptions, children: anchoredChildren, edges: elkEdges },
    elkEdgeIdToOrig,
    nodes: patchedNodes,
  };
}

// ── Post-layout: node positions ───────────────────────────────────────────

/** Return nodes with ELK-computed centre coordinates applied. */
export function applyElkPositions(
  elkResult: ElkResult,
  nodes: readonly GNode[],
  ctx: LayoutContext,
): GNode[] {
  const childMap = new Map((elkResult.children ?? []).map(c => [c.id, c]));
  return nodes.map(n => {
    const c = childMap.get(n.id);
    if (!c) return n;
    const placed = new Map((c.ports ?? []).map(p => [p.id, p]));
    const slots = (["in", "out"] as const).flatMap(direction =>
      nodePinSlots(n, direction, ctx.rankdir).map(slot => ({ ...slot, direction })));
    const boxesOf = (direction: "in" | "out") =>
      Object.fromEntries(slots.filter(slot => slot.direction === direction).flatMap(({ pin, side }) => {
        const port = placed.get(portIdOf(n.id, direction, pin));
        if (!port) return [];
        // Grid rows route again after placement. Keep solitary side pins on the row
        // baseline even if ELK offsets them to leave room for a perpendicular pin.
        const centre = ctx.laneColumnOf.has(n.id) && (side === "W" || side === "E")
          && slots.filter(slot => slot.side === side).length === 1;
        return [[pin, { side, x: port.x ?? 0, y: centre ? (n.h - PIN_SZ) / 2 : port.y ?? 0 }]];
      }));
    return {
      ...n,
      x: (c.x ?? 0) + n.w / 2,
      y: (c.y ?? 0) + n.h / 2,
      ...(n.kind === "action" && (c.ports?.length ?? 0) > 0
        ? { pinBoxes: { in: boxesOf("in"), out: boxesOf("out") } }
        : {}),
    };
  });
}

/** Replace clear left-to-right doglegs by moving the receiving pin, not the source. */
export function straightenHorizontalInputs(
  layout: LayoutResult, edges: readonly GEdge[], parallelActions?: ReadonlySet<string>,
): LayoutResult {
  // Straightening one feed can free the pin slot another feed needs, so repeat until stable.
  const next = straightenHorizontalInputsOnce(layout, edges, parallelActions);
  return next === layout ? layout : straightenHorizontalInputs(next, edges, parallelActions);
}

function straightenHorizontalInputsOnce(
  layout: LayoutResult, edges: readonly GEdge[], parallelActions?: ReadonlySet<string>,
): LayoutResult {
  return edges.reduce((result, edge, i) => {
    const path = result.edgePaths[i];
    const target = result.nodes.find(n => n.id === edge.to);
    const pins = target?.pinBoxes;
    const input = edge.dstPin;
    if (!edge.isObjectFlow || edge.isNoteAttachment || !path || path.length < 3
      || (parallelActions && !parallelActions.has(edge.to))
      || !target || !pins || input === undefined || pins.in[input]?.side !== "W"
      || Object.values(pins.in).some(pin => pin.side !== "W")
      || Object.values(pins.out).some(pin => pin.side !== "E")) return result;

    // Keep an existing fan-out intact and remove only the final dogleg.
    const start = parallelActions && path.length >= 4 ? path.length - 4 : 0;
    const [sx, sy] = requireAt(path, start);
    const [nextX, nextY] = requireAt(path, start + 1);
    const [tx, ty] = requireAt(path, path.length - 1);
    const [bendX, bendY] = requireAt(path, path.length - 2);
    const labelWidth = (edge.label?.length ?? 0) * EDGE_LABEL_CHAR_W + 2 * EDGE_LABEL_PAD;
    if (nextY !== sy || nextX <= sx || sy === ty || tx - sx < Math.max(ARROW_APPROACH, labelWidth)) return result;
    if (parallelActions && (nextX !== bendX || bendY !== ty || tx <= bendX)) return result;

    const pitch = PIN_SZ + PIN_PIN;
    const pinY = sy - (target.y - target.h / 2) - PIN_SZ / 2;
    const oldY = pins.in[input].y;
    if (Object.entries(pins.in).some(([id, pin]) => id !== input
      && (pin.y < oldY ? pinY - pin.y < pitch : pin.y - pinY < pitch))) return result;

    const top = target.y - target.h / 2;
    const inputCenters = Object.entries(pins.in).map(([id, pin]) =>
      top + (id === input ? pinY : pin.y) + PIN_SZ / 2);
    const outputCenters = Object.values(pins.out).map(pin => top + pin.y + PIN_SZ / 2);
    const y = (Math.min(...inputCenters) + Math.max(...inputCenters)) / 2;
    const h = Math.max(target.h, 2 * (ACTION_RX
      + Math.max(...[...inputCenters, ...outputCenters].map(center => Math.abs(center - y)))));
    const shift = top - (y - h / 2);
    const moved = {
      ...target, y, h,
      pinBoxes: {
        in: Object.fromEntries(Object.entries(pins.in).map(([id, pin]) =>
          [id, { ...pin, y: (id === input ? pinY : pin.y) + shift }])),
        out: Object.fromEntries(Object.entries(pins.out).map(([id, pin]) =>
          [id, { ...pin, y: pin.y + shift }])),
      },
    };

    const straight: EdgePolyline = [...path.slice(0, start + 1), [tx, sy]];
    const changedRun: EdgePolyline = [[parallelActions ? nextX : sx, sy], [tx, sy]];
    const boxes = result.nodes.filter(n => n.id !== edge.from && n.id !== edge.to).map(boxOf);
    if (!pathClearsBoxes(changedRun, boxes, 2)) return result;
    const otherWires = result.edgePaths.flatMap((wire, j) => j === i ? [] : wire.slice(1).map(([x, y], k) => {
      const [px, py] = requireAt(wire, k);
      return { x0: Math.min(x, px), x1: Math.max(x, px), y0: Math.min(y, py), y1: Math.max(y, py) };
    }));
    if (!pathClearsBoxes(changedRun, otherWires, 2)) return result;

    const box = boxOf(moved);
    const oldBox = boxOf(target);
    if ((box.y0 < oldBox.y0 || box.y1 > oldBox.y1) && (box.y0 < 0 || box.y1 > result.height
      || result.nodes.some(n => {
        if (n.id === target.id) return false;
        const other = boxOf(n);
        return box.x0 < other.x1 && other.x0 < box.x1 && box.y0 < other.y1 && other.y0 < box.y1;
      })
      || result.edgePaths.some((wire, j) => {
        const other = requireAt(edges, j);
        return other.from !== target.id && other.to !== target.id && !pathClearsBoxes(wire, [box], 2);
      }))) return result;

    return {
      ...result,
      nodes: result.nodes.map(n => n.id === target.id ? moved : n),
      edgePaths: result.edgePaths.map((wire, j) => i === j ? straight : wire),
    };
  }, layout);
}

// ── Post-layout: lane position adjustments ────────────────────────────────

/**
 * Lane-specific position adjustments. Each pass returns coordinate patches
 * for the next pass to consume.
 */

// ── Patch helpers (private, shared across passes) ─────────────────────────

type NodePatch = Partial<Pick<GNode, "x" | "y">>;
type PatchMap  = ReadonlyMap<string, NodePatch>;

const emptyPatchMap: PatchMap = new Map();

const indexNodes = (ns: readonly GNode[]): ReadonlyMap<string, GNode> =>
  new Map(ns.map(n => [n.id, n]));

const applyPatches = (ns: readonly GNode[], patches: PatchMap): GNode[] =>
  ns.map(n => {
    const p = patches.get(n.id);
    return p ? { ...n, ...p } : n;
  });

/** Run a sequence of pass functions, threading the node array through each. */
const runPasses = (
  initial: readonly GNode[],
  passes: readonly ((ns: readonly GNode[]) => PatchMap)[],
): GNode[] =>
  passes.reduce<GNode[]>(
    (acc, pass) => applyPatches(acc, pass(acc)),
    [...initial],
  );

// ── Individual passes ─────────────────────────────────────────────────────

/** Pass 1: column-align cross-lane object→action edges with a single target. */
function alignCrossLaneObjects(
  edges: readonly GEdge[],
  ctx: LayoutContext,
) {
  const { laneOf } = ctx;
  return (nodes: readonly GNode[]): PatchMap => {
    const nix = indexNodes(nodes);
    const objectTargets = edges
      .filter(e => e.isObjectFlow)
      .reduce<ReadonlyMap<string, readonly string[]>>((acc, e) => {
        const src = nix.get(e.from);
        const tgt = nix.get(e.to);
        if (!src || !tgt || src.kind !== "object" || tgt.kind !== "action") return acc;
        const sLane = laneOf.get(e.from);
        const tLane = laneOf.get(e.to);
        if (!sLane || !tLane || sLane === tLane) return acc;
        return new Map([...acc, [e.from, [...(acc.get(e.from) ?? []), e.to]]]);
      }, new Map());

    return new Map(
      [...objectTargets.entries()]
        .filter(([, targets]) => targets.length === 1)
        .flatMap(([objectId, targets]) => {
          const target = nix.get(requireAt(targets, 0));
          return target ? [[objectId, { x: target.x }] as const] : [];
        }),
    );
  };
}

/** Pass 2: compact lower lanes horizontally so each member sits next to its predecessor. */
function compactLowerLanes(
  edges: readonly GEdge[],
  ctx: LayoutContext,
) {
  const { lanes, laneRankOf } = ctx;
  return (nodes: readonly GNode[]): PatchMap => {
    const nix = indexNodes(nodes);
    const incomingHofWidth = edges.reduce<ReadonlyMap<string, number>>((acc, e) => {
      if (!e.isObjectFlow || !e.isHof) return acc;
      const src = nix.get(e.from);
      const tgt = nix.get(e.to);
      if (!src || !tgt) return acc;
      const srcLane = laneRankOf.get(src.id);
      const tgtLane = laneRankOf.get(tgt.id);
      if (srcLane === undefined || tgtLane === undefined || srcLane === tgtLane) return acc;
      return new Map([...acc, [tgt.id, Math.max(acc.get(tgt.id) ?? 0, src.w)]]);
    }, new Map());

    // Compaction must apply patches as it goes (each member depends on the
    // previously-clamped predecessor), so we fold across patched node arrays.
    const compacted = lanes.slice(1).reduce<GNode[]>((accNodes, lane) => {
      const members = lane.members
        .map(id => indexNodes(accNodes).get(id))
        // eslint-disable-next-line functional/prefer-tacit -- type-guard annotation requires wrapper
        .filter((node): node is GNode => Boolean(node));
      return members.slice(1).reduce((innerNodes, cur, i) => {
        const inner = indexNodes(innerNodes);
        const prev  = inner.get(requireAt(members, i).id)!;
        const edge  = edges.find(e => e.from === prev.id && e.to === cur.id);
        const labelSpan = edge?.label
          ? Math.ceil(edge.label.length * EDGE_LABEL_CHAR_W) + EDGE_LABEL_PAD + 24
          : 40;
        const nodeDistance = prev.w / 2 + cur.w / 2 + labelSpan;
        const hofDistance  = (incomingHofWidth.get(prev.id) ?? 0) / 2
          + (incomingHofWidth.get(cur.id) ?? 0) / 2
          + 24;
        const desiredX = prev.x + Math.max(nodeDistance, hofDistance);
        const currentX = inner.get(cur.id)!.x;
        return currentX > desiredX
          ? applyPatches(innerNodes, new Map([[cur.id, { x: desiredX }]]))
          : innerNodes;
      }, accNodes);
    }, [...nodes]);

    // Diff compacted vs original to produce the patch map for this pass.
    return new Map(
      compacted.flatMap(c => {
        const orig = nix.get(c.id);
        return orig && orig.x !== c.x ? [[c.id, { x: c.x }] as const] : [];
      }),
    );
  };
}

/** Pass 3: re-align HOF objects above their target after compaction. */
function realignHofs(
  edges: readonly GEdge[],
  ctx: LayoutContext,
) {
  const { laneRankOf } = ctx;
  return (nodes: readonly GNode[]): PatchMap => {
    const nix = indexNodes(nodes);
    return edges.reduce<ReadonlyMap<string, NodePatch>>((acc, e) => {
      if (!e.isObjectFlow || !e.isHof) return acc;
      const src = nix.get(e.from);
      const tgt = nix.get(e.to);
      if (!src || !tgt) return acc;
      const srcLane = laneRankOf.get(src.id);
      const tgtLane = laneRankOf.get(tgt.id);
      if (srcLane === undefined || tgtLane === undefined || srcLane === tgtLane) return acc;
      return new Map([...acc, [src.id, { x: tgt.x }]]);
    }, emptyPatchMap);
  };
}

/** Pass 4: pull terminal top-lane object sinks toward their producing action. */
function pullTerminalSinks(
  edges: readonly GEdge[],
  ctx: LayoutContext,
) {
  const { laneRankOf, hasOutgoing } = ctx;
  return (nodes: readonly GNode[]): PatchMap => {
    const nix = indexNodes(nodes);
    return edges.reduce<ReadonlyMap<string, NodePatch>>((acc, e) => {
      if (!e.isObjectFlow || e.isHof) return acc;
      const src = nix.get(e.from);
      const tgt = nix.get(e.to);
      if (!src || !tgt || src.kind !== "action" || tgt.kind !== "object") return acc;
      const srcLane = laneRankOf.get(src.id);
      const tgtLane = laneRankOf.get(tgt.id);
      if (srcLane === undefined || tgtLane === undefined || srcLane <= tgtLane) return acc;
      if (hasOutgoing.has(tgt.id)) return acc;
      const desiredX = src.x + src.w / 2 + tgt.w / 2 + 72;
      return tgt.x > desiredX ? new Map([...acc, [tgt.id, { x: desiredX }]]) : acc;
    }, emptyPatchMap);
  };
}

/** Align members with the same declared order into shared columns. */
function alignLaneColumns(
  edges: readonly GEdge[],
  ctx: LayoutContext,
) {
  const { laneColumnOf } = ctx;
  return (nodes: readonly GNode[]): PatchMap => {
    const columns = [...new Set(laneColumnOf.values())].sort((a, b) => a - b);
    if (columns.length === 0) return emptyPatchMap;
    const widths = columns.map(column =>
      Math.max(0, ...nodes.filter(n => laneColumnOf.get(n.id) === column).map(n => n.w)));
    const positions = columns.reduce<number[]>((xs, column, i) => {
      const width = requireAt(widths, i);
      if (i === 0) return [30 + width / 2];
      const previous = requireAt(columns, i - 1);
      const gap = Math.max(LANE_COLUMN_GAP, ...edges.flatMap(({ from, to, label }) => {
        const a = laneColumnOf.get(from), b = laneColumnOf.get(to);
        const crossesGap = (a === previous && b === column) || (b === previous && a === column);
        return crossesGap && label ? [Math.ceil(label.length * EDGE_LABEL_CHAR_W) + EDGE_LABEL_PAD + 12] : [];
      }));
      return [...xs, requireAt(xs, i - 1) + requireAt(widths, i - 1) / 2 + gap + width / 2];
    }, []);
    const centerOf = new Map(columns.map((column, i) => [column, requireAt(positions, i)]));
    return new Map([...laneColumnOf].map(([id, column]) => [id, { x: centerOf.get(column)! }]));
  };
}

/**
 * Keep lanes as separate bands. Within a lane, members that overlap
 * (after the column alignments above) are stacked in top-to-bottom order; each
 * lane is then pushed below the one above it, leaving room for its header.
 */
function stackLanes(ctx: LayoutContext) {
  const { lanes, laneColumnOf } = ctx;
  const overlapping = (a: GNode, b: GNode): boolean =>
    Math.abs(a.x - b.x) < (a.w + b.w) / 2 + NODE_NODE && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + NODE_NODE;
  const top = (ns: readonly GNode[]): number => Math.min(...ns.map(n => n.y - n.h / 2));
  const bottom = (ns: readonly GNode[]): number => Math.max(...ns.map(n => n.y + n.h / 2));
  return (nodes: readonly GNode[]): PatchMap => {
    const nix = indexNodes(nodes);
    const { patches } = lanes.reduce(
      ({ patches: acc, floor }, lane) => {
        const laneNodes = lane.members.flatMap(id => nix.get(id) ?? []);
        const aligned = laneNodes.every(n => laneColumnOf.has(n.id));
        const baseline = LANE_HEADER_H + ALIGNED_HEADER_GAP - TOP_LANE_NODE_SHIFT
          + Math.max(0, ...laneNodes.map(n => n.h / 2));
        const members = aligned
          ? laneNodes.map(n => ({ ...n, y: baseline }))
          : sortBy(laneNodes, n => n.y);
        if (members.length === 0) return { patches: acc, floor };
        const stacked = members.reduce<GNode[]>((done, n) => {
          const blockers = done.filter(d => overlapping(d, n));
          const y = Math.max(n.y, ...blockers.map(d => d.y + d.h / 2 + NODE_NODE + n.h / 2));
          return [...done, { ...n, y }];
        }, []);
        const drop = Math.max(0, floor + LANE_BAND_GAP - top(stacked));
        const placed = stacked.map(n => ({ ...n, y: n.y + drop }));
        return {
          patches: new Map([...acc, ...placed.map(n => [n.id, { y: n.y }] as const)]),
          floor: bottom(placed),
        };
      },
      { patches: emptyPatchMap, floor: -Infinity },
    );
    return patches;
  };
}

/** Shift lane members vertically (top lane vs lower lanes). */
function shiftLaneMembersVertically(ctx: LayoutContext) {
  const { lanes, laneColumnOf } = ctx;
  return (nodes: readonly GNode[]): PatchMap => {
    const nix = indexNodes(nodes);
    const shiftMembers = (members: readonly string[], dy: number) =>
      members
        .filter(m => nix.has(m))
        .map(m => [m, { y: nix.get(m)!.y + dy }] as const);
    return new Map([
      ...shiftMembers(lanes[0]?.members ?? [], TOP_LANE_NODE_SHIFT),
      ...lanes.slice(1).flatMap(l => shiftMembers(
        l.members, laneColumnOf.size > 0 ? TOP_LANE_NODE_SHIFT : LOWER_LANE_NODE_SHIFT)),
    ]);
  };
}

export function adjustLanePositions(
  nodes: readonly GNode[],
  edges: readonly GEdge[],
  ctx: LayoutContext,
): GNode[] {
  const horizontalPasses = ctx.laneColumnOf.size > 0
    ? [alignLaneColumns(edges, ctx), realignHofs(edges, ctx)]
    : [realignHofs(edges, ctx), pullTerminalSinks(edges, ctx)];
  return runPasses(nodes, [
    alignCrossLaneObjects(edges, ctx),
    compactLowerLanes(edges, ctx),
    ...horizontalPasses,
    stackLanes(ctx),
    shiftLaneMembersVertically(ctx),
  ]);
}

// ── Canvas size & lane geometry ───────────────────────────────────────────

interface CanvasAndLanes {
  totalW: number;
  totalH: number;
  laneGeoms: LaneGeom[];
}

/** Compute final canvas size and lane band geometry from positioned nodes. */
export function computeCanvasAndLanes(
  nodes: readonly GNode[],
  ctx: LayoutContext,
  elkWidth: number,
  elkHeight: number,
): CanvasAndLanes {
  const { useLanes, lanes } = ctx;
  const nix = new Map(nodes.map(n => [n.id, n]));

  const totalW = useLanes
    ? Math.max(200, ...nodes.map(n => n.x + n.w / 2)) + 30
    : elkWidth;
  const totalH = useLanes
    ? Math.max(100, ...nodes.map(n => n.y + n.h / 2)) + 12
    : elkHeight;

  const laneBoxes = lanes.map(l => {
    const memberNodes = l.members.map(m => nix.get(m)).filter((n): n is GNode => n != null);
    const minY = memberNodes.length > 0 ? Math.min(...memberNodes.map(n => n.y - n.h / 2)) : 0;
    const maxY = memberNodes.length > 0 ? Math.max(...memberNodes.map(n => n.y + n.h / 2)) : 0;
    return { id: l.id, label: l.label, minY, maxY };
  });

  const laneOrder = sortBy(
    laneBoxes.map((b, i) => ({ b, i })),
    o => o.b.minY,
  );
  const rawExtents = laneOrder.map(({ b }) => ({ minY: b.minY, maxY: b.maxY }));

  const tops = rawExtents.map((curRaw, k) => {
    if (ctx.laneColumnOf.size > 0) {
      return Math.max(0, curRaw.minY - LANE_HEADER_H - ALIGNED_HEADER_GAP);
    }
    const prevRaw = rawExtents[k - 1];
    return prevRaw
      ? (prevRaw.maxY + curRaw.minY) / 2
      : Math.max(0, curRaw.minY - LANE_PAD_Y - LANE_HEADER_H - TOP_LANE_CLEARANCE);
  });
  const adjustedBoxes = laneOrder.map(({ b }, k) => {
    const top = requireAt(tops, k);
    const bot = tops[k + 1] ?? Math.min(totalH, b.maxY + LANE_PAD_Y);
    return { ...b, minY: top, maxY: bot };
  });

  // Re-order back to lane declaration order
  const adjustedByIdx = new Map(laneOrder.map(({ i }, k) => [i, adjustedBoxes[k]]));
  const laneGeoms: LaneGeom[] = laneBoxes.map((_, i) => {
    const b = adjustedByIdx.get(i) ?? requireAt(laneBoxes, i);
    return {
      id:    b.id,
      label: b.label,
      x:     0,
      y:     b.minY,
      w:     totalW,
      h:     Math.max(0, b.maxY - b.minY),
    };
  });

  return { totalW, totalH, laneGeoms };
}

// ── Edge path extraction ──────────────────────────────────────────────────

/** Extract routed polylines from ELK's edge sections. */
export function extractEdgePaths(
  elkResult: ElkResult,
  elkEdgeIdToOrig: ReadonlyMap<string, number>,
  edgeCount: number,
): EdgePolyline[] {
  const edgeMap = new Map(
    (elkResult.edges ?? []).flatMap(re => {
      const origIdx = elkEdgeIdToOrig.get(re.id);
      if (origIdx === undefined) return [];
      const sec = re.sections?.[0];
      if (!sec) return [];
      const pts: [number, number][] = [
        [sec.startPoint.x, sec.startPoint.y],
        ...(sec.bendPoints ?? []).map(p => [p.x, p.y] as [number, number]),
        [sec.endPoint.x, sec.endPoint.y],
      ];
      return [[origIdx, pts] as const];
    }),
  );
  return times(edgeCount, i => edgeMap.get(i) ?? []);
}

// ── Edge rewriting: arrow approach ────────────────────────────────────────

/**
 * Make the final straight run of a wire at least `minLength` long so the
 * arrowhead has room and keeps its direction.  The run before the final bend
 * moves outward with that bend; a wire without such a run is left alone.
 */
export function ensureArrowApproach(pts: EdgePolyline, minLength: number = ARROW_APPROACH): EdgePolyline {
  if (pts.length < 4) return pts;
  const [ax, ay] = requireAt(pts, pts.length - 3);
  const [bx, by] = requireAt(pts, pts.length - 2);
  const [ex, ey] = requireAt(pts, pts.length - 1);
  const len = Math.hypot(ex - bx, ey - by);
  if (len === 0 || len >= minLength) return pts;
  const ux = (ex - bx) / len, uy = (ey - by) / len;
  const perpendicular = Math.abs((bx - ax) * ux + (by - ay) * uy) < 0.01;
  if (!perpendicular) return pts;
  const shift = len - minLength;
  const moved = (p: readonly [number, number]): [number, number] => [p[0] + ux * shift, p[1] + uy * shift];
  return pts.map((p, i) => i === pts.length - 3 || i === pts.length - 2 ? moved(p) : p);
}

// ── Edge rewriting: note attachments ──────────────────────────────────────

/**
 * Redraw each note's attachment line between the facing side midpoints of the
 * note and its target, so it touches both borders away from the corners.
 */
export function attachNotes(
  edges: readonly GEdge[],
  edgePaths: readonly EdgePolyline[],
  ctx: LayoutContext,
): EdgePolyline[] {
  return edgePaths.map((path, i) => {
    const e = requireAt(edges, i);
    const note = ctx.nodeIndex.get(e.from);
    const target = ctx.nodeIndex.get(e.to);
    if (!e.isNoteAttachment || !note || !target) return path;
    // A note whose centre lies above or below its target attaches on the free
    // top / bottom side, as does one that would otherwise land on a pin side.
    const pinSides = new Set([
      ...Object.values(target.pinBoxes?.in ?? {}),
      ...Object.values(target.pinBoxes?.out ?? {}),
    ].map(b => b.side));
    const sideward: Vec = [target.x > note.x ? 1 : -1, 0];
    const horizontalSide: Side = sideward[0] > 0 ? "W" : "E"; // side of the target facing the note
    const apart = Math.abs(note.y - target.y) > target.h / 2 || pinSides.has(horizontalSide);
    const toward: Vec = apart ? [0, target.y > note.y ? 1 : -1] : sideward;
    const portOn = (n: GNode, outward: Vec): Port => ({
      point: [n.x + outward[0] * n.w / 2, n.y + outward[1] * n.h / 2],
      outward,
    });
    const from = portOn(note, toward);
    const to = portOn(target, [-toward[0], -toward[1]]);
    return routeBetween(from, to, 0);
  });
}

// ── Edge rewriting: same-lane straightening ───────────────────────────────

const SIDES: readonly Vec[] = [[1, 0], [0, 1], [-1, 0], [0, -1]];

/**
 * Where a node can attach a wire, best first: its pin when it has one, else
 * the middle of each side, starting with the side facing `toward`.
 */
function attachPorts(
  n: GNode,
  direction: "in" | "out",
  pin: string | undefined,
  toward: Port | Point,
  rankdir: "LR" | "TB",
): Port[] {
  const anchor = pin === undefined ? undefined : findPinAnchor(n, direction, pin, rankdir);
  if (anchor) return [{ point: [anchor.x, anchor.y], outward: anchor.outward }];
  const [tx, ty] = "point" in toward ? toward.point : toward;
  // Prefer the axis the other port enters on, if it has one.
  const vertical = "outward" in toward
    ? toward.outward[0] === 0
    : Math.abs(ty - n.y) > Math.abs(tx - n.x);
  const facing: Vec = vertical ? [0, ty >= n.y ? 1 : -1] : [tx >= n.x ? 1 : -1, 0];
  const rest = SIDES.filter(v => v[0] !== facing[0] || v[1] !== facing[1]);
  return [facing, ...rest].map(outward => ({
    point: [n.x + outward[0] * n.w / 2, n.y + outward[1] * n.h / 2] as Point,
    outward,
  }));
}

/**
 * Rewrite edge polylines for lane diagrams, where layout moves nodes after
 * ELK has routed:
 * - Object flows between actions and objects → rebuilt between the real pin /
 *   border points (arriving along the pin's outward axis) and routed around
 *   other nodes.
 *
 * Only called when `ctx.useLanes` is true.
 */
export function straightenLaneEdges(
  edges: readonly GEdge[],
  edgePaths: readonly EdgePolyline[],
  ctx: LayoutContext,
): EdgePolyline[] {
  const { rankdir } = ctx;
  const nix = new Map(ctx.nodeIndex);
  const obstacles = [...nix.values()].filter(n => n.kind === "action" || n.kind === "object");

  return edgePaths.map((path, i) => {
    const e = requireAt(edges, i);
    const src = nix.get(e.from);
    const tgt = nix.get(e.to);
    if (!src || !tgt || path.length < 2) return path;
    const rebuildable = (n: GNode): boolean => n.kind === "action" || n.kind === "object";
    if (!e.isObjectFlow || !rebuildable(src) || !rebuildable(tgt)) return path;

    // The nodes moved after ELK routed, so connect the real attachment points again.
    const others = obstacles.filter(n => n.id !== src.id && n.id !== tgt.id).map(boxOf);
    const targets = attachPorts(tgt, "in", e.dstPin, [src.x, src.y], rankdir);
    const sources = attachPorts(src, "out", e.srcPin, targets[0]!, rankdir);
    const options = sources.flatMap(s => targets.map(t => [s, t] as const));
    const clearRoute = options.reduce<Point[] | undefined>(
      (found, [s, t]) => found ?? findClearRoute(s, t, others, LANE_WIRE_CLEARANCE),
      undefined,
    );
    return (clearRoute ?? routeBetween(sources[0]!, targets[0]!));
  });
}

// ── Edge rewriting: decision → merge snapping ─────────────────────────────

/**
 * Snap decision→merge polylines onto a single shared rail.
 * Returns new edges (with `labelNearSource = true` set) and new edgePaths.
 */
export function snapDecisionMergeEdges(
  edges: readonly GEdge[],
  edgePaths: readonly EdgePolyline[],
  ctx: LayoutContext,
): { snappedEdges: GEdge[]; snappedPaths: EdgePolyline[] } {
  const { nodeIndex, rankdir } = ctx;

  const snappedEdges = edges.map((e, i) => {
    const src = nodeIndex.get(e.from);
    const tgt = nodeIndex.get(e.to);
    if (!src || !tgt || src.kind !== "decision" || tgt.kind !== "merge") return e;
    const path = requireAt(edgePaths, i);
    if (path.length < 2) return e;
    return { ...e, labelNearSource: true };
  });

  const snappedPaths = edgePaths.map((path, i) => {
    const e = requireAt(edges, i);
    const src = nodeIndex.get(e.from);
    const tgt = nodeIndex.get(e.to);
    if (!src || !tgt || src.kind !== "decision" || tgt.kind !== "merge") return path;
    if (path.length < 2) return path;
    const [sx, sy] = requireAt(path, 0);
    const [tx, ty] = requireAt(path, path.length - 1);
    if (rankdir === "LR") {
      return sx === tx
        ? ([[sx, sy], [tx, ty]] as EdgePolyline)
        : ([[sx, sy], [sx, ty], [tx, ty]] as EdgePolyline);
    }
    return sy === ty
      ? ([[sx, sy], [tx, ty]] as EdgePolyline)
      : ([[sx, sy], [tx, sy], [tx, ty]] as EdgePolyline);
  });

  return { snappedEdges, snappedPaths };
}

// ── Main pipeline ─────────────────────────────────────────────────────────

// elkjs is CommonJS with ESM-style typings; under NodeNext the default import is
// `module.exports`, which the bundle also exposes as `.default`.
const elk = new ElkBundle.default();

async function runElk(
  nodes: readonly GNode[], edges: readonly GEdge[], ctx: LayoutContext, widths?: ReadonlyMap<string, number>,
) {
  const { graph, elkEdgeIdToOrig, nodes: resolvedNodes } = buildElkGraph(nodes, edges, ctx, widths);
  const result = (await elk.layout(graph as never)) as ElkResult;
  return { result, elkEdgeIdToOrig, positioned: applyElkPositions(result, resolvedNodes, ctx) };
}

function parallelActionLayout(nodes: readonly GNode[], edges: readonly GEdge[]) {
  const byId = indexBy(nodes, n => n.id);
  const targets = new Set(edges.map(e => e.to));
  const branches = nodes.flatMap(node => {
    if (node.kind !== "action" || node.inPins.length === 0) return [];
    const incoming = edges.filter(e => e.to === node.id);
    const inputs = node.inPins.flatMap(pin => {
      const feeds = incoming.filter(e => e.isObjectFlow && e.dstPin === pin);
      const feed = feeds[0];
      const source = feed && byId.get(feed.from);
      return feeds.length === 1 && source?.kind === "object" && !targets.has(source.id)
        && node.pinBoxes?.in[pin]?.side === "W" ? [{ pin, source }] : [];
    });
    return inputs.length === node.inPins.length && incoming.length === inputs.length
      ? [{ node, inputs, sources: new Set(inputs.map(input => input.source.id)) }] : [];
  });
  return branches.flatMap(({ node, inputs, sources }) => {
    const peers = branches.filter(peer => peer.node.id !== node.id
      && Math.abs(peer.node.x - node.x) < (peer.node.w + node.w) / 2
      && [...sources].filter(id => peer.sources.has(id)).length
        >= Math.min(2, sources.size, peer.sources.size));
    if (peers.length === 0) return [];
    const width = Math.max(node.w, ...peers.map(peer => peer.node.w));
    const inPins = sortBy(inputs, input => input.source.y).map(input => input.pin);
    return [{ id: node.id, inPins, width, changed: width > node.w || inPins.some((pin, i) => pin !== node.inPins[i]) }];
  });
}

/** Give blocks of the same class that share a column the column's widest width. */
function columnWidths(nodes: readonly GNode[]): ReadonlyMap<string, number> {
  const blocks = nodes.filter(n => (n.kind === "action" || n.kind === "object") && !n.boundaryPort);
  const classOf = (n: GNode) => `${n.kind}:${n.isHof}`;
  return new Map(blocks.flatMap(node => {
    const column = blocks.filter(other => classOf(other) === classOf(node)
      && Math.abs(other.x - node.x) < Math.min(other.w, node.w) / 2);
    const width = Math.max(...column.map(other => other.w));
    return column.length > 1 && width > node.w ? [[node.id, width] as const] : [];
  }));
}

function outputOrders(nodes: readonly GNode[], edges: readonly GEdge[]): ReadonlyMap<string, string[]> {
  const byId = indexBy(nodes, n => n.id);
  return new Map(nodes.flatMap(node => {
    if (node.outPins.length < 2) return [];
    const outputs = node.outPins.flatMap(pin => {
      if (node.pinBoxes?.out[pin]?.side !== "E") return [];
      const feeds = edges.filter(e => e.isObjectFlow && e.from === node.id && e.srcPin === pin);
      const feed = feeds[0];
      const target = feed && byId.get(feed.to);
      const input = feed?.dstPin === undefined ? undefined : target?.pinBoxes?.in[feed.dstPin];
      if (feeds.length !== 1 || !target || target.x <= node.x || input?.side !== "W") return [];
      return [{ pin, targetY: target.y - target.h / 2 + input.y + PIN_SZ / 2 }];
    });
    if (outputs.length !== node.outPins.length) return [];
    const ordered = sortBy(outputs, output => output.targetY).map(output => output.pin);
    return ordered.some((pin, i) => pin !== node.outPins[i]) ? [[node.id, ordered] as const] : [];
  }));
}

function inputOrders(nodes: readonly GNode[], edges: readonly GEdge[], rankdir: "LR" | "TB"): ReadonlyMap<string, string[]> {
  const byId = indexBy(nodes, n => n.id);
  const horizontal = rankdir === "LR";
  const forward = horizontal ? "x" : "y";
  const across = horizontal ? "y" : "x";
  const size = horizontal ? "h" : "w";
  const inputSide = defaultPinSide("in", rankdir);
  const outputSide = defaultPinSide("out", rankdir);
  return new Map(nodes.flatMap(node => {
    if (node.inPins.length < 2) return [];
    const incoming = edges.filter(edge => edge.isObjectFlow && edge.to === node.id);
    if (incoming.length !== node.inPins.length) return [];
    const sources = node.inPins.flatMap(pin => {
      const feeds = incoming.filter(edge => edge.dstPin === pin);
      const edge = feeds[0];
      const source = edge && byId.get(edge.from);
      if (feeds.length !== 1 || !source || source[forward] >= node[forward]
        || node.pinBoxes?.in[pin]?.side !== inputSide) return [];
      const sourcePin = edge.srcPin === undefined ? undefined : source.pinBoxes?.out[edge.srcPin];
      if (source.kind === "action" && sourcePin?.side !== outputSide) return [];
      const position = sourcePin
        ? source[across] - source[size] / 2 + sourcePin[across] + PIN_SZ / 2
        : source[across];
      return [{ pin, position }];
    });
    if (sources.length !== node.inPins.length) return [];
    const ordered = sortBy(sources, source => source.position).map(source => source.pin);
    return ordered.some((pin, i) => pin !== node.inPins[i]) ? [[node.id, ordered] as const] : [];
  }));
}

function countRouteCrossings(layout: Awaited<ReturnType<typeof runElk>>, edgeCount: number): number {
  const paths = extractEdgePaths(layout.result, layout.elkEdgeIdToOrig, edgeCount);
  const segments = paths.flatMap((path, wire) => path.slice(1).map((b, i) => ({
    wire, a: requireAt(path, i), b,
  })));
  const vertical = segments.filter(({ a, b }) => a[0] === b[0] && a[1] !== b[1]);
  return segments.reduce((count, { a, b, wire }) => a[1] !== b[1] ? count
    : count + vertical.filter(v => v.wire !== wire && !pathClearsBoxes([a, b], [{
      x0: v.a[0], x1: v.a[0], y0: Math.min(v.a[1], v.b[1]), y1: Math.max(v.a[1], v.b[1]),
    }])).length, 0);
}

/** Run ELK layered placement and orthogonal routing without mutating the inputs. */
export async function layoutGraph(
  nodes: readonly GNode[],
  edges: readonly GEdge[],
  rankdir: "LR" | "TB" = "LR",
  lanes: readonly LaneSpec[] = [],
): Promise<LayoutResult> {
  if (nodes.length === 0) {
    return { width: 200, height: 100, nodes: [], edgePaths: edges.map(() => []), lanes: [] };
  }

  // Ensure widths/heights are up to date with current label content.
  const sizedNodes = nodes.map(n => {
    if (n.kind === "action") return n; // Action sizing depends on the resolved pin sides.
    const [w, h] = nodeDims(n);
    return { ...n, w, h };
  });

  const ctx = buildContext(sizedNodes, edges, rankdir, lanes);
  const first = await runElk(sizedNodes, edges, ctx);
  const parallel = rankdir === "LR" && !ctx.useLanes ? parallelActionLayout(first.positioned, edges) : [];
  const byId = indexBy(parallel, branch => branch.id);
  const canOrderIbdPins = rankdir === "LR" && !ctx.useLanes && nodes.some(n => n.boundaryPort);
  const outputs = canOrderIbdPins ? outputOrders(first.positioned, edges) : new Map<string, string[]>();
  const orderedNodes = sizedNodes.map(n => ({
    ...n, inPins: byId.get(n.id)?.inPins ?? n.inPins, outPins: outputs.get(n.id) ?? n.outPins,
  }));
  const parallelWidths = new Map(parallel.map(branch => [branch.id, branch.width] as const));
  const unaligned = outputs.size > 0 || parallel.some(branch => branch.changed)
    ? await runElk(orderedNodes, edges, ctx, parallelWidths) : first;
  // Equal column widths are worth it only when they do not make the diagram wider.
  const columns = rankdir === "LR" && !ctx.useLanes ? columnWidths(first.positioned) : new Map<string, number>();
  const widths = new Map([...parallelWidths, ...[...columns].map(([id, width]) =>
    [id, Math.max(width, parallelWidths.get(id) ?? 0)] as const)]);
  const widened = orderedNodes.map(n => n.kind === "object" && columns.has(n.id) ? { ...n, w: columns.get(n.id) ?? n.w } : n);
  const aligned = columns.size > 0 ? await runElk(widened, edges, ctx, widths) : undefined;
  const keepColumns = aligned !== undefined && (aligned.result.width ?? 0) <= (unaligned.result.width ?? 0) + 0.5;
  const baseline = keepColumns ? aligned : unaligned;
  const sizedForInputs = keepColumns ? widened : orderedNodes;
  const sizes = keepColumns ? widths : parallelWidths;
  const inputs = canOrderIbdPins || (rankdir === "TB" && !ctx.useLanes)
    ? inputOrders(baseline.positioned, edges, rankdir) : new Map<string, string[]>();
  const candidate = inputs.size > 0
    ? await runElk(sizedForInputs.map(n => ({ ...n, inPins: inputs.get(n.id) ?? n.inPins })), edges, ctx, sizes)
    : undefined;
  const { result: elkResult, elkEdgeIdToOrig, positioned } = candidate
    && countRouteCrossings(candidate, edges.length) < countRouteCrossings(baseline, edges.length)
    ? candidate : baseline;
  const adjusted = ctx.useLanes ? adjustLanePositions(positioned, edges, ctx) : positioned;

  // Rebuild context with adjusted node positions for edge rewriting
  const ctx2 = { ...ctx, nodeIndex: indexBy(adjusted, n => n.id) };

  const { totalW, totalH, laneGeoms } = computeCanvasAndLanes(
    adjusted, ctx2, elkResult.width ?? 200, elkResult.height ?? 100,
  );

  const rawPaths = extractEdgePaths(elkResult, elkEdgeIdToOrig, edges.length);
  const lanePaths = ctx.useLanes ? straightenLaneEdges(edges, rawPaths, ctx2) : rawPaths;
  const { snappedPaths: snapped } = snapDecisionMergeEdges(edges, lanePaths, ctx2);
  const snappedPaths = attachNotes(edges, snapped, ctx2).map((path, i) =>
    requireAt(edges, i).isNoteAttachment ? path : ensureArrowApproach(path));

  const layout = { width: totalW, height: totalH, nodes: adjusted, edgePaths: snappedPaths, lanes: laneGeoms };
  return parallel.length === 0 ? layout : straightenHorizontalInputs(layout, edges, new Set(byId.keys()));
}
