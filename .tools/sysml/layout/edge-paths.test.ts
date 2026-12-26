import { describe, it, expect } from "vitest";
import type { ControlFlowEdge, GNode, GEdge, ObjectFlowEdge } from "../types.ts";
import { requireAt } from "../lib/fp.ts";
import { boxOf, overlap, segmentBox } from "../lib/geometry.ts";
import { buildContext } from "./context.ts";
import { snapDecisionMergeEdges, straightenLaneEdges } from "./edge-paths.ts";
import { nodeGeometry } from "./node-geometry.ts";
import { pathClearsBoxes } from "./routing.ts";
import type { EdgePolyline, LaneSpec } from "./types.ts";
import { action, controlFlow, objectFlow } from "../test-utils/graph-fixtures.ts";

function makeNode(overrides: Partial<GNode> & { id: string }): GNode {
  return action(overrides.id, overrides);
}

function makeEdge(overrides: Partial<ControlFlowEdge> & { from: string; to: string }): ControlFlowEdge {
  return controlFlow(overrides.from, overrides.to, overrides);
}

function makeObjectEdge(overrides: Partial<ObjectFlowEdge> & { from: string; to: string }): ObjectFlowEdge {
  return objectFlow(overrides.from, overrides.to, overrides);
}

describe("snapDecisionMergeEdges", () => {
  it("rewrites decision→merge edge to L-shape in LR mode", () => {
    const decision = makeNode({ id: "d", kind: "decision", x: 100, y: 50 });
    const merge = makeNode({ id: "m", kind: "merge", x: 200, y: 100 });
    const edge = makeEdge({ from: "d", to: "m" });
    const ctx = buildContext([decision, merge], [edge], "LR", []);
    const path: EdgePolyline = [[100, 50], [120, 60], [180, 90], [200, 100]];

    const result = snapDecisionMergeEdges([{ edge, path }], ctx);
    expect(result).toEqual([{ edge, path: [[100, 50], [100, 100], [200, 100]] }]);
  });

  it("rewrites to straight line when x matches in LR mode", () => {
    const decision = makeNode({ id: "d", kind: "decision", x: 100, y: 50 });
    const merge = makeNode({ id: "m", kind: "merge", x: 100, y: 100 });
    const edge = makeEdge({ from: "d", to: "m" });
    const ctx = buildContext([decision, merge], [edge], "LR", []);
    const path: EdgePolyline = [[100, 50], [100, 100]];
    const result = snapDecisionMergeEdges([{ edge, path }], ctx);
    expect(result).toEqual([{ edge, path }]);
  });

  it("does not touch non-decision→merge edges", () => {
    const a = makeNode({ id: "a" });
    const b = makeNode({ id: "b" });
    const edge = makeEdge({ from: "a", to: "b" });
    const ctx = buildContext([a, b], [edge], "LR", []);

    const original = { edge, path: [[0, 0], [50, 25], [100, 50]] as const };
    const result = snapDecisionMergeEdges([original], ctx);
    expect(result[0]).toBe(original);
  });
});

describe("straightenLaneEdges", () => {
  const lanesOf = (...members: string[][]): LaneSpec[] =>
    members.map((m, i) => ({ id: `L${i}`, members: m }));
  const straighten = (edge: GEdge, path: EdgePolyline, ctx: ReturnType<typeof buildContext>) =>
    requireAt(straightenLaneEdges([{ edge, path }], ctx), 0).path;
  const actionWithUpperPins = () => makeNode({
    id: "act", kind: "action", x: 100, y: 80, w: 60, h: 30, inPins: ["a", "b"],
    pinPlacements: { in: { a: { side: "UP", offset: -12 }, b: { side: "UP", offset: 12 } }, out: {} },
  });

  it("redraws a same-lane edge between the facing sides as a straight line when they are level", () => {
    const a = makeNode({ id: "a", kind: "action", x: 50, y: 50, w: 40, h: 20 });
    const b = makeNode({ id: "b", kind: "action", x: 150, y: 50, w: 40, h: 20 });
    const edge = makeObjectEdge({ from: "a", to: "b" });
    const ctx = buildContext([a, b], [edge], "LR", lanesOf(["a", "b"]));

    const path = straighten(edge, [[70, 50], [70, 30], [130, 30], [130, 50]], ctx);
    expect(path).toEqual([[70, 50], [130, 50]]);
  });

  // The ELK route is stale once lane passes have moved the nodes, so a
  // same-lane edge between nodes at different heights is rebuilt too.
  it("redraws a same-lane edge at different heights as a Z between the facing sides", () => {
    const a = makeNode({ id: "a", kind: "action", x: 50, y: 50, w: 40, h: 20 });
    const b = makeNode({ id: "b", kind: "action", x: 150, y: 80, w: 40, h: 20 });
    const edge = makeObjectEdge({ from: "a", to: "b" });
    const ctx = buildContext([a, b], [edge], "LR", lanesOf(["a", "b"]));

    const path = straighten(edge, [[70, 50], [130, 80]], ctx);
    expect(path).toEqual([[70, 50], [100, 50], [100, 80], [130, 80]]);
  });

  it("drops a cross-lane object→action wire vertically onto the middle of the action's top", () => {
    const obj = makeNode({ id: "obj", kind: "object", x: 100, y: 30, w: 40, h: 20 });
    const act = makeNode({ id: "act", kind: "action", x: 100, y: 80, w: 60, h: 30 });
    const edge = makeObjectEdge({ from: "obj", to: "act" });
    const ctx = buildContext([obj, act], [edge], "LR", lanesOf(["obj"], ["act"]));

    const path = straighten(edge, [[100, 40], [80, 50], [80, 60], [100, 65]], ctx);
    expect(path).toEqual([[100, 40], [100, 65]]);
  });

  it("ends a cross-lane wire on the pin's outer edge", () => {
    const obj = makeNode({ id: "obj", kind: "object", x: 100, y: 30, w: 40, h: 20 });
    const act = actionWithUpperPins();
    const edge = makeObjectEdge({ from: "obj", to: "act", dstPin: "b" });
    const ctx = buildContext([obj, act], [edge], "LR", lanesOf(["obj"], ["act"]));

    const path = straighten(edge, [[0, 0], [1, 1]], ctx);
    const endpoint = path.at(-1);
    expect(endpoint).toEqual([100 - 30 + 38 + 4, 80 - 15 - 4]);
  });

  const routeAroundBlocker = () => {
    const obj = makeNode({ id: "obj", kind: "object", x: 100, y: 30, w: 40, h: 20 });
    const blocker = makeNode({ id: "blk", kind: "object", x: 100, y: 80, w: 60, h: 20 });
    const act = makeNode({ id: "act", kind: "action", x: 100, y: 140, w: 60, h: 30 });
    const edge = makeObjectEdge({ from: "obj", to: "act" });
    const ctx = buildContext([obj, blocker, act], [edge], "LR", lanesOf(["obj", "blk"], ["act"]));
    return { path: straighten(edge, [[0, 0], [1, 1]], ctx), blocker };
  };

  it("routes around an intermediate node", () => {
    const { path, blocker } = routeAroundBlocker();
    const insideBlocker = path.slice(1).some((point, i) =>
      overlap(segmentBox(requireAt(path, i), point), boxOf(blocker)));
    expect(insideBlocker).toBe(false);
  });

  const pathsThroughThreeNodes = (middleY: number) => {
    const a = makeNode({ id: "a", kind: "object", x: 50, y: 50, w: 40, h: 20 });
    const b = makeNode({ id: "b", kind: "object", x: 150, y: middleY, w: 40, h: 20 });
    const c = makeNode({ id: "c", kind: "object", x: 250, y: 50, w: 40, h: 20 });
    const edges = [
      makeObjectEdge({ from: "a", to: "c" }),
      makeObjectEdge({ from: "a", to: "b" }),
      makeObjectEdge({ from: "b", to: "c" }),
    ];
    const wires = edges.map(edge => ({ edge, path: [[0, 0], [1, 1]] as EdgePolyline }));
    const lanes = lanesOf(["a", "b", "c"]);
    const paths = straightenLaneEdges(wires, buildContext([a, b, c], edges, "LR", lanes)).map(w => w.path);
    return { paths, blocker: b };
  };

  it("routes around an intermediate node", () => {
    const { paths, blocker } = pathsThroughThreeNodes(50);
    const clearsBlocker = pathClearsBoxes(requireAt(paths, 0), nodeGeometry(blocker).visible, 8);
    expect(clearsBlocker).toBe(true);
  });

  it("does not treat the first wire's target as an obstacle", () => {
    const { paths } = pathsThroughThreeNodes(50);
    expect(paths[1]).toEqual([[70, 50], [130, 50]]);
  });

  it("does not treat the second wire's source as an obstacle", () => {
    const { paths } = pathsThroughThreeNodes(50);
    expect(paths[2]).toEqual([[170, 50], [230, 50]]);
  });

  it("recomputes obstacles for moved nodes", () => {
    const { paths } = pathsThroughThreeNodes(150);
    expect(paths[0]).toEqual([[70, 50], [230, 50]]);
  });

  const routeAroundPin = () => {
    const source = makeNode({ id: "source", kind: "object", x: 150, y: 20, w: 10, h: 10 });
    const target = makeNode({ id: "target", kind: "object", x: 150, y: 180, w: 10, h: 10 });
    const blocker = makeNode({
      id: "blocker", x: 100, y: 100, w: 80, h: 40, outPins: ["out"],
      pinPlacements: { in: {}, out: { out: { side: "RIGHT", offset: 0 } } },
    });
    const edge = makeObjectEdge({ from: "source", to: "target" });
    const ctx = buildContext([source, target, blocker], [edge], "LR", lanesOf(["source", "blocker"], ["target"]));
    const path = straighten(edge, [[150, 25], [150, 175]], ctx);
    return { path, blocker };
  };

  it("detours around a neighbouring pin", () => {
    const { path } = routeAroundPin();
    expect(path).not.toEqual([[150, 25], [150, 175]]);
  });

  it("keeps clearance from a neighbouring pin", () => {
    const { path, blocker } = routeAroundPin();
    const clearsPin = pathClearsBoxes(path, nodeGeometry(blocker).occupied, 8);
    expect(clearsPin).toBe(true);
  });

  const routeAroundCaption = () => {
    const source = makeNode({ id: "source", kind: "object", x: 10, y: 65, w: 10, h: 10 });
    const target = makeNode({ id: "target", kind: "object", x: 190, y: 65, w: 10, h: 10 });
    const blocker = makeNode({
      id: "blocker", x: 100, y: 100, w: 80, h: 40, outPins: ["longCaption"],
      pinPlacements: { in: {}, out: { longCaption: { side: "UP", offset: 0 } } },
    });
    const edge = makeObjectEdge({ from: "source", to: "target" });
    const ctx = buildContext([source, target, blocker], [edge], "LR", lanesOf(["source", "blocker", "target"]));
    const path = straighten(edge, [[15, 65], [185, 65]], ctx);
    return { path, blocker };
  };

  it("detours around a neighbouring caption", () => {
    const { path } = routeAroundCaption();
    expect(path).not.toEqual([[15, 65], [185, 65]]);
  });

  it("keeps clearance from a neighbouring caption", () => {
    const { path, blocker } = routeAroundCaption();
    const clearsCaption = pathClearsBoxes(path, nodeGeometry(blocker).captions, 8);
    expect(clearsCaption).toBe(true);
  });
});
