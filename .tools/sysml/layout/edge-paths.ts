import { adjacentPairs, requireAt } from "../lib/fp.ts";
import {
  anchor, boxOf, clearanceBounds, oppositeSide, overlap, resizeHeight, segmentBox, SIDE_OUTWARD, type Bounds,
} from "../lib/geometry.ts";
import { findPinAnchor, requiredPinHeight } from "./pin-geometry.ts";
import { nodeGeometry, nodeGeometryCache, type NodeGeometry } from "./node-geometry.ts";
import { findClearRoute, pathClearsBoxes, routeBetween, type Point, type Port } from "./routing.ts";
import {
  ACTION_RX, ARROW_APPROACH, EDGE_LABEL_CHAR_W, EDGE_LABEL_PAD, isBlock, isControlNode, isNoteAttachment, isObjectFlow, PIN_PIN, PIN_SZ,
  type GNode, type PinPlacement, type Side,
} from "../types.ts";
import type { LayoutContext } from "./context.ts";
import type { EdgePolyline, LayoutResult, RoutedEdge } from "./types.ts";

const LANE_WIRE_CLEARANCE = 8;
const pinsFaceLeftToRight = (pins: NonNullable<GNode["pinPlacements"]>): boolean =>
  Object.values(pins.in).every(pin => pin.side === "LEFT")
  && Object.values(pins.out).every(pin => pin.side === "RIGHT");

const recenterSidePins = (pins: Readonly<Record<string, PinPlacement>>, shift: number) =>
  Object.fromEntries(Object.entries(pins).map(([id, pin]) =>
    [id, { ...pin, offset: pin.offset + shift }]));

const sameBounds = (a: Bounds, b: Bounds): boolean =>
  a.x0 === b.x0 && a.y0 === b.y0 && a.x1 === b.x1 && a.y1 === b.y1;

export function horizontalInputMoveFits(
  layout: LayoutResult,
  target: GNode,
  moved: GNode,
  changedRun: EdgePolyline,
  edgeIndex: number,
  geometryOf: (node: GNode) => NodeGeometry = nodeGeometryCache(),
): boolean {
  const edge = requireAt(layout.routedEdges, edgeIndex).edge;
  const boxes = layout.nodes.filter(n => n.id !== edge.from && n.id !== edge.to)
    .flatMap(n => geometryOf(n).visible);
  if (!pathClearsBoxes(changedRun, boxes, 2)) return false;
  const otherWireBoxes = layout.routedEdges.flatMap(({ path }, i) =>
    i === edgeIndex ? [] : adjacentPairs(path).map(([a, b]) => segmentBox(a, b)));
  if (!pathClearsBoxes(changedRun, otherWireBoxes, 2)) return false;

  const box = boxOf(moved);
  const oldBox = boxOf(target);
  const movedGeometry = geometryOf(moved);
  const movedBounds = movedGeometry.visible;
  const growsVertically = box.y0 < oldBox.y0 || box.y1 > oldBox.y1;
  if (growsVertically && (box.y0 < 0 || box.y1 > layout.height)) return false;
  const previousPins = geometryOf(target).pins;
  const changedPins = movedGeometry.pins.flatMap(pin => {
    const previous = previousPins.find(p => p.direction === pin.direction && p.name === pin.name);
    const bounds = boxOf(pin.box);
    const caption = pin.caption?.bounds;
    return [
      ...(previous && sameBounds(bounds, boxOf(previous.box)) ? [] : [bounds]),
      ...(caption && (!previous?.caption || !sameBounds(caption, previous.caption.bounds)) ? [caption] : []),
    ];
  });
  const changedBounds = sameBounds(box, oldBox) ? changedPins : movedBounds;
  return !layout.nodes.some(n => {
    if (n.id === target.id) return false;
    return geometryOf(n).visible.some(other => changedBounds.some(part => overlap(part, other)));
  }) && layout.routedEdges.every(({ edge: other, path }, i) => {
    if (i === edgeIndex) return true;
    const incident = other.from === target.id || other.to === target.id;
    // Incident wires may touch the body and their unchanged pins.
    return pathClearsBoxes(path, incident ? changedPins : changedBounds, 2);
  });
}

/** Replace clear left-to-right doglegs by moving the receiving pin, not the source. */
export function straightenHorizontalInputs(
  layout: LayoutResult, parallelActions?: ReadonlySet<string>,
): LayoutResult {
  const geometryOf = nodeGeometryCache();
  // Straightening one feed can free the pin slot another feed needs, so repeat until stable.
  const stabilize = (current: LayoutResult): LayoutResult => {
    const next = straightenHorizontalInputsOnce(current, parallelActions, geometryOf);
    return next === current ? current : stabilize(next);
  };
  return stabilize(layout);
}

function straightenHorizontalInputsOnce(
  layout: LayoutResult, parallelActions: ReadonlySet<string> | undefined,
  geometryOf: (node: GNode) => NodeGeometry,
): LayoutResult {
  return layout.routedEdges.reduce((result, { edge, path }, i) => {
    const target = result.nodes.find(n => n.id === edge.to);
    const pins = target?.pinPlacements;
    if (!isObjectFlow(edge) || path.length < 3
      || (parallelActions && !parallelActions.has(edge.to))
      || !target || !pins || !pinsFaceLeftToRight(pins)) return result;
    const input = edge.dstPin;
    if (input === undefined) return result;
    const inputPin = pins.in[input];
    if (inputPin?.side !== "LEFT") return result;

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
    const pinOffset = sy - target.y;
    const oldOffset = inputPin.offset;
    if (Object.entries(pins.in).some(([id, pin]) => id !== input
      && (pin.offset < oldOffset
        ? pinOffset - pin.offset < pitch
        : pin.offset - pinOffset < pitch))) return result;

    const inputCenters = Object.entries(pins.in).map(([id, pin]) =>
      target.y + (id === input ? pinOffset : pin.offset));
    const outputCenters = Object.values(pins.out).map(pin => target.y + pin.offset);
    const y = (Math.min(...inputCenters) + Math.max(...inputCenters)) / 2;
    const h = requiredPinHeight(target.h, y, [...inputCenters, ...outputCenters], ACTION_RX);
    const offsetShift = target.y - y;
    const recentered = {
      ...target, y,
      pinPlacements: {
        in: { ...recenterSidePins(pins.in, offsetShift), [input]: { ...inputPin, offset: sy - y } },
        out: recenterSidePins(pins.out, offsetShift),
      },
    };
    const moved = resizeHeight(recentered, h);

    const straight: EdgePolyline = [...path.slice(0, start + 1), [tx, sy]];
    const changedRun: EdgePolyline = [[parallelActions ? nextX : sx, sy], [tx, sy]];
    if (!horizontalInputMoveFits(result, target, moved, changedRun, i, geometryOf)) return result;

    return {
      ...result,
      nodes: result.nodes.map(n => n.id === target.id ? moved : n),
      routedEdges: result.routedEdges.map((wire, j) => i === j ? { ...wire, path: straight } : wire),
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
  wires: readonly RoutedEdge[],
  ctx: LayoutContext,
): RoutedEdge[] {
  return wires.map(wire => {
    const { edge } = wire;
    if (!isNoteAttachment(edge)) return wire;
    const note = ctx.nodeIndex.get(edge.from);
    const target = ctx.nodeIndex.get(edge.to);
    if (!note || !target) return wire;
    // A note whose centre lies above or below its target attaches on the free
    // top / bottom side, as does one that would otherwise land on a pin side.
    const pinSides = new Set([
      ...Object.values(target.pinPlacements?.in ?? {}),
      ...Object.values(target.pinPlacements?.out ?? {}),
    ].map(placement => placement.side));
    const sideward: Side = target.x > note.x ? "RIGHT" : "LEFT";
    const apart = Math.abs(note.y - target.y) > target.h / 2
      || pinSides.has(oppositeSide(sideward));
    const toward: Side = apart ? (target.y > note.y ? "DOWN" : "UP") : sideward;
    const portOn = (n: GNode, side: Side): Port => ({
      point: anchor(n, side),
      outward: SIDE_OUTWARD[side],
    });
    const from = portOn(note, toward);
    const to = portOn(target, oppositeSide(toward));
    return { ...wire, path: routeBetween(from, to, 0) };
  });
}

const SIDES: readonly Side[] = ["RIGHT", "DOWN", "LEFT", "UP"];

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
  const pinAnchor = pin === undefined ? undefined : findPinAnchor(n, direction, pin, rankdir);
  if (pinAnchor) return [{ point: [pinAnchor.x, pinAnchor.y], outward: pinAnchor.outward }];
  const [tx, ty] = "point" in toward ? toward.point : toward;
  // Prefer the axis the other port enters on, if it has one.
  const vertical = "outward" in toward
    ? toward.outward[0] === 0
    : Math.abs(ty - n.y) > Math.abs(tx - n.x);
  const facing: Side = vertical
    ? ty >= n.y ? "DOWN" : "UP"
    : tx >= n.x ? "RIGHT" : "LEFT";
  const rest = SIDES.filter(side => side !== facing);
  return [facing, ...rest].map(side => ({
    point: anchor(n, side),
    outward: SIDE_OUTWARD[side],
  }));
}

/**
 * Rewrite edge polylines for lane diagrams, where layout moves nodes after
 * ELK has routed:
 * Horizontal lanes rebuild object flows between blocks. Vertical lanes
 * reposition every row, so control flows also need new border points.
 *
 * Only called when `ctx.useLanes` is true.
 */
export function straightenLaneEdges(
  wires: readonly RoutedEdge[],
  ctx: LayoutContext,
): RoutedEdge[] {
  const { rankdir, nodeIndex } = ctx;
  const placed = (n: GNode): boolean => isBlock(n) || isControlNode(n);
  const obstacles = [...nodeIndex.values()]
    .filter(n => rankdir === "TB" || placed(n))
    .map(n => ({ id: n.id, bounds: clearanceBounds(nodeGeometry(n).visible, LANE_WIRE_CLEARANCE) }));

  return wires.map(wire => {
    const { edge, path } = wire;
    if (path.length < 2 || isNoteAttachment(edge)) return wire;
    if (rankdir === "LR" && !isObjectFlow(edge)) return wire;
    const src = nodeIndex.get(edge.from);
    const tgt = nodeIndex.get(edge.to);
    if (!src || !tgt || (rankdir === "LR" && (!placed(src) || !placed(tgt)))) return wire;

    // The nodes moved after ELK routed, so connect the real attachment points again.
    const others = obstacles.filter(n => n.id !== src.id && n.id !== tgt.id)
      .flatMap(n => n.bounds);
    const targets = attachPorts(tgt, "in", isObjectFlow(edge) ? edge.dstPin : undefined, [src.x, src.y], rankdir);
    const sources = attachPorts(src, "out", isObjectFlow(edge) ? edge.srcPin : undefined, targets[0]!, rankdir);
    const options = sources.flatMap(s => targets.map(t => [s, t] as const));
    const clearRoute = options.reduce<Point[] | undefined>(
      (found, [s, t]) => found ?? findClearRoute(s, t, others),
      undefined,
    );
    return { ...wire, path: clearRoute ?? routeBetween(sources[0]!, targets[0]!) };
  });
}

/** Snap decision→merge polylines onto a single shared rail. */
export function snapDecisionMergeEdges(
  wires: readonly RoutedEdge[],
  ctx: LayoutContext,
): RoutedEdge[] {
  const { nodeIndex, rankdir } = ctx;
  return wires.map(wire => {
    const { edge, path } = wire;
    if (path.length < 2 || nodeIndex.get(edge.from)?.kind !== "decision"
      || nodeIndex.get(edge.to)?.kind !== "merge") return wire;
    const start = requireAt(path, 0);
    const end = requireAt(path, path.length - 1);
    const [sx, sy] = start, [tx, ty] = end;
    const straight = rankdir === "LR" ? sx === tx : sy === ty;
    const bend: Point = rankdir === "LR" ? [sx, ty] : [tx, sy];
    return { ...wire, path: straight ? [start, end] : [start, bend, end] };
  });
}
