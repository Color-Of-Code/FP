import { requireAt } from "../lib/fp.ts";
import { findPinAnchor } from "./pin-geometry.ts";
import { findClearRoute, pathClearsBoxes, routeBetween, type Box, type Point, type Port, type Vec } from "./routing.ts";
import {
  ACTION_RX, ARROW_APPROACH, EDGE_LABEL_CHAR_W, EDGE_LABEL_PAD, isBlock, PIN_PIN, PIN_SZ,
  type GEdge, type GNode, type Side,
} from "../types.ts";
import type { LayoutContext } from "./context.ts";
import type { EdgePolyline, LayoutResult } from "./types.ts";

const LANE_WIRE_CLEARANCE = 8;
const boxOf = (n: GNode): Box => ({ x0: n.x - n.w / 2, y0: n.y - n.h / 2, x1: n.x + n.w / 2, y1: n.y + n.h / 2 });
const pinsFaceLeftToRight = (pins: NonNullable<GNode["pinBoxes"]>): boolean =>
  Object.values(pins.in).every(pin => pin.side === "W")
  && Object.values(pins.out).every(pin => pin.side === "E");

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
    const inputPin = input === undefined ? undefined : pins?.in[input];
    if (!edge.isObjectFlow || edge.isNoteAttachment || !path || path.length < 3
      || (parallelActions && !parallelActions.has(edge.to))
      || !target || !pins || inputPin?.side !== "W" || !pinsFaceLeftToRight(pins)) return result;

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
    const oldY = inputPin.y;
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
    const growsVertically = box.y0 < oldBox.y0 || box.y1 > oldBox.y1;
    if (growsVertically && (box.y0 < 0 || box.y1 > result.height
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

/**
 * Make the final straight run of a wire at least `minLength` long so the
 * arrowhead has room and keeps its direction. The run before the final bend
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
  const obstacles = [...nix.values()].filter(isBlock);

  return edgePaths.map((path, i) => {
    const e = requireAt(edges, i);
    const src = nix.get(e.from);
    const tgt = nix.get(e.to);
    if (!src || !tgt || path.length < 2) return path;
    if (!e.isObjectFlow || !isBlock(src) || !isBlock(tgt)) return path;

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
  const decisionMergeEdges = new Set(edges.flatMap((e, i) => {
    const src = nodeIndex.get(e.from);
    const tgt = nodeIndex.get(e.to);
    return src?.kind === "decision" && tgt?.kind === "merge" ? [i] : [];
  }));

  const snappedEdges = edges.map((e, i) => {
    if (!decisionMergeEdges.has(i)) return e;
    const path = requireAt(edgePaths, i);
    if (path.length < 2) return e;
    return { ...e, labelNearSource: true };
  });

  const snappedPaths = edgePaths.map((path, i) => {
    if (!decisionMergeEdges.has(i)) return path;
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
