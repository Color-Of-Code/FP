import { requireAt, sortBy } from "../lib/fp.ts";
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
    const incomingHofWidth = edges.reduce<ReadonlyMap<string, number>>((acc, e) => {
      if (!isHofFlow(e)) return acc;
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
        const labelSpan = edge && !isNoteAttachment(edge) && edge.label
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

/** Re-align HOF objects above their target after compaction. */
function realignHofs(
  edges: readonly GEdge[],
  ctx: LayoutContext,
) {
  const { laneRankOf } = ctx;
  return (nodes: readonly GNode[]): PatchMap => {
    const nix = indexNodes(nodes);
    return edges.reduce<ReadonlyMap<string, NodePatch>>((acc, e) => {
      if (!isHofFlow(e)) return acc;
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

/** Pull terminal top-lane object sinks toward their producing action. */
function pullTerminalSinks(
  edges: readonly GEdge[],
  ctx: LayoutContext,
) {
  const { laneRankOf, hasOutgoing } = ctx;
  return (nodes: readonly GNode[]): PatchMap => {
    const nix = indexNodes(nodes);
    return edges.reduce<ReadonlyMap<string, NodePatch>>((acc, e) => {
      if (!isObjectFlow(e) || e.isHof) return acc;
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
      const gap = Math.max(LANE_COLUMN_GAP, ...edges.flatMap(edge => {
        if (isNoteAttachment(edge)) return [];
        const { from, to, label } = edge;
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
