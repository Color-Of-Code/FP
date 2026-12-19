import ElkBundle from "elkjs/lib/elk.bundled.js";
import { times } from "../lib/fp.ts";
import { defaultPinSide, nodePinSlots, type PinSlot } from "../pin-geometry.ts";
import {
  nodeDims, PIN_SZ, EDGE_EDGE, EDGE_LABEL, EDGE_LABEL_CHAR_W, EDGE_LABEL_PAD,
  EDGE_NODE, EDGE_NODE_BETWEEN_LAYERS, NODE_NODE, NODE_NODE_BETWEEN_LAYERS, PIN_PIN,
  type GNode, type GEdge, type PinSides, type Side,
} from "../types.ts";
import type { LayoutContext } from "./context.ts";
import type { EdgePolyline } from "./types.ts";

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

const ELK_SIDE: Readonly<Record<Side, string>> = { N: "NORTH", S: "SOUTH", E: "EAST", W: "WEST" };
const EDGE_LABEL_H = 14;
const LANE_TOP = 14;
const LANE_ROW = 74;

/**
 * Position of a pin in ELK's fixed port order, which runs clockwise from the
 * top-left: top side left→right, east top→bottom, bottom right→left, west
 * bottom→top. The first pin declared on a side is the top / leftmost one.
 */
const clockwiseRank = ({ side, index, total }: PinSlot): number =>
  side === "N" ? index
  : side === "E" ? 1000 + index
  : side === "S" ? 2000 + (total - 1 - index)
  : 3000 + (total - 1 - index);

const portIdOf = (nodeId: string, side: "in" | "out", pin: string): string =>
  `${nodeId}__${side}__${pin}`;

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
function buildElkGraph(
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
    // Control-flow edges attach to zero-size ports on the top side (east side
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

  const rootLayoutOptions = buildRootLayoutOptions(ctx.direction, useLanes, !useLanes && parallelComponents(nodes, edges));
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

/** Return nodes with ELK-computed centre coordinates applied. */
function applyElkPositions(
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

// elkjs is CommonJS with ESM-style typings; under NodeNext the default import is
// `module.exports`, which the bundle also exposes as `.default`.
const elk = new ElkBundle.default();

export async function runElk(
  nodes: readonly GNode[], edges: readonly GEdge[], ctx: LayoutContext, widths?: ReadonlyMap<string, number>,
) {
  const { graph, elkEdgeIdToOrig, nodes: resolvedNodes } = buildElkGraph(nodes, edges, ctx, widths);
  const result = (await elk.layout(graph as never)) as ElkResult;
  return { result, elkEdgeIdToOrig, positioned: applyElkPositions(result, resolvedNodes, ctx) };
}
