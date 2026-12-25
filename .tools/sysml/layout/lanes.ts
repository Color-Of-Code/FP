import { O, RA, pipe, requireAt, sortBy } from "../lib/fp.ts";
import {
  ARROW_APPROACH, EDGE_LABEL_CHAR_W, EDGE_LABEL_PAD, isHofFlow, isNoteAttachment, isObjectFlow, NODE_NODE,
  type GEdge, type GNode,
} from "../types.ts";
import type { LayoutContext } from "./context.ts";
import type { LaneGeom } from "./types.ts";

const LANE_PAD_Y = 12;
const LANE_HEADER_H = 18;
const ALIGNED_HEADER_GAP = 8;
const TOP_LANE_CLEARANCE = 10;
const LANE_COLUMN_GAP = 2 * ARROW_APPROACH;
/** Vertical room between the lowest node of one lane and the highest of the next (header included). */
const LANE_BAND_GAP = 40;
const TOP_LANE_NODE_SHIFT = 8;
const LOWER_LANE_NODE_SHIFT = 14;

type NodePatch = Partial<Pick<GNode, "x" | "y">>;
type PatchMap = ReadonlyMap<string, NodePatch>;

const emptyPatchMap: PatchMap = new Map();

const indexNodes = (ns: readonly GNode[]): ReadonlyMap<string, GNode> =>
  new Map(ns.map(n => [n.id, n]));

interface CrossLaneEndpoints {
  source: GNode;
  target: GNode;
  sourceRank: number;
  targetRank: number;
}

function resolveCrossLaneEndpoints(
  nodeIndex: ReadonlyMap<string, GNode>,
  laneRankOf: LayoutContext["laneRankOf"],
): (edge: GEdge) => O.Option<CrossLaneEndpoints> {
  return edge => {
    const source = nodeIndex.get(edge.from);
    const target = nodeIndex.get(edge.to);
    if (!source || !target) return O.none;
    const sourceRank = laneRankOf.get(source.id);
    const targetRank = laneRankOf.get(target.id);
    if (sourceRank === undefined || targetRank === undefined || sourceRank === targetRank) {
      return O.none;
    }
    return O.some({ source, target, sourceRank, targetRank });
  };
}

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
  const { laneOf } = ctx;
  return (nodes: readonly GNode[]): PatchMap => {
    const nix = indexNodes(nodes);
    const objectTargets = edges
      .filter(isObjectFlow)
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
      hofFlows => hofFlows.reduce<ReadonlyMap<string, number>>(
        (acc, { targetId, width }) =>
          new Map([...acc, [targetId, Math.max(acc.get(targetId) ?? 0, width)]]),
        new Map(),
      ),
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
  const crossing = edges.filter(edge => {
    if (isNoteAttachment(edge)) return false;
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

interface CanvasAndLanes {
  totalW: number;
  totalH: number;
  laneGeoms: LaneGeom[];
}

/** In a top-down view each lane is a column. Shared member orders leave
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
      return { node, row: lane.memberOrders?.[i] ?? i };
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
      throw new Error(`Vertical lane '${lane.id}' needs distinct member orders`);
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
