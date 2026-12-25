import { indexBy, O, RA, pipe, requireAt, sortBy } from "../lib/fp.ts";
import { resizeHeight } from "../lib/geometry.ts";
import {
  ACTION_RX, ARROW_APPROACH, EDGE_LABEL_CHAR_W, EDGE_LABEL_PAD, isHofFlow, isNoteAttachment,
  isObjectFlow, NODE_NODE, PIN_SZ,
  type GEdge, type GNode,
} from "../types.ts";
import { objectFlowsAt, resolveCrossLaneEndpoints, type LayoutContext } from "./context.ts";
import { findPinAnchor, repositionPins, requiredPinHeight } from "./pin-geometry.ts";
import type { LaneGeom, LaneSpec } from "./types.ts";

const LANE_PAD_Y = 12;
const LANE_HEADER_H = 18;
const ALIGNED_HEADER_GAP = 8;
const TOP_LANE_CLEARANCE = 10;
const LANE_COLUMN_GAP = 2 * ARROW_APPROACH;
/** Default gap between the bottom of one lane's content and the top of the next (header included). */
const LANE_BAND_GAP = 40;
const TOP_LANE_NODE_SHIFT = 8;
const LOWER_LANE_NODE_SHIFT = 14;

type NodePatch = Partial<Pick<GNode, "x" | "y" | "h" | "pinPlacements">>;
type PatchMap = ReadonlyMap<string, NodePatch>;

const emptyPatchMap: PatchMap = new Map();

const indexNodes = (ns: readonly GNode[]): ReadonlyMap<string, GNode> =>
  indexBy(ns, n => n.id);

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

/** Column-align cross-lane object→action edges with a single target. */
function alignCrossLaneObjects(
  edges: readonly GEdge[],
  ctx: LayoutContext,
) {
  return (nodes: readonly GNode[]): PatchMap => {
    const nix = indexNodes(nodes);
    const resolveEndpoints = resolveCrossLaneEndpoints(nix, ctx.laneRankOf);
    const crossLaneFlows = edges
      .filter(isObjectFlow)
      .filter(e => {
        return pipe(
          resolveEndpoints(e),
          O.exists(({ source, target }) =>
            source.kind === "object" && target.kind === "action"),
        );
      });
    const objectTargets = Map.groupBy(crossLaneFlows, e => e.from);

    return new Map(
      [...objectTargets.entries()]
        .filter(([, targets]) => targets.length === 1)
        .flatMap(([objectId, targets]) => {
          const target = nix.get(requireAt(targets, 0).to);
          return target ? [[objectId, { x: target.x }] as const] : [];
        }),
    );
  };
}

/** Compact lower lanes horizontally so each member sits next to its predecessor. */
function compactLowerLanes(
  edges: readonly GEdge[],
  ctx: LayoutContext,
) {
  const { lanes, laneRankOf } = ctx;
  return (nodes: readonly GNode[]): PatchMap => {
    const nix = indexNodes(nodes);
    const resolveEndpoints = resolveCrossLaneEndpoints(nix, laneRankOf);
    const incomingHofWidth = pipe(
      edges,
      RA.filterMap(edge => {
        if (!isHofFlow(edge)) return O.none;
        return pipe(
          resolveEndpoints(edge),
          O.map(({ source, target }) => ({ targetId: target.id, width: source.w })),
        );
      }),
      hofFlows => new Map([...Map.groupBy(hofFlows, flow => flow.targetId)].map(([id, flows]) =>
        [id, Math.max(0, ...flows.map(flow => flow.width))])),
    );

    const patches = new Map<string, NodePatch>();
    lanes.slice(1).forEach(lane => {
      const members = lane.members
        .flatMap(id => nix.get(id) ?? []);
      members.reduce<GNode | undefined>((prev, node) => {
        const patchedX = patches.get(node.id)?.x;
        const cur = patchedX === undefined ? node : { ...node, x: patchedX };
        if (!prev) return cur;
        const edge = edges.find(e => e.from === prev.id && e.to === cur.id);
        const labelSpan = edge && !isNoteAttachment(edge) && edge.label
          ? Math.ceil(edge.label.length * EDGE_LABEL_CHAR_W) + EDGE_LABEL_PAD + 24
          : 40;
        const nodeDistance = prev.w / 2 + cur.w / 2 + labelSpan;
        const hofDistance = (incomingHofWidth.get(prev.id) ?? 0) / 2
          + (incomingHofWidth.get(cur.id) ?? 0) / 2
          + 24;
        const desiredX = prev.x + Math.max(nodeDistance, hofDistance);
        if (cur.x > desiredX) {
          // eslint-disable-next-line functional/immutable-data -- local accumulator avoids copying the patch map per member
          patches.set(cur.id, { x: desiredX });
          return { ...cur, x: desiredX };
        }
        return cur;
      }, undefined);
    });
    return patches;
  };
}

/** Re-align HOF objects above their target after compaction. */
function realignHofs(
  edges: readonly GEdge[],
  ctx: LayoutContext,
) {
  const { laneRankOf } = ctx;
  return (nodes: readonly GNode[]): PatchMap => {
    const nix = indexNodes(nodes);
    const resolveEndpoints = resolveCrossLaneEndpoints(nix, laneRankOf);
    const alignedHofs = pipe(
      edges,
      RA.filterMap(edge => {
        if (!isHofFlow(edge)) return O.none;
        return pipe(
          resolveEndpoints(edge),
          O.map(({ source, target }) => [source.id, { x: target.x }] as const),
        );
      }),
    );
    return new Map(alignedHofs);
  };
}

/** Pull terminal top-lane object sinks toward their producing action. */
function pullTerminalSinks(
  edges: readonly GEdge[],
  ctx: LayoutContext,
) {
  const { laneRankOf, hasOutgoing } = ctx;
  return (nodes: readonly GNode[]): PatchMap => {
    const nix = indexNodes(nodes);
    const resolveEndpoints = resolveCrossLaneEndpoints(nix, laneRankOf);
    const sinkPatches = pipe(
      edges,
      RA.filterMap(edge => {
        if (!isObjectFlow(edge) || edge.isHof) return O.none;
        return pipe(
          resolveEndpoints(edge),
          O.filter(({ source, target, sourceRank, targetRank }) =>
            source.kind === "action" && target.kind === "object"
            && sourceRank > targetRank && !hasOutgoing.has(target.id)),
          O.map(({ source, target }) => ({
            targetId: target.id,
            desiredX: source.x + source.w / 2 + target.w / 2 + 72,
            currentX: target.x,
          })),
          O.filter(({ desiredX, currentX }) => currentX > desiredX),
          O.map(({ targetId, desiredX }) => [targetId, { x: desiredX }] as const),
        );
      }),
    );
    return new Map(sinkPatches);
  };
}

/** Align a terminal result with the HOF supplying its producer when space permits. */
function alignTerminalSinks(edges: readonly GEdge[], ctx: LayoutContext) {
  return (nodes: readonly GNode[]): PatchMap => {
    const nix = indexNodes(nodes);
    const patches = edges.flatMap(edge => {
      if (!isObjectFlow(edge) || ctx.hasOutgoing.has(edge.to)) return [];
      const source = nix.get(edge.from);
      const sink = nix.get(edge.to);
      const lane = ctx.laneRankOf.get(edge.to);
      if (source?.kind !== "action" || sink?.kind !== "object"
        || lane === undefined || lane >= (ctx.laneRankOf.get(source.id) ?? -1)) return [];
      const hofs = edges.filter(isHofFlow).filter(e =>
        e.to === source.id && ctx.laneRankOf.get(e.from) === lane)
        .flatMap(e => nix.get(e.from) ?? []);
      if (hofs.length !== 1) return [];
      const y = requireAt(hofs, 0).y;
      const overlaps = nodes.some(n => n.id !== sink.id && ctx.laneRankOf.get(n.id) === lane
        && Math.abs(n.x - sink.x) < (n.w + sink.w) / 2 + NODE_NODE
        && Math.abs(n.y - y) < (n.h + sink.h) / 2 + NODE_NODE);
      return overlaps ? [] : [[sink.id, { y }] as const];
    });
    return new Map(patches);
  };
}

const edgeLabelWidth = (label: string): number =>
  Math.ceil(label.length * EDGE_LABEL_CHAR_W) + EDGE_LABEL_PAD + 12;

/**
 * Horizontal gap between two adjacent aligned columns. Labeled wires need
 * their label width; wires fanning into one node also need room to bend.
 */
function columnGap(
  edges: readonly GEdge[],
  laneColumnOf: LayoutContext["laneColumnOf"],
  previous: number,
  column: number,
): number {
  const crossing = edges.filter(edge => !isNoteAttachment(edge)).filter(edge => {
    const a = laneColumnOf.get(edge.from), b = laneColumnOf.get(edge.to);
    return (a === previous && b === column) || (b === previous && a === column);
  });
  const fansIn = (edge: GEdge): boolean => crossing.filter(other => other.to === edge.to).length > 1;
  return Math.max(LANE_COLUMN_GAP, ...crossing.flatMap(edge =>
    edge.label ? [edgeLabelWidth(edge.label) + (fansIn(edge) ? LANE_COLUMN_GAP : 0)] : []));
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
      const gap = columnGap(edges, laneColumnOf, requireAt(columns, i - 1), column);
      return [...xs, requireAt(xs, i - 1) + requireAt(widths, i - 1) / 2 + gap + width / 2];
    }, []);
    const centerOf = new Map(columns.map((column, i) => [column, requireAt(positions, i)]));
    return new Map([...laneColumnOf].map(([id, column]) => [id, { x: centerOf.get(column)! }]));
  };
}

function hasStackedColumns(lane: LaneSpec, { laneColumnOf }: LayoutContext): boolean {
  const columns = lane.members.map(id => laneColumnOf.get(id));
  return !columns.includes(undefined) && new Set(columns).size < columns.length;
}

const stackedLaneInset = (label: string | undefined): number =>
  LANE_PAD_Y + (label ? LANE_HEADER_H : 0);

function stackColumn(column: readonly GNode[]): GNode[] {
  const tops = pipe(column, RA.scanLeft(0, (y, node) => y + node.h + NODE_NODE));
  const height = requireAt(tops, column.length) - NODE_NODE;
  return column.map((node, i) => ({ ...node, y: requireAt(tops, i) + (node.h - height) / 2 }));
}

/** Match named west pins to a stack of inputs without moving the action off the lane centre. */
function fitStackedInputs(
  node: GNode,
  members: ReadonlyMap<string, GNode>,
  ctx: LayoutContext,
): GNode {
  const pins = node.pinPlacements;
  if (!pins || node.inPins.length < 2 || Object.values(pins.out).some(pin => pin.side !== "RIGHT")) return node;
  const incoming = objectFlowsAt(ctx.incomingEdges, node.id);
  const feeds = incoming.flatMap(edge => {
    const source = members.get(edge.from);
    const input = edge.dstPin;
    const placement = input === undefined ? undefined : pins.in[input];
    if (!source || source.x >= node.x || input === undefined || placement?.side !== "LEFT") return [];
    if (source.kind === "object" && !source.boundaryPort) return [{ input, placement, source, y: source.y }];
    const anchor = edge.srcPin === undefined ? undefined : findPinAnchor(source, "out", edge.srcPin);
    return source.kind === "action" && anchor?.outward[0] === 1
      ? [{ input, placement, source, y: anchor.y }]
      : [];
  });
  if (feeds.length !== incoming.length || new Set(feeds.map(f => f.input)).size !== node.inPins.length
    || new Set(feeds.map(f => f.source.id)).size !== feeds.length
    || new Set(feeds.map(f => f.source.x)).size !== 1) return node;

  const clearance = ACTION_RX + PIN_SZ / 2;
  const h = requiredPinHeight(node.h, node.y, feeds.map(f => f.y), clearance);
  const inputs = Object.fromEntries(feeds.map(({ input, placement }) => [input, placement]));
  const positions = new Map(feeds.map(({ input, y }) => [input, y - node.y]));
  return {
    ...resizeHeight(node, h),
    pinPlacements: {
      in: repositionPins(inputs, 0, positions),
      out: repositionPins(pins.out, 0),
    },
  };
}

/** Move a single east output pin level with the stacked object it feeds. */
function fitStackedOutput(
  node: GNode,
  members: ReadonlyMap<string, GNode>,
  ctx: LayoutContext,
): GNode {
  const pins = node.pinPlacements;
  const outputs = Object.entries(pins?.out ?? {});
  const [entry] = outputs;
  if (!pins || !entry || outputs.length !== 1) return node;
  const [output, box] = entry;
  const outgoing = objectFlowsAt(ctx.outgoingEdges, node.id);
  const targets = outgoing.flatMap(e => members.get(e.to) ?? []);
  const target = targets[0];
  if (box.side !== "RIGHT" || outgoing.length !== 1 || !target || target.x <= node.x
    || target.kind !== "object" || target.boundaryPort || target.y === node.y) return node;

  const clearance = ACTION_RX + PIN_SZ / 2;
  const h = requiredPinHeight(node.h, node.y, [target.y], clearance);
  return {
    ...resizeHeight(node, h),
    pinPlacements: {
      in: repositionPins(pins.in, 0),
      out: repositionPins({ [output]: box }, 0, new Map([[output, target.y - node.y]])),
    },
  };
}

/** Stack overlapping members, then place each lane below the previous lane's content. */
/* eslint-disable functional/immutable-data -- local patch accumulation avoids copying a map for each node */
function stackLanes(ctx: LayoutContext) {
  const { lanes, laneColumnOf } = ctx;
  const overlapping = (a: GNode, b: GNode): boolean =>
    Math.abs(a.x - b.x) < (a.w + b.w) / 2 + NODE_NODE && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + NODE_NODE;
  const top = (ns: readonly GNode[]): number => Math.min(...ns.map(n => n.y - n.h / 2));
  const bottom = (ns: readonly GNode[]): number => Math.max(...ns.map(n => n.y + n.h / 2));
  return (nodes: readonly GNode[]): PatchMap => {
    const nix = indexNodes(nodes);
    const patches = new Map<string, NodePatch>();
    lanes.reduce(
      ({ floor }, lane) => {
        const laneNodes = lane.members.flatMap(id => nix.get(id) ?? []);
        if (laneNodes.length === 0) return { floor };
        const aligned = laneNodes.every(n => laneColumnOf.has(n.id));
        if (hasStackedColumns(lane, ctx)) {
          const columns = [...Map.groupBy(
            laneNodes.filter(n => laneColumnOf.has(n.id)),
            n => laneColumnOf.get(n.id)!,
          ).values()];
          const stacks = columns.map(stackColumn);
          const centered = indexNodes(stacks.flat());
          const fitted = stacks.flatMap(stack => stack.length === 1
            ? [fitStackedOutput(fitStackedInputs(requireAt(stack, 0), centered, ctx), centered, ctx)]
            : stack);
          const dy = Math.max(-TOP_LANE_NODE_SHIFT, floor) + stackedLaneInset(lane.label) - top(fitted);
          fitted.forEach(n => patches.set(n.id, {
            y: n.y + dy,
            h: n.h,
            pinPlacements: n.pinPlacements,
          }));
          return {
            floor: bottom(fitted) + dy + LANE_PAD_Y,
          };
        }
        const baseline = LANE_HEADER_H + ALIGNED_HEADER_GAP - TOP_LANE_NODE_SHIFT
          + Math.max(0, ...laneNodes.map(n => n.h / 2));
        const members = aligned
          ? laneNodes.map(n => ({ ...n, y: baseline }))
          : sortBy(laneNodes, n => n.y);
        const stacked = members.reduce<GNode[]>((done, n) => {
          const blockers = done.filter(d => overlapping(d, n));
          const y = Math.max(n.y, ...blockers.map(d => d.y + d.h / 2 + NODE_NODE + n.h / 2));
          return [...done, { ...n, y }];
        }, []);
        const drop = Math.max(0, floor + LANE_HEADER_H + ALIGNED_HEADER_GAP - top(stacked));
        const placed = stacked.map(n => ({ ...n, y: n.y + drop }));
        placed.forEach(n => patches.set(n.id, { y: n.y }));
        return {
          floor: bottom(placed) + LANE_BAND_GAP - LANE_HEADER_H - ALIGNED_HEADER_GAP,
        };
      },
      { floor: -Infinity },
    );
    return patches;
  };
}
/* eslint-enable functional/immutable-data */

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
    : [realignHofs(edges, ctx), pullTerminalSinks(edges, ctx), alignTerminalSinks(edges, ctx)];
  return runPasses(nodes, [
    alignCrossLaneObjects(edges, ctx),
    compactLowerLanes(edges, ctx),
    ...horizontalPasses,
    stackLanes(ctx),
    shiftLaneMembersVertically(ctx),
  ]);
}

interface CanvasAndLanes {
  totalW: number;
  totalH: number;
  laneGeoms: LaneGeom[];
}

/** In a top-down view each lane is a column. Shared member slots leave
 * empty cells where a step has no corresponding input in another lane. */
export function verticalLaneLayout(
  nodes: readonly GNode[],
  ctx: LayoutContext,
): CanvasAndLanes & { nodes: GNode[] } {
  const index = indexNodes(nodes);
  const columns = ctx.lanes.map(lane => {
    const members = lane.members.map((id, i) => {
      const node = index.get(id);
      if (!node) throw new Error(`Unknown member '${id}' in lane '${lane.id}'`);
      return { node, row: lane.memberSlots?.[i] ?? i };
    });
    const width = Math.max((lane.label?.length ?? 0) * 7, ...members.map(m => m.node.w))
      + LANE_COLUMN_GAP;
    return { lane, members, width };
  });
  const cells = columns.flatMap(column => column.members);
  const rows = [...new Set(cells.map(cell => cell.row))].sort((a, b) => a - b);
  const heights = rows.map(row => Math.max(...cells.filter(c => c.row === row).map(c => c.node.h)));
  const tops = pipe(heights, RA.scanLeft(LANE_HEADER_H + ALIGNED_HEADER_GAP, (y, h) => y + h + LANE_COLUMN_GAP));
  const rowY = new Map(rows.map((row, i) => [row, requireAt(tops, i) + requireAt(heights, i) / 2]));
  const totalH = requireAt(tops, rows.length) - (rows.length ? LANE_COLUMN_GAP : 0) + LANE_PAD_Y;
  const lefts = pipe(columns, RA.scanLeft(0, (x, column) => x + column.width));
  const totalW = requireAt(lefts, columns.length);
  const laneGeoms = columns.map(({ lane, width }, i) => ({
    id: lane.id, label: lane.label, w: width, h: totalH, y: 0,
    x: requireAt(lefts, i),
  }));
  const positions = new Map(columns.flatMap(({ lane, members, width }, i) => {
    if (new Set(members.map(m => m.row)).size !== members.length) {
      throw new Error(`Vertical lane '${lane.id}' needs distinct member slots`);
    }
    const x = requireAt(laneGeoms, i).x + width / 2;
    return members.map(({ node, row }) => [node.id, { x, y: rowY.get(row)! }] as const);
  }));
  const placed = nodes.map(node => {
    const position = positions.get(node.id);
    if (!position) throw new Error(`Missing vertical lane for '${node.id}'`);
    return { ...node, ...position };
  });
  return { nodes: placed, totalW, totalH, laneGeoms };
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
    return { id: l.id, label: l.label, minY, maxY, stacked: hasStackedColumns(l, ctx) };
  });

  const laneOrder = sortBy(
    laneBoxes.map((b, i) => ({ b, i })),
    o => o.b.minY,
  );
  const tops = laneOrder.map(({ b: curRaw }, k) => {
    if (ctx.laneColumnOf.size > 0) {
      const inset = curRaw.stacked ? stackedLaneInset(curRaw.label) : LANE_HEADER_H + ALIGNED_HEADER_GAP;
      return Math.max(0, curRaw.minY - inset);
    }
    const prevRaw = laneOrder[k - 1]?.b;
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
