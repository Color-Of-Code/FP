/**
 * End-to-end checks of where wires start and end after layout: each test lays
 * out a tiny graph with the real ELK pipeline and inspects node and wire
 * coordinates.  One test per defect that used to show up in diagrams.
 */

import { describe, expect, it } from "vitest";
import {
  ARROW_APPROACH, ARROW_DEPTH, NODE_NODE, type GEdge, type GNode,
  type NoteAttachmentEdge, type ObjectFlowEdge,
} from "./types.ts";
import { nodeDimensions } from "./model/measurement.ts";
import { findPinAnchor, pinCenter } from "./layout/pin-geometry.ts";
import { buildContext } from "./layout/context.ts";
import { attachNotes, ensureArrowApproach, horizontalInputMoveFits, straightenHorizontalInputs } from "./layout/edge-paths.ts";
import { containLayout, layoutGraph } from "./layout/index.ts";
import { adjustLanePositions } from "./layout/lanes.ts";
import { requireAt } from "./lib/fp.ts";
import { boxOf, overlap } from "./lib/geometry.ts";
import { nodeGeometry } from "./layout/node-geometry.ts";
import { alignBlocksWithPins } from "./layout/pin-alignment.ts";
import { pathClearsBoxes } from "./layout/routing.ts";
import type { EdgePolyline, LaneSpec, LayoutResult } from "./layout/types.ts";
import { action, controlFlow, nodeFixture, objectFlow } from "./test-utils/graph-fixtures.ts";

const node = (id: string, kind: GNode["kind"], extra: Partial<GNode> = {}): GNode =>
  kind === "action" ? action(id, extra) : nodeFixture(id, { kind, w: 0, h: 0, ...extra });
const flow = objectFlow;
const control = controlFlow;
const noteAttachment = (from: string, to: string): NoteAttachmentEdge => ({
  kind: "noteAttachment", from, to,
});
const objectFlowOf = (edge: GEdge): ObjectFlowEdge => {
  if (edge.kind !== "objectFlow") throw new Error("expected an object-flow edge");
  return edge;
};

const first = (p: EdgePolyline) => p[0]!;
const last = (p: EdgePolyline) => p[p.length - 1]!;
const lastRun = (p: EdgePolyline): number => {
  const [a, b] = [p[p.length - 2]!, last(p)];
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
};
const byId = (ns: readonly GNode[], id: string): GNode => ns.find(n => n.id === id)!;

const layoutCrossLaneObject = async (
  rankdir: "LR" | "TB",
  sourceLane: "first" | "second",
) => {
  const sourceIsFirst = sourceLane === "first";
  const lanes: LaneSpec[] = [
    { id: "source", label: "Source", members: sourceIsFirst ? ["Ma"] : ["lift"], memberSlots: [0] },
    { id: "target", label: "Target", members: sourceIsFirst ? ["lift"] : ["Ma"], memberSlots: [0] },
  ];
  const result = await layoutGraph(
    [node("Ma", "object"), node("lift", "action", { inPins: ["Ma"] })],
    [flow("Ma", "lift", { dstPin: "Ma" })],
    rankdir,
    lanes,
  );
  return {
    source: byId(result.nodes, "Ma"),
    start: result.routedEdges[0]!.path[0]!,
  };
};

it("preserves node clearance when sliding a block to a pin", () => {
  const source = node("source", "object", { x: 60, y: 70, w: 40, h: 20 });
  const target = node("target", "action", {
    x: 220, y: 100, w: 80, h: 40, inPins: ["in"],
    pinPlacements: { in: { in: { side: "LEFT", offset: 0 } }, out: {} },
  });
  const layout = (gap: number): LayoutResult => ({
    width: 350, height: 220, lanes: [],
    nodes: [source, target, node("blocker", "object", { x: 60, y: 115 + gap, w: 10, h: 10 })],
    routedEdges: [{
      edge: flow("source", "target", { dstPin: "in" }),
      path: [[80, 70], [120, 70], [120, 100], [176, 100]],
    }],
  });
  expect(byId(alignBlocksWithPins(layout(NODE_NODE)).nodes, "source").y).toBe(100);
  expect(byId(alignBlocksWithPins(layout(NODE_NODE - 0.1)).nodes, "source").y).toBe(70);
});

describe("canvas containment", () => {
  it("translates nodes, wires and lanes together when a route leaves the top or left", () => {
    const target = node("target", "action", { x: 40, y: 30, w: 20, h: 20 });
    const layout: LayoutResult = {
      width: 100, height: 80, nodes: [target],
      lanes: [
        { id: "lane", x: 0, y: 0, w: 100, h: 80 },
        { id: "inner", x: 10, y: 15, w: 20, h: 15 },
      ],
      routedEdges: [{ edge: control("a", "target"), path: [[-20, -10], [10, -10], [10, 30]] }],
    };
    const result = containLayout(layout);
    const dx = result.nodes[0]!.x - target.x;
    const dy = result.nodes[0]!.y - target.y;

    expect(dx).toBeGreaterThanOrEqual(20);
    expect(dy).toBeGreaterThanOrEqual(10);
    expect(result.routedEdges[0]!.path).toEqual([[-20 + dx, -10 + dy], [10 + dx, -10 + dy], [10 + dx, 30 + dy]]);
    expect(result.lanes[0]).toMatchObject({ x: dx, y: dy });
    expect(result.lanes[0]!.x + result.lanes[0]!.w).toBe(result.width);
    expect(result.lanes[0]!.y + result.lanes[0]!.h).toBe(result.height);
    expect(result.lanes[1]).toMatchObject({ x: 10 + dx, y: 15 + dy, w: 20, h: 15 });
    expect(result.width).toBeGreaterThanOrEqual(layout.width + dx);
    expect(result.height).toBeGreaterThanOrEqual(layout.height + dy);
  });

  it("contains pins and captions extending beyond the node body and canvas", () => {
    const target = node("target", "action", {
      x: 50, y: 50, w: 80, h: 80, outPins: ["top", "bottom"],
      pinLabels: { in: new Map(), out: new Map([["top", "a long pin caption extending past the frame"], ["bottom", ""]]) },
      pinPlacements: {
        in: {}, out: { top: { side: "UP", offset: 0 }, bottom: { side: "DOWN", offset: 0 } },
      },
    });
    const layout: LayoutResult = {
      width: 100, height: 92, nodes: [target], lanes: [], routedEdges: [],
    };
    const result = containLayout(layout);
    const bounds = nodeGeometry(result.nodes[0]!).visible;

    expect(bounds.every(b => b.x0 >= 0 && b.y0 >= 0 && b.x1 <= result.width && b.y1 <= result.height)).toBe(true);
    expect(result.width).toBeGreaterThan(layout.width);
    expect(result.height).toBeGreaterThan(layout.height);
    expect(containLayout(result)).toBe(result);
  });

  it("extends edge-touching lanes when a route exceeds the bottom and right", () => {
    const layout: LayoutResult = {
      width: 100, height: 80, nodes: [],
      lanes: [{ id: "lane", x: 0, y: 0, w: 100, h: 80 }],
      routedEdges: [{ edge: control("a", "b"), path: [[20, 20], [130, 20], [130, 90]] }],
    };
    const result = containLayout(layout);

    expect([result.width, result.height]).toEqual([142, 102]);
    expect(result.lanes[0]).toMatchObject({ x: 0, y: 0, w: 142, h: 102 });
    expect(result.routedEdges[0]!.path).toEqual(layout.routedEdges[0]!.path);
  });

  it("preserves the lane edge tolerance when translating and expanding", () => {
    const layout: LayoutResult = {
      width: 100, height: 80, nodes: [],
      lanes: [
        { id: "touching", x: 0.25, y: 0.25, w: 99.5, h: 79.5 },
        { id: "inner", x: 5, y: 5, w: 94.5, h: 74.5 },
      ],
      routedEdges: [{ edge: control("a", "b"), path: [[-10, -5], [130, 90]] }],
    };
    const result = containLayout(layout);
    expect([result.width, result.height]).toEqual([152, 107]);
    expect(result.lanes).toEqual([
      { id: "touching", x: 10.25, y: 5.25, w: 141.75, h: 101.75 },
      { id: "inner", x: 15, y: 10, w: 94.5, h: 74.5 },
    ]);
    expect(containLayout(result)).toBe(result);
  });

  it("translates negative captions and preserves pin anchors", () => {
    const target = node("target", "action", {
      x: 30, y: 8, w: 40, h: 16, outPins: ["top", "right"],
      pinLabels: { in: new Map(), out: new Map([["right", "a long right pin caption"]]) },
      pinPlacements: {
        in: {}, out: { top: { side: "UP", offset: 0 }, right: { side: "RIGHT", offset: 0 } },
      },
    });
    const layout: LayoutResult = { width: 100, height: 80, nodes: [target], lanes: [], routedEdges: [] };
    const result = containLayout(layout);
    const moved = result.nodes[0]!;
    const bounds = nodeGeometry(moved).visible;
    const originalTip = findPinAnchor(target, "out", "top")!;
    const movedTip = findPinAnchor(moved, "out", "top")!;

    expect(bounds.every(b => b.x0 >= 0 && b.y0 >= 0 && b.x1 <= result.width && b.y1 <= result.height)).toBe(true);
    expect(movedTip.x - originalTip.x).toBe(moved.x - target.x);
    expect(movedTip.y - originalTip.y).toBe(moved.y - target.y);
    expect(moved.x).toBeGreaterThan(target.x);
    expect(moved.y).toBeGreaterThan(target.y);
  });

  it("keeps an already contained layout unchanged", () => {
    const target = node("target", "object", { x: 40, y: 40, w: 20, h: 20 });
    const layout: LayoutResult = { width: 100, height: 100, nodes: [target], lanes: [], routedEdges: [] };
    expect(containLayout(layout)).toBe(layout);
  });

  it("contains a long top-pin caption in the real layout pipeline", async () => {
    const target = node("target", "action", {
      outPins: ["top"], outPinSides: { top: "UP" },
      pinLabels: { in: new Map(), out: new Map([["top", "a long pin caption ".repeat(6)]]) },
    });
    const result = await layoutGraph([target], []);
    const caption = nodeGeometry(result.nodes[0]!).captions[0]!;

    expect(caption.x0).toBeGreaterThanOrEqual(0);
    expect(caption.y0).toBeGreaterThanOrEqual(0);
    expect(caption.x1).toBeLessThanOrEqual(result.width);
    expect(caption.y1).toBeLessThanOrEqual(result.height);
  });
});

it("keeps a bent input when straightening it would hit a neighbouring block", () => {
  const layout: LayoutResult = {
    width: 320, height: 110, lanes: [],
    nodes: [
      node("source", "object", { x: 20, y: 65, w: 40, h: 20 }),
      node("blocker", "object", { x: 100, y: 65, w: 20, h: 12 }),
      node("target", "action", {
        x: 250, y: 50, w: 120, h: 44, inPins: ["in"],
        pinPlacements: { in: { in: { side: "LEFT", offset: 0 } }, out: {} },
      }),
    ],
    routedEdges: [{
      edge: flow("source", "target", { dstPin: "in" }),
      path: [[40, 65], [75, 65], [75, 50], [186, 50]],
    }],
  };
  expect(straightenHorizontalInputs(layout)).toBe(layout);
});

it("rejects a resized action that would overlap a neighbouring pin", () => {
  const source = node("source", "object", { x: 20, y: 50, w: 20, h: 20 });
  const target = node("target", "action", { x: 102, y: 50, w: 20, h: 20 });
  const blocker = node("blocker", "action", {
    x: 160, y: 75, w: 92, h: 20, inPins: ["in"], hideInPinLabels: true,
    pinPlacements: { in: { in: { side: "LEFT", offset: 0 } }, out: {} },
  });
  const layout: LayoutResult = {
    width: 300, height: 150, lanes: [], nodes: [source, target, blocker],
    routedEdges: [{ edge: flow("source", "target"), path: [[30, 50], [92, 50]] }],
  };
  expect(horizontalInputMoveFits(layout, target, { ...target, h: 60 }, [[30, 50], [92, 50]], 0)).toBe(false);
});

describe("straightening an input within unchanged action bounds", () => {
  const setup = (caption = "") => {
    const source = node("source", "object", { x: 20, y: 110, w: 40, h: 20 });
    const target = node("target", "action", {
      x: 200, y: 100, w: 80, h: 100, inPins: ["top", "in", "bottom"],
      pinLabels: { in: new Map([["top", ""], ["in", caption], ["bottom", ""]]), out: new Map() },
      pinPlacements: {
        in: {
          top: { side: "LEFT", offset: -30 },
          in: { side: "LEFT", offset: -10 },
          bottom: { side: "LEFT", offset: 30 },
        },
        out: {},
      },
    });
    const moved = {
      ...target,
      pinPlacements: {
        ...target.pinPlacements!,
        in: { ...target.pinPlacements!.in, in: { side: "LEFT" as const, offset: 10 } },
      },
    };
    const layout: LayoutResult = {
      width: 400, height: 250, lanes: [], nodes: [source, target],
      routedEdges: [{
        edge: flow("source", "target", { dstPin: "in" }),
        path: [[40, 110], [80, 110], [80, 90], [156, 90]],
      }],
    };
    return { target, moved, layout };
  };

  it("rejects a moved pin that enters another wire's clearance", () => {
    const { target, moved, layout } = setup();
    const wire = { edge: control("other", "another"), path: [[155.5, 115], [155.5, 118]] as const };
    const withWire = { ...layout, routedEdges: [...layout.routedEdges, wire] };

    expect(boxOf(moved)).toEqual(boxOf(target));
    expect(pathClearsBoxes(wire.path, nodeGeometry(target).visible, 2)).toBe(true);
    expect(pathClearsBoxes(wire.path, nodeGeometry(moved).visible, 2)).toBe(false);
    expect(horizontalInputMoveFits(withWire, target, moved, [[40, 110], [156, 110]], 0)).toBe(false);
    expect(straightenHorizontalInputs(withWire)).toBe(withWire);
  });

  it("rejects a moved pin that enters another input wire's clearance", () => {
    const { target, moved, layout } = setup();
    const wire = {
      edge: flow("other", "target", { dstPin: "bottom" }),
      path: [[150, 160], [150, 115], [155.5, 115], [155.5, 130], [156, 130]] as const,
    };
    const withWire = { ...layout, routedEdges: [...layout.routedEdges, wire] };
    const oldPin = nodeGeometry(target).pins.find(pin => pin.name === "in")!;
    const newPin = nodeGeometry(moved).pins.find(pin => pin.name === "in")!;

    expect(pathClearsBoxes(wire.path, [boxOf(oldPin.box)], 2)).toBe(true);
    expect(pathClearsBoxes(wire.path, [boxOf(newPin.box)], 2)).toBe(false);
    expect(horizontalInputMoveFits(withWire, target, moved, [[40, 110], [156, 110]], 0)).toBe(false);
    expect(straightenHorizontalInputs(withWire).routedEdges[0]!.path).toEqual(layout.routedEdges[0]!.path);
  });

  it("rejects a moved caption that overlaps another node", () => {
    const { target, moved, layout } = setup("a very long input caption here");
    const blocker = node("blocker", "object", { x: 275, y: 110, w: 10, h: 10 });
    const withBlocker = { ...layout, nodes: [...layout.nodes, blocker] };

    expect(boxOf(moved)).toEqual(boxOf(target));
    expect(nodeGeometry(target).captions.some(caption => overlap(caption, boxOf(blocker)))).toBe(false);
    expect(nodeGeometry(moved).captions.some(caption => overlap(caption, boxOf(blocker)))).toBe(true);
    expect(horizontalInputMoveFits(withBlocker, target, moved, [[40, 110], [156, 110]], 0)).toBe(false);
    expect(straightenHorizontalInputs(withBlocker)).toBe(withBlocker);
  });

  it("rejects a moved caption that crosses another input wire", () => {
    const { target, moved, layout } = setup("a very long input caption here");
    const wire = {
      edge: flow("other", "target", { dstPin: "bottom" }),
      path: [[320, 110], [275, 110], [275, 160], [150, 160], [150, 130], [156, 130]] as const,
    };
    const withWire = { ...layout, routedEdges: [...layout.routedEdges, wire] };

    expect(pathClearsBoxes(wire.path, nodeGeometry(target).captions, 2)).toBe(true);
    expect(pathClearsBoxes(wire.path, nodeGeometry(moved).captions, 2)).toBe(false);
    expect(horizontalInputMoveFits(withWire, target, moved, [[40, 110], [156, 110]], 0)).toBe(false);
    expect(straightenHorizontalInputs(withWire).routedEdges[0]!.path).toEqual(layout.routedEdges[0]!.path);
  });

  it("accepts a clear input move without changing the action bounds", () => {
    const { target, layout } = setup();
    const result = straightenHorizontalInputs(layout);
    const moved = byId(result.nodes, "target");

    expect(boxOf(moved)).toEqual(boxOf(target));
    expect(findPinAnchor(moved, "in", "in")?.y).toBe(110);
    expect(result.routedEdges[0]!.path).toEqual([[40, 110], [156, 110]]);
  });

  it("allows another input wire to remain attached to its unchanged pin", () => {
    const { target, layout } = setup();
    const wire = {
      edge: flow("other", "target", { dstPin: "bottom" }),
      path: [[40, 130], [156, 130]] as const,
    };
    const withWire = { ...layout, routedEdges: [...layout.routedEdges, wire] };
    const result = straightenHorizontalInputs(withWire);
    const moved = byId(result.nodes, "target");

    expect(result.routedEdges[0]!.path).toEqual([[40, 110], [156, 110]]);
    expect(result.routedEdges[1]!.path).toEqual(wire.path);
    expect(findPinAnchor(moved, "in", "bottom")).toEqual(findPinAnchor(target, "in", "bottom"));
  });

  it("does not reject a clear move for an existing collision with an unchanged pin", () => {
    const { layout } = setup();
    const wire = { edge: control("other", "another"), path: [[146, 130], [158, 130]] as const };
    const withWire = { ...layout, routedEdges: [...layout.routedEdges, wire] };
    const result = straightenHorizontalInputs(withWire);

    expect(result.routedEdges[0]!.path).toEqual([[40, 110], [156, 110]]);
    expect(result.routedEdges[1]!.path).toEqual(wire.path);
  });
});

it("preserves other pin positions when straightening recenters and resizes an action", () => {
  const source = node("source", "object", { x: 20, y: 70, w: 40, h: 20 });
  const target = node("target", "action", {
    x: 250, y: 100, w: 120, h: 60, inPins: ["a", "b"], outPins: ["c"],
    pinPlacements: {
      in: { a: { side: "LEFT", offset: -15 }, b: { side: "LEFT", offset: 15 } },
      out: { c: { side: "RIGHT", offset: 5 } },
    },
  });
  const layout: LayoutResult = {
    width: 400, height: 200, lanes: [], nodes: [source, target],
    routedEdges: [{
      edge: flow("source", "target", { dstPin: "a" }),
      path: [[40, 70], [75, 70], [75, 85], [186, 85]],
    }],
  };
  const result = straightenHorizontalInputs(layout);
  const moved = byId(result.nodes, "target");

  expect(moved.y).not.toBe(target.y);
  expect(moved.h).toBeGreaterThan(target.h);
  expect(findPinAnchor(moved, "in", "a")?.y).toBe(70);
  expect(findPinAnchor(moved, "in", "b")).toEqual(findPinAnchor(target, "in", "b"));
  expect(findPinAnchor(moved, "out", "c")).toEqual(findPinAnchor(target, "out", "c"));
  expect(result.routedEdges[0]!.path).toEqual([[40, 70], [186, 70]]);
});

it("stabilizes a chain of inputs that free each other's pin slots", () => {
  const target = node("target", "action", {
    x: 200, y: 100, w: 80, h: 160, inPins: ["top", "a", "b", "c", "bottom"],
    hideInPinLabels: true,
    pinPlacements: {
      in: {
        top: { side: "LEFT", offset: -60 }, a: { side: "LEFT", offset: -10 },
        b: { side: "LEFT", offset: 10 }, c: { side: "LEFT", offset: 30 },
        bottom: { side: "LEFT", offset: 60 },
      },
      out: {},
    },
  });
  const layout: LayoutResult = {
    width: 400, height: 220, lanes: [],
    nodes: [
      node("source-a", "object", { x: 20, y: 70, w: 40, h: 10 }),
      node("source-b", "object", { x: 20, y: 90, w: 40, h: 10 }),
      node("source-c", "object", { x: 20, y: 110, w: 40, h: 10 }),
      target,
    ],
    routedEdges: [
      { edge: flow("source-c", "target", { dstPin: "c" }), path: [[40, 110], [120, 110], [120, 130], [156, 130]] },
      { edge: flow("source-b", "target", { dstPin: "b" }), path: [[40, 90], [100, 90], [100, 110], [156, 110]] },
      { edge: flow("source-a", "target", { dstPin: "a" }), path: [[40, 70], [80, 70], [80, 90], [156, 90]] },
    ],
  };
  const blocked = { ...layout, routedEdges: layout.routedEdges.slice(0, 2) };
  expect(straightenHorizontalInputs(blocked)).toBe(blocked);

  const result = straightenHorizontalInputs(layout);
  expect(result.routedEdges.map(wire => wire.path)).toEqual([
    [[40, 110], [156, 110]],
    [[40, 90], [156, 90]],
    [[40, 70], [156, 70]],
  ]);
  expect(straightenHorizontalInputs(result)).toBe(result);
  expect(layout.routedEdges.every(wire => wire.path.length === 4)).toBe(true);
});

it("removes dependent fan-out doglegs without disturbing a shared branch", () => {
  const target = node("target", "action", {
    x: 200, y: 100, w: 80, h: 40, inPins: ["in"], hideInPinLabels: true,
    pinPlacements: { in: { in: { side: "LEFT", offset: 0 } }, out: {} },
  });
  const layout: LayoutResult = {
    width: 400, height: 220, lanes: [],
    nodes: [node("source", "object", { x: 20, y: 70, w: 40, h: 10 }), target],
    routedEdges: [
      {
        edge: flow("source", "target", { dstPin: "in" }),
        path: [[40, 70], [70, 70], [70, 80], [100, 80], [100, 90], [130, 90], [130, 100], [156, 100]],
      },
      { edge: control("source", "other"), path: [[40, 70], [70, 70], [70, 40], [100, 40]] },
    ],
  };
  const parallelActions = new Set(["target"]);
  const result = straightenHorizontalInputs(layout, parallelActions);
  expect(result.routedEdges[0]!.path).toEqual([[40, 70], [70, 70], [70, 80], [156, 80]]);
  expect(result.routedEdges[1]!.path).toEqual(layout.routedEdges[1]!.path);
  expect(straightenHorizontalInputs(result, parallelActions)).toBe(result);
});

describe("wires meet pins", () => {
  const graph = () => ({
    nodes: [
      node("a", "object", { label: "a" }),
      node("act", "action", { inPins: ["x", "y"], outPins: ["r"] }),
      node("c", "object", { label: "c" }),
    ],
    edges: [
      flow("a", "act", { dstPin: "y" }),
      flow("act", "c", { srcPin: "r" }),
    ],
  });
  const lr = () => {
    const { nodes, edges } = graph();
    return layoutGraph(nodes, edges, "LR");
  };

  // Wires used to stop 4 px short of every input pin because ELK's port and
  // the drawn pin were positioned independently.
  it("ends an input wire on the outer edge of the pin it targets (LR)", async () => {
    const layout = await lr();
    const anchor = findPinAnchor(byId(layout.nodes, "act"), "in", "y", "LR")!;
    const end = last(requireAt(layout.routedEdges, 0).path);
    expect(end[0]).toBeCloseTo(anchor.x, 5);
    expect(end[1]).toBeCloseTo(anchor.y, 5);
  });

  it("keeps an unrouted edge without shifting the routes of later edges", async () => {
    const { nodes, edges } = graph();
    const skipped = flow("missing", "act", { dstPin: "x" });
    const inbound = requireAt(edges, 0);
    const { nodes: placed, routedEdges } = await layoutGraph(nodes, [skipped, ...edges]);
    expect(routedEdges.map(({ edge }) => edge)).toEqual([skipped, ...edges]);
    expect(requireAt(routedEdges, 0).path).toEqual([]);
    const { path } = requireAt(routedEdges, 1);
    const anchor = findPinAnchor(byId(placed, inbound.to), "in", "y", "LR")!;
    expect(last(path)[0]).toBeCloseTo(anchor.x, 5);
    expect(last(path)[1]).toBeCloseTo(anchor.y, 5);
  });

  it("starts an output wire on the outer edge of its pin (LR)", async () => {
    const layout = await lr();
    const anchor = findPinAnchor(byId(layout.nodes, "act"), "out", "r", "LR")!;
    const start = first(requireAt(layout.routedEdges, 1).path);
    expect(start[0]).toBeCloseTo(anchor.x, 5);
    expect(start[1]).toBeCloseTo(anchor.y, 5);
  });

  it("records a center-relative placement for every pin of an action", async () => {
    const act = byId((await lr()).nodes, "act");
    expect(Object.keys(act.pinPlacements!.in)).toEqual(["x", "y"]);
    expect(Object.keys(act.pinPlacements!.out)).toEqual(["r"]);
  });

  it("centres each pin square on the node border on all four sides", async () => {
    const lrAct = byId((await lr()).nodes, "act");
    expect(pinCenter(lrAct, lrAct.pinPlacements!.in.x!)[0]).toBeCloseTo(lrAct.x - lrAct.w / 2, 5);
    expect(pinCenter(lrAct, lrAct.pinPlacements!.out.r!)[0]).toBeCloseTo(lrAct.x + lrAct.w / 2, 5);

    const { nodes, edges } = graph();
    const tb = await layoutGraph(nodes, edges, "TB");
    const tbAct = byId(tb.nodes, "act");
    expect(pinCenter(tbAct, tbAct.pinPlacements!.in.x!)[1]).toBeCloseTo(tbAct.y - tbAct.h / 2, 5);
    expect(pinCenter(tbAct, tbAct.pinPlacements!.out.r!)[1]).toBeCloseTo(tbAct.y + tbAct.h / 2, 5);
  });

  it("keeps the first declared input pin above the second", async () => {
    const act = byId((await lr()).nodes, "act");
    expect(act.pinPlacements!.in.x!.offset).toBeLessThan(act.pinPlacements!.in.y!.offset);
  });

  it("centres a lone pin on its side", async () => {
    const nodes = [node("a", "object"), node("act", "action", { inPins: ["x"], outPins: ["r"] }), node("c", "object")];
    const r = await layoutGraph(nodes, [flow("a", "act", { dstPin: "x" }), flow("act", "c", { srcPin: "r" })], "LR");
    const act = byId(r.nodes, "act");
    expect(findPinAnchor(act, "in", "x", "LR")!.y).toBeCloseTo(act.y, 5);
  });

  // In TB layouts ELK routed to the north / south sides while the pins stayed
  // on west / east, so arrows entered a node where no pin was drawn.
  it("draws pins on the north and south sides in TB layouts and ends wires on them", async () => {
    const { nodes, edges } = graph();
    const r = await layoutGraph(nodes, edges, "TB");
    const act = byId(r.nodes, "act");
    expect(act.pinPlacements!.in.y!.side).toBe("UP");
    expect(act.pinPlacements!.out.r!.side).toBe("DOWN");
    const anchor = findPinAnchor(act, "in", "y", "TB")!;
    const { path } = requireAt(r.routedEdges, 0);
    expect(last(path)[0]).toBeCloseTo(anchor.x, 5);
    expect(last(path)[1]).toBeCloseTo(anchor.y, 5);
    expect(last(path)[0]).toBe(requireAt(path, path.length - 2)[0]); // arrives vertically
  });

  it("keeps same-named in and out pins apart", async () => {
    const nodes = [node("a", "object"), node("act", "action", { inPins: ["_"], outPins: ["_"] }), node("c", "object")];
    const r = await layoutGraph(nodes, [flow("a", "act", { dstPin: "_" }), flow("act", "c", { srcPin: "_" })], "LR");
    const act = byId(r.nodes, "act");
    expect(act.pinPlacements!.in._!.side).toBe("LEFT");
    expect(act.pinPlacements!.out._!.side).toBe("RIGHT");
  });
});

describe("action sizing", () => {
  it("reserves space for pin captions and grows for multiple pin rows", () => {
    const simple = node("simple", "action", { label: "run", inPins: ["x"], outPins: ["_"] });
    const multi = node("multi", "action", {
      label: "apply",
      inPins: ["function", "value"],
      outPins: ["_"],
    });
    const [simpleW, simpleH] = nodeDimensions(simple);
    const [multiW, multiH] = nodeDimensions(multi);
    expect(multiW).toBeGreaterThan(simpleW);
    expect(multiH).toBeGreaterThan(simpleH);
  });
});

describe("wires meet nodes without pins", () => {
  // Giving an action fixed pin positions made ELK attach pin-less wires at the
  // node's top corner instead of the middle of its side.
  it("attaches to the middle of a side of a pin-less action, not its corner", async () => {
    const nodes = [node("a", "object"), node("act", "action"), node("c", "object")];
    const r = await layoutGraph(nodes, [flow("a", "act"), flow("act", "c")], "LR");
    const act = byId(r.nodes, "act");
    const end = last(requireAt(r.routedEdges, 0).path);
    expect(end[0]).toBeCloseTo(act.x - act.w / 2, 5);
    expect(Math.abs(end[1] - act.y)).toBeLessThan(act.h / 2 - 6);
  });
});

describe("control-flow wires", () => {
  const twoActions = () => ({
    nodes: [
      node("a", "object"), node("b", "object"),
      node("p", "action", { inPins: ["i"], outPins: ["o"] }),
      node("q", "action", { inPins: ["i"], outPins: ["o"] }),
      node("x", "object"), node("y", "object"),
    ],
    edges: [
      control("p", "q"),
      flow("a", "p", { dstPin: "i" }), flow("p", "x", { srcPin: "o" }),
      flow("b", "q", { dstPin: "i" }), flow("q", "y", { srcPin: "o" }),
    ],
  });

  it("leaves and enters on the top border when object flows use the pin sides", async () => {
    const { nodes, edges } = twoActions();
    const r = await layoutGraph(nodes, edges, "LR");
    const [p, q] = [byId(r.nodes, "p"), byId(r.nodes, "q")];
    const { path } = requireAt(r.routedEdges, 0);
    expect(first(path)[1]).toBeCloseTo(p.y - p.h / 2, 5);
    expect(last(path)[1]).toBeCloseTo(q.y - q.h / 2, 5);
  });

  it("keeps a pure sequence on the flow-facing sides", async () => {
    const nodes = [node("p", "action"), node("q", "action")];
    const r = await layoutGraph(nodes, [control("p", "q")], "LR");
    const [p, q] = [byId(r.nodes, "p"), byId(r.nodes, "q")];
    const { path } = requireAt(r.routedEdges, 0);
    expect(first(path)[0]).toBeCloseTo(p.x + p.w / 2, 5);
    expect(last(path)[0]).toBeCloseTo(q.x - q.w / 2, 5);
    expect(path.every(([, y]) => Math.abs(y - p.y) < 1)).toBe(true);
  });

  it("gives the arrowhead a straight run into the target", async () => {
    const { nodes, edges } = twoActions();
    const r = await layoutGraph(nodes, edges, "LR");
    expect(lastRun(requireAt(r.routedEdges, 0).path)).toBeGreaterThanOrEqual(ARROW_DEPTH);
  });
});

describe("decision and merge nodes", () => {
  it("starts every branch on the diamond's vertex", async () => {
    const nodes = [
      node("src", "object"), node("d", "decision"), node("l", "object"), node("r", "object"),
    ];
    const edges = [flow("src", "d"), control("d", "l"), control("d", "r")];
    const res = await layoutGraph(nodes, edges, "LR");
    const d = byId(res.nodes, "d");
    res.routedEdges.slice(1).forEach(({ path }) => {
      expect(first(path)[0]).toBeCloseTo(d.x + d.w / 2, 5);
      expect(first(path)[1]).toBeCloseTo(d.y, 5);
    });
    const end = last(requireAt(res.routedEdges, 0).path);
    expect(end[0]).toBeCloseTo(d.x - d.w / 2, 5);
    expect(end[1]).toBeCloseTo(d.y, 5);
  });
});

describe("ensureArrowApproach", () => {
  const p = (...pts: [number, number][]): EdgePolyline => pts;

  // ELK sometimes bends 8 px above a node, leaving a final segment shorter
  // than the 12 px arrowhead; the renderer then trimmed it to nothing and the
  // arrow lost its direction.
  it("lengthens a final run that is too short by moving the run before it", () => {
    const out = ensureArrowApproach(p([0, 100], [0, 40], [300, 40], [300, 48]));
    expect(lastRun(out)).toBeGreaterThanOrEqual(ARROW_APPROACH);
    expect(out[out.length - 1]).toEqual([300, 48]);
    expect(out[0]).toEqual([0, 100]);
    expect(out[1]![1]).toBe(out[2]![1]); // the shifted run stays level
  });

  it("leaves a long enough run alone", () => {
    const path = p([0, 100], [0, 20], [300, 20], [300, 48]);
    expect(ensureArrowApproach(path)).toEqual(path);
  });

  it("does not move a pin by shifting the first point", () => {
    const path = p([0, 40], [300, 40], [300, 48]);
    expect(ensureArrowApproach(path)).toEqual(path);
  });
});

describe("note attachments", () => {
  const setup = (noteX: number, noteY: number, pins: Partial<GNode> = {}) => {
    const target = node("t", "action", { x: 200, y: 100, w: 120, h: 44, ...pins });
    const note = node("n", "note", { x: noteX, y: noteY, w: 100, h: 40 });
    const edge = noteAttachment("n", "t");
    const ctx = buildContext([note, target], [edge], "LR", []);
    const run = () => requireAt(attachNotes([{ edge, path: [[0, 0], [1, 1]] }], ctx), 0).path;
    return { target, note, run };
  };

  // ELK ended these dashed lines in the target's top-left corner.
  it("meets the target on the middle of a border, not a corner", () => {
    const { target, run } = setup(200, 20);
    const end = last(run());
    expect(end[0]).toBeCloseTo(target.x, 5);
    expect(end[1]).toBeCloseTo(target.y - target.h / 2, 5);
  });

  it("avoids the side that carries the target's pins", () => {
    const { target, run } = setup(40, 100, {
      inPins: ["a"],
      pinPlacements: { in: { a: { side: "LEFT", offset: 0 } }, out: {} },
    });
    const end = last(run());
    expect(end[0]).not.toBeCloseTo(target.x - target.w / 2);
  });
});

describe("lanes", () => {
  const lanes: LaneSpec[] = [
    { id: "plain", label: "Plain", members: ["x", "h"] },
    { id: "monad", label: "Monad", members: ["bind"] },
  ];
  const nodes = [
    node("x", "object", { label: "xs" }),
    node("h", "object", { label: "fn", isHof: true }),
    node("bind", "action", { inPins: ["m", "f"], outPins: ["_"] }),
  ];
  const edges = [flow("x", "bind", { dstPin: "m" }), flow("h", "bind", { dstPin: "f", isHof: true })];

  it("records that cross-lane inputs sit on the top of the action", async () => {
    const bind = byId((await layoutGraph(nodes, edges, "LR", lanes)).nodes, "bind");
    expect(bind.pinPlacements!.in.m!.side).toBe("UP");
    expect(bind.pinPlacements!.in.f!.side).toBe("UP");
  });

  it("drops an aligned cross-lane action output straight down from a bottom pin", async () => {
    const r = await layoutGraph(
      [node("a", "object"), node("lift", "action", { inPins: ["a"], outPins: ["Ma"] }), node("Ma", "object")],
      [flow("a", "lift", { dstPin: "a" }), flow("lift", "Ma", { srcPin: "Ma" })],
      "LR",
      [
        { id: "value", label: "Value", members: ["a", "lift"], memberSlots: [0, 1] },
        { id: "monad", label: "Monad", members: ["Ma"], memberSlots: [1] },
      ],
    );
    expect(byId(r.nodes, "lift").pinPlacements!.out.Ma!.side).toBe("DOWN");
    const drop = r.routedEdges.find(({ edge }) => edge.to === "Ma")!.path;
    expect(drop).toHaveLength(2);
    expect(drop[0]![0]).toBeCloseTo(drop[1]![0], 5);
  });

  it("starts an LR source in lane 1 on the lower border", async () => {
    const { source, start } = await layoutCrossLaneObject("LR", "first");
    expect(start[1]).toBeCloseTo(source.y + source.h / 2, 5);
  });

  it("starts an LR source in lane 2 on the upper border", async () => {
    const { source, start } = await layoutCrossLaneObject("LR", "second");
    expect(start[1]).toBeCloseTo(source.y - source.h / 2, 5);
  });

  it("starts a TB source in lane 1 on the right border", async () => {
    const { source, start } = await layoutCrossLaneObject("TB", "first");
    expect(start[0]).toBeCloseTo(source.x + source.w / 2, 5);
  });

  it("starts a TB source in lane 2 on the left border", async () => {
    const { source, start } = await layoutCrossLaneObject("TB", "second");
    expect(start[0]).toBeCloseTo(source.x - source.w / 2, 5);
  });

  // The lane rewrite used the node centre for the pin, so wires ended between
  // two pins or came in horizontally.
  it("ends each cross-lane wire on its own pin, arriving from above", async () => {
    const r = await layoutGraph(nodes, edges, "LR", lanes);
    const bind = byId(r.nodes, "bind");
    expect(r.routedEdges.map(({ edge }) => objectFlowOf(edge).dstPin)).toEqual(["m", "f"]);
    r.routedEdges.forEach(({ edge, path }) => {
      const pin = objectFlowOf(edge).dstPin!;
      const anchor = findPinAnchor(bind, "in", pin, "LR")!;
      expect(last(path)[0]).toBeCloseTo(anchor.x, 5);
      expect(last(path)[1]).toBeCloseTo(anchor.y, 5);
      expect(path[path.length - 2]![0]).toBeCloseTo(anchor.x); // final run is vertical
      expect(path[path.length - 2]![1]).toBeLessThan(anchor.y);
    });
  });

  // Both inputs are aligned over the same action; they used to be drawn on top
  // of one another, hiding one.
  it("stacks members that the column alignment puts in the same place", () => {
    const placed = [
      node("x", "object", { x: 60, y: 50, w: 110, h: 38 }),
      node("h", "object", { x: 220, y: 50, w: 110, h: 38, isHof: true }),
      node("bind", "action", { x: 400, y: 200, w: 120, h: 44, inPins: ["m", "f"], outPins: ["_"] }),
    ];
    const out = adjustLanePositions(placed, edges, buildContext(placed, edges, "LR", lanes));
    const [x, h] = [byId(out, "x"), byId(out, "h")];
    expect(x.x).toBe(h.x); // both aligned over the action...
    expect(Math.abs(x.y - h.y)).toBeGreaterThanOrEqual((x.h + h.h) / 2); // ...but not on top of each other
  });

  it("keeps uneven stacked members in lane order with the configured gap", () => {
    const placed = [
      node("a", "object", { w: 40, h: 10 }),
      node("b", "object", { w: 60, h: 20 }),
      node("c", "object", { w: 50, h: 30 }),
    ];
    const lane = [{ id: "values", members: ["a", "b", "c"], memberSlots: [0, 0, 0] }];
    const result = adjustLanePositions(placed, [], buildContext(placed, [], "LR", lane));
    const [a, b, c] = ["a", "b", "c"].map(id => byId(result, id));

    expect([a!.x, b!.x, c!.x]).toEqual([a!.x, a!.x, a!.x]);
    expect(b!.y - b!.h / 2 - (a!.y + a!.h / 2)).toBeCloseTo(NODE_NODE, 5);
    expect(c!.y - c!.h / 2 - (b!.y + b!.h / 2)).toBeCloseTo(NODE_NODE, 5);
  });

  it("keeps each lane below the one above it", async () => {
    const { nodes: out } = await layoutGraph(nodes, edges, "LR", lanes);
    const upperBottom = Math.max(...["x", "h"].map(id => byId(out, id).y + byId(out, id).h / 2));
    const lowerTop = byId(out, "bind").y - byId(out, "bind").h / 2;
    expect(lowerTop).toBeGreaterThan(upperBottom);
  });

  it("places vertical lanes side by side and routes a function into the matching row", async () => {
    const columns = [
      { id: "functions", members: ["h"], memberSlots: [1] },
      { id: "list", members: ["x", "bind", "result"], memberSlots: [0, 1, 2] },
    ];
    const layout = await layoutGraph([...nodes, node("result", "object")],
      [...edges, flow("bind", "result", { srcPin: "_" })], "TB", columns);
    const [left, right] = layout.lanes;
    expect(left!.x + left!.w).toBeCloseTo(right!.x, 5);
    expect(left!.h).toBeCloseTo(right!.h, 5);
    const bind = byId(layout.nodes, "bind");
    expect(byId(layout.nodes, "h").y).toBeCloseTo(bind.y, 5);
    columns.forEach((lane, i) => {
      const box = requireAt(layout.lanes, i);
      lane.members.forEach(id => {
        const n = byId(layout.nodes, id);
        expect(n.x - n.w / 2).toBeGreaterThan(box.x);
        expect(n.x + n.w / 2).toBeLessThan(box.x + box.w);
        expect(n.y - n.h / 2).toBeGreaterThanOrEqual(box.y + 18 + 8);
        expect(n.y + n.h / 2).toBeLessThan(box.y + box.h);
      });
    });
    const fn = findPinAnchor(bind, "in", "f", "TB")!;
    const side = requireAt(layout.routedEdges, 1).path;
    expect(last(side)[0]).toBeCloseTo(fn.x, 5);
    expect(last(side)[1]).toBeCloseTo(fn.y, 5);
    expect(first(side)[0]).toBeLessThan(fn.x);
    expect(first(side)[1]).toBeCloseTo(fn.y, 5);
    [0, 2].forEach(i => {
      const wire = requireAt(layout.routedEdges, i).path;
      expect(wire).toHaveLength(2);
      expect(first(wire)[0]).toBeCloseTo(last(wire)[0], 5);
      expect(first(wire)[1]).toBeLessThan(last(wire)[1]);
    });
  });

  it("reattaches control flow after moving actions into a vertical lane", async () => {
    const result = await layoutGraph([node("a", "action"), node("b", "action")],
      [control("a", "b")], "TB", [{ id: "steps", members: ["a", "b"] }]);
    const a = byId(result.nodes, "a"), b = byId(result.nodes, "b");
    const path = requireAt(result.routedEdges, 0).path;
    expect(first(path)).toEqual([a.x, a.y + a.h / 2]);
    expect(last(path)).toEqual([b.x, b.y - b.h / 2]);
  });

  it("keeps a plain-lane result beside the HOF, not between it and the action", async () => {
    const defaultLanes: LaneSpec[] = [
      { id: "plain", members: ["h", "result"] },
      { id: "monad", members: ["x", "bind"] },
    ];
    const result = node("result", "object");
    const inputs = [
      node("x", "action", { outPins: ["_"] }),
      nodes[1]!,
      nodes[2]!,
      result,
    ];
    const connections = [
      flow("x", "bind", { srcPin: "_", dstPin: "m" }),
      flow("h", "bind", { dstPin: "f", isHof: true }),
      flow("bind", result.id, { srcPin: "_" }),
    ];
    const { nodes: out, routedEdges } = await layoutGraph(inputs, connections, "LR", defaultLanes);
    const hof = byId(out, "h"), output = byId(out, result.id);
    expect(output.x).toBeGreaterThan(hof.x + hof.w / 2 + output.w / 2);
    expect(output.y).toBeCloseTo(hof.y, 5);
    const { path: wire } = requireAt(routedEdges, 1);
    expect(wire).toHaveLength(2);
    expect(first(wire)[0]).toBeCloseTo(last(wire)[0], 5);
  });

  it("aligns explicit columns on compact row baselines, including unconnected values", () => {
    const columnLanes: LaneSpec[] = [
      { id: "mapped", label: "Mapped", members: ["input", "output"], memberSlots: [0, 1] },
      { id: "codomain", label: "Codomain", members: ["unreached"], memberSlots: [1] },
    ];
    const placed = [
      node("input", "object", { x: 60, y: 50, w: 110, h: 38 }),
      node("output", "object", { x: 220, y: 115, w: 110, h: 38 }),
      node("unreached", "object", { x: 20, y: 400, w: 110, h: 38 }),
    ];
    const edge = flow("input", "output", { label: "double" });
    const ctx = buildContext(placed, [edge], "LR", columnLanes);
    const out = adjustLanePositions(placed, [edge], ctx);
    expect(byId(out, "output").x).toBeCloseTo(byId(out, "unreached").x, 5);
    expect(byId(out, "output").y).toBeCloseTo(byId(out, "input").y, 5);
    expect(byId(out, "output").x).toBeGreaterThan(byId(out, "input").x);
    expect(byId(out, "unreached").y - byId(out, "output").y).toBeLessThan(100);
  });

  it("grows the canvas and lanes to contain a return wire that loops below its source", async () => {
    const lanes: LaneSpec[] = [
      { id: "caller", members: ["call"], memberSlots: [0] },
      { id: "callee", members: ["step", "last"], memberSlots: [1, 2] },
    ];
    const nodes = [
      node("call", "action", { inPins: ["returned"], outPins: ["arg"] }),
      node("step", "action", { inPins: ["in"], outPins: ["out"] }),
      node("last", "action", { inPins: ["in"], outPins: ["out"] }),
    ];
    const edges = [
      flow("call", "step", { srcPin: "arg", dstPin: "in" }),
      flow("step", "last", { srcPin: "out", dstPin: "in" }),
      flow("last", "call", { srcPin: "out", dstPin: "returned" }),
    ];
    const r = await layoutGraph(nodes, edges, "TB", lanes);
    const lowest = Math.max(...r.routedEdges.flatMap(({ path }) => path.map(([, y]) => y)));
    const lastNode = byId(r.nodes, "last");
    expect(lowest).toBeGreaterThan(lastNode.y + lastNode.h / 2);
    expect(r.height).toBeGreaterThan(lowest);
    expect(Math.min(...r.lanes.map(lane => lane.y + lane.h))).toBeGreaterThan(lowest);
  });

  it.each(["LR", "TB"] as const)("slides a %s input block across the flow to meet an off-centre pin", async dir => {
    const lanes: LaneSpec[] = [{ id: "program", members: ["xs", "bind", "result"], memberSlots: [0, 1, 2] }];
    const nodes = [
      node("xs", "object", { w: 100, h: 36 }),
      node("bind", "action", { inPins: ["list", "returned"], outPins: ["done", "element"] }),
      node("result", "object", { w: 160, h: 36 }),
      node("f", "action", { inPins: ["x"], outPins: ["y"] }),
    ];
    const edges = [
      flow("xs", "bind", { dstPin: "list" }),
      flow("bind", "result", { srcPin: "done" }),
      flow("bind", "f", { srcPin: "element", dstPin: "x" }),
      flow("f", "bind", { srcPin: "y", dstPin: "returned" }),
    ];
    const r = await layoutGraph(nodes, edges, dir, [...lanes, { id: "fn", members: ["f"], memberSlots: [1] }]);
    const bind = byId(r.nodes, "bind");
    const across = (p: { x: number; y: number }) => dir === "TB" ? p.x : p.y;
    const ends = ([["xs", "bind", "list", "in"], ["bind", "result", "done", "out"]] as const).map(([from, to, pin, direction]) => {
      const path = r.routedEdges.find(w => w.edge.from === from && w.edge.to === to)!.path;
      const [[x0, y0], [x1, y1]] = [first(path), last(path)];
      return { bends: path.length - 2, offset: across({ x: x1 - x0, y: y1 - y0 }),
        pinOffset: across(findPinAnchor(bind, direction, pin, dir)!) - across(bind) };
    });
    expect(ends.map(e => [e.bends, Math.round(e.offset)])).toEqual([[0, 0], [0, 0]]);
    expect(ends.every(e => Math.abs(e.pinOffset) > 1)).toBe(true);
  });

  it("keeps the call row straight when a function arrives at a perpendicular pin", async () => {
    const columnLanes: LaneSpec[] = [
      { id: "function", members: ["f"], memberSlots: [1] },
      { id: "call", members: ["arg", "apply", "result"], memberSlots: [0, 1, 2] },
    ];
    const callNodes = [
      node("f", "object", { isHof: true }),
      node("arg", "object"),
      node("apply", "action", { inPins: ["f", "arg"], outPins: ["_"] }),
      node("result", "object"),
    ];
    const callEdges = [
      flow("f", "apply", { dstPin: "f", isHof: true }),
      flow("arg", "apply", { dstPin: "arg" }),
      flow("apply", "result", { srcPin: "_" }),
    ];
    const { routedEdges, lanes, nodes: placed } = await layoutGraph(callNodes, callEdges, "LR", columnLanes);
    routedEdges.slice(1).forEach(({ path }) => {
      expect(path).toHaveLength(2);
      expect(first(path)[1]).toBeCloseTo(last(path)[1], 5);
    });
    columnLanes.forEach((lane, i) => {
      const top = Math.min(...lane.members.map(id => {
        const n = byId(placed, id);
        return n.y - n.h / 2;
      }));
      expect(top - (lanes[i]!.y + 18)).toBeGreaterThanOrEqual(8);
    });
  });
});
