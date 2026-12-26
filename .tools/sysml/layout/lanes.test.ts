import { describe, it, expect } from "vitest";
import type { ControlFlowEdge, GNode, GEdge, ObjectFlowEdge } from "../types.ts";
import { ARROW_APPROACH } from "../types.ts";
import { requireAt } from "../lib/fp.ts";
import { buildContext } from "./context.ts";
import { adjustLanePositions, computeCanvasAndLanes, verticalLaneLayout } from "./lanes.ts";
import type { LaneSpec } from "./types.ts";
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

describe("computeCanvasAndLanes", () => {
  it("uses ELK dimensions when no lanes", () => {
    const ctx = buildContext([], [], "LR", []);
    const result = computeCanvasAndLanes([], ctx, 300, 150);
    expect(result).toMatchObject({ totalW: 300, totalH: 150, laneGeoms: [] });
  });

  it("computes content-based dimensions for lane diagrams", () => {
    const nodes = [makeNode({ id: "a", x: 100, y: 50, w: 60, h: 30 }),
      makeNode({ id: "b", x: 200, y: 100, w: 60, h: 30 })];
    const lanes: LaneSpec[] = [{ id: "top", members: ["a"] }, { id: "bot", members: ["b"] }];
    const ctx = buildContext(nodes, [], "LR", lanes);
    const { totalW, totalH } = computeCanvasAndLanes(nodes, ctx, 500, 500);
    expect([totalW, totalH]).toEqual([260, 127]);
  });

  const stackedLanes = () => {
    const nodes = [
      makeNode({ id: "a", x: 100, y: 30, w: 60, h: 30 }),
      makeNode({ id: "b", x: 100, y: 80, w: 60, h: 30 }),
    ];
    const lanes: LaneSpec[] = [
      { id: "top", label: "Plain", members: ["a"] },
      { id: "bot", label: "Monad", members: ["b"] },
    ];
    const ctx = buildContext(nodes, [], "LR", lanes);
    return computeCanvasAndLanes(nodes, ctx, 500, 200).laneGeoms;
  };

  it("creates both lane geometries", () => {
    const laneGeoms = stackedLanes();
    expect(laneGeoms).toHaveLength(2);
  });

  it("stacks lane geometries flush", () => {
    const laneGeoms = stackedLanes();
    const topBottom = requireAt(laneGeoms, 0).y + requireAt(laneGeoms, 0).h;
    const botTop = requireAt(laneGeoms, 1).y;
    const gap = Math.abs(topBottom - botTop);
    expect(gap).toBeLessThan(1);
  });

  it("retains lane labels", () => {
    const laneGeoms = stackedLanes();
    const labels = laneGeoms.map(lane => lane.label);
    expect(labels).toEqual(["Plain", "Monad"]);
  });

  const enclosingLanes = () => {
    const nodes = [
      makeNode({ id: "late", x: 20, y: 140, w: 20, h: 20 }),
      makeNode({ id: "early", x: 300, y: 50, w: 20, h: 20 }),
      makeNode({ id: "tall", x: 30, y: 80, w: 20, h: 40 }),
    ];
    const lanes: LaneSpec[] = [
      { id: "late", members: ["late"] },
      { id: "empty", members: ["missing"] },
      { id: "early", members: ["early", "tall"] },
    ];
    const ctx = buildContext(nodes, [], "LR", lanes);
    return computeCanvasAndLanes(nodes, ctx, 500, 500);
  };

  it("sizes the canvas around lane members", () => {
    const result = enclosingLanes();
    expect([result.totalW, result.totalH]).toEqual([340, 162]);
  });

  it("preserves empty lanes and declaration order", () => {
    const result = enclosingLanes();
    const bounds = result.laneGeoms.map(({ id, y, h }) => [id, y, h]);
    expect(bounds).toEqual([
      ["late", 115, 47], ["empty", 0, 20], ["early", 20, 95],
    ]);
  });

  const emptyLane = () => {
    const lanes: LaneSpec[] = [{ id: "empty", members: [] }];
    const ctx = buildContext([], [], "LR", lanes);
    return computeCanvasAndLanes([], ctx, 500, 500);
  };

  it("keeps the minimum canvas size without nodes", () => {
    const result = emptyLane();
    expect([result.totalW, result.totalH]).toEqual([230, 112]);
  });

  it("sets empty-lane bounds without nodes", () => {
    const result = emptyLane();
    const bounds = result.laneGeoms.map(({ y, h }) => [y, h]);
    expect(bounds).toEqual([[0, 12]]);
  });

  it("uses node bodies rather than protruding pins for canvas bounds", () => {
    const node = makeNode({ id: "a", x: 195, y: 95, w: 10, h: 10, outPins: ["out"] });
    const lanes: LaneSpec[] = [{ id: "lane", members: ["a"] }];
    const result = computeCanvasAndLanes([node], buildContext([node], [], "LR", lanes), 500, 500);

    expect([result.totalW, result.totalH]).toEqual([230, 112]);
  });
});

describe("verticalLaneLayout", () => {
  const layoutWithEmptyLane = () => {
    const nodes = [
      makeNode({ id: "a", w: 40, h: 20 }),
      makeNode({ id: "b", w: 60, h: 30 }),
      makeNode({ id: "c", w: 30, h: 10 }),
    ];
    const lanes: LaneSpec[] = [
      { id: "empty", label: "Empty", members: [] },
      { id: "first", members: ["a", "b"], memberSlots: [1, 4] },
      { id: "second", members: ["c"], memberSlots: [4] },
    ];
    return verticalLaneLayout(nodes, buildContext(nodes, [], "TB", lanes));
  };

  it("reserves width for an empty lane", () => {
    const [empty] = layoutWithEmptyLane().laneGeoms;
    expect(empty!.w).toBeGreaterThan(0);
  });

  it("places the first lane after the empty lane", () => {
    const [empty, first] = layoutWithEmptyLane().laneGeoms;
    expect(first!.x).toBe(empty!.x + empty!.w);
  });

  it("places the second lane after the first", () => {
    const [, first, second] = layoutWithEmptyLane().laneGeoms;
    expect(second!.x).toBe(first!.x + first!.w);
  });

  it("centers a member in the first lane", () => {
    const result = layoutWithEmptyLane();
    const [, first] = result.laneGeoms;
    const [a] = result.nodes;
    expect(a!.x).toBe(first!.x + first!.w / 2);
  });

  it("centers a member in the second lane", () => {
    const result = layoutWithEmptyLane();
    const [, , second] = result.laneGeoms;
    const [, , c] = result.nodes;
    expect(c!.x).toBe(second!.x + second!.w / 2);
  });

  it("orders members by row slot", () => {
    const [a, b] = layoutWithEmptyLane().nodes;
    expect(a!.y).toBeLessThan(b!.y);
  });

  it("aligns members with the same row slot", () => {
    const [, b, c] = layoutWithEmptyLane().nodes;
    expect(b!.y).toBe(c!.y);
  });

  it("sets the canvas width to the final lane edge", () => {
    const result = layoutWithEmptyLane();
    const [, , second] = result.laneGeoms;
    expect(result.totalW).toBe(second!.x + second!.w);
  });

  const layoutWithSparseSlots = () => {
    const nodes = [
      makeNode({ id: "a", h: 20 }),
      makeNode({ id: "b", h: 10 }),
      makeNode({ id: "c", h: 60 }),
      makeNode({ id: "d", h: 30 }),
    ];
    const lanes: LaneSpec[] = [
      { id: "first", members: ["a", "b"], memberSlots: [9, 2] },
      { id: "second", members: ["c", "d"], memberSlots: [9, 5] },
    ];
    return verticalLaneLayout(nodes, buildContext(nodes, [], "TB", lanes));
  };

  it("aligns sparse slots shared across lanes", () => {
    const [a, , c] = layoutWithSparseSlots().nodes;
    expect(a!.y).toBe(c!.y);
  });

  it("spaces the first sparse rows by their heights", () => {
    const [, b, , d] = layoutWithSparseSlots().nodes;
    expect(d!.y - b!.y).toBe(10 / 2 + 2 * ARROW_APPROACH + 30 / 2);
  });

  it("sizes a shared row to its tallest member", () => {
    const [a, , , d] = layoutWithSparseSlots().nodes;
    expect(a!.y - d!.y).toBe(30 / 2 + 2 * ARROW_APPROACH + 60 / 2);
  });

  const emptyLayout = () => {
    const empty: LaneSpec[] = [{ id: "empty", members: [] }];
    return verticalLaneLayout([], buildContext([], [], "TB", empty));
  };

  it("keeps an empty layout free of nodes", () => {
    const result = emptyLayout();
    expect(result.nodes).toEqual([]);
  });

  it("preserves the empty lane", () => {
    const result = emptyLayout();
    expect(result.laneGeoms).toHaveLength(1);
  });

  it("assigns finite height to an empty layout", () => {
    const result = emptyLayout();
    const finiteHeight = Number.isFinite(result.totalH);
    expect(finiteHeight).toBe(true);
  });

  it("rejects duplicate slots within a lane", () => {
    const nodes = [makeNode({ id: "a" }), makeNode({ id: "b" })];
    const duplicate: LaneSpec[] = [{ id: "same", members: ["a", "b"], memberSlots: [3, 3] }];
    const layout = () => verticalLaneLayout(nodes, buildContext(nodes, [], "TB", duplicate));
    expect(layout).toThrow("Vertical lane 'same' needs distinct member slots");
  });
});

describe("adjustLanePositions", () => {
  it("shifts top-lane members down by 8", () => {
    const a = makeNode({ id: "a", x: 50, y: 30, w: 40, h: 20 });
    const lanes: LaneSpec[] = [{ id: "top", members: ["a"] }, { id: "bot", members: [] }];
    const ctx = buildContext([a], [], "LR", lanes);
    const result = adjustLanePositions([a], [], ctx);
    const shifted = result.find(n => n.id === "a")!;
    expect(shifted.y).toBe(38);
  });

  it("shifts lower-lane members down by 14", () => {
    const b = makeNode({ id: "b", x: 100, y: 80, w: 60, h: 30 });
    const lanes: LaneSpec[] = [{ id: "top", members: [] }, { id: "bot", members: ["b"] }];
    const ctx = buildContext([b], [], "LR", lanes);
    const result = adjustLanePositions([b], [], ctx);
    const shifted = result.find(n => n.id === "b")!;
    expect(shifted.y).toBe(94);
  });

  it("compacts each lower-lane member relative to its adjusted predecessor", () => {
    const nodes = [makeNode({ id: "a", x: 50 }), makeNode({ id: "b", x: 300 }), makeNode({ id: "c", x: 550 })];
    const edges = [makeEdge({ from: "a", to: "b" }), makeEdge({ from: "b", to: "c" })];
    const lanes = [{ id: "top", members: [] }, { id: "bottom", members: ["a", "b", "c"] }];
    const ctx = buildContext(nodes, edges, "LR", lanes);
    const positions = adjustLanePositions(nodes, edges, ctx).map(n => n.x);
    expect(positions).toEqual([50, 150, 250]);
  });

  it("does not move a lower-lane member right to meet the spacing limit", () => {
    const nodes = [makeNode({ id: "a", x: 50 }), makeNode({ id: "b", x: 125 })];
    const edges = [makeEdge({ from: "a", to: "b" })];
    const lanes = [{ id: "top", members: [] }, { id: "bottom", members: ["a", "b"] }];
    const ctx = buildContext(nodes, edges, "LR", lanes);
    const positions = adjustLanePositions(nodes, edges, ctx).map(n => n.x);
    expect(positions).toEqual([50, 125]);
  });

  it("aligns cross-lane object to single target action x", () => {
    const obj = makeNode({ id: "obj", kind: "object", x: 50, y: 30, w: 40, h: 20 });
    const act = makeNode({ id: "act", kind: "action", x: 150, y: 80, w: 60, h: 30 });
    const edges: GEdge[] = [makeObjectEdge({ from: "obj", to: "act" })];
    const lanes: LaneSpec[] = [{ id: "top", members: ["obj"] }, { id: "bot", members: ["act"] }];
    const ctx = buildContext([obj, act], edges, "LR", lanes);
    const result = adjustLanePositions([obj, act], edges, ctx);
    const object = result.find(n => n.id === "obj")!;
    expect(object.x).toBe(150);
  });

  const compactHofTarget = () => {
    const hof = makeNode({ id: "hof", kind: "object", isHof: true, x: 20, w: 80 });
    const previous = makeNode({ id: "previous", kind: "object", x: 50 });
    const target = makeNode({ id: "target", kind: "object", x: 500 });
    const edges: GEdge[] = [
      makeObjectEdge({ from: "hof", to: "target", isHof: true }),
      makeEdge({ from: "previous", to: "target" }),
    ];
    const nodes = [hof, previous, target];
    const ctx = buildContext(nodes, edges, "LR", [
      { id: "top", members: ["hof"] },
      { id: "bottom", members: ["previous", "target"] },
    ]);

    return adjustLanePositions(nodes, edges, ctx);
  };

  it("compacts the lower-lane HOF target", () => {
    const result = compactHofTarget();
    const target = result.find(n => n.id === "target")!;
    expect(target.x).toBe(150);
  });

  it("realigns the HOF after target compaction", () => {
    const result = compactHofTarget();
    const hof = result.find(n => n.id === "hof")!;
    expect(hof.x).toBe(150);
  });

  const placeHof = (lanes: LaneSpec[]) => {
    const hof = makeNode({ id: "hof", kind: "object", isHof: true, x: 20 });
    const target = makeNode({ id: "target", kind: "object", x: 300 });
    const nodes = [hof, target];
    const edges = [makeObjectEdge({ from: "hof", to: "target", isHof: true })];
    const ctx = buildContext(nodes, edges, "LR", lanes);
    return adjustLanePositions(nodes, edges, ctx).find(n => n.id === "hof")!;
  };

  it("does not align HOF endpoints in the same lane", () => {
    const hof = placeHof([{ id: "only", members: ["hof", "target"] }]);
    expect(hof.x).toBe(20);
  });

  it("does not align unranked HOF endpoints", () => {
    const hof = placeHof([]);
    expect(hof.x).toBe(20);
  });

  const placeSink = (lanes: LaneSpec[]) => {
    const action = makeNode({ id: "action", kind: "action", x: 500 });
    const sink = makeNode({ id: "sink", kind: "object", x: 800 });
    const nodes = [action, sink];
    const edges = [makeObjectEdge({ from: "action", to: "sink" })];
    const ctx = buildContext(nodes, edges, "LR", lanes);
    return adjustLanePositions(nodes, edges, ctx).find(n => n.id === "sink")!;
  };

  it("pulls a terminal sink when its source is in a lower lane", () => {
    const sink = placeSink([{ id: "top", members: ["sink"] }, { id: "bottom", members: ["action"] }]);
    expect(sink.x).toBe(632);
  });

  it("does not pull a terminal sink when its source is in the top lane", () => {
    const sink = placeSink([{ id: "top", members: ["action"] }, { id: "bottom", members: ["sink"] }]);
    expect(sink.x).toBe(800);
  });

  const overlappingHofAndSink = () => {
    const hof = makeNode({ id: "hof", kind: "object", isHof: true, x: 200, y: 40, w: 60, h: 30 });
    const sink = makeNode({ id: "sink", kind: "object", x: 200, y: 150, w: 60, h: 30 });
    const producer = makeNode({ id: "producer", x: 200, y: 250 });
    const nodes = [hof, sink, producer];
    const edges = [
      makeObjectEdge({ from: "hof", to: "producer", isHof: true }),
      makeObjectEdge({ from: "producer", to: "sink" }),
    ];
    const ctx = buildContext(nodes, edges, "LR", [
      { id: "top", members: ["sink", "hof"] },
      { id: "bottom", members: ["producer"] },
    ]);

    return adjustLanePositions(nodes, edges, ctx);
  };

  it("keeps the HOF in its lane when sink alignment would overlap", () => {
    const result = overlappingHofAndSink();
    const hof = result.find(n => n.id === "hof")!;
    expect(hof.y).toBe(48);
  });

  it("keeps the sink apart when HOF alignment would overlap", () => {
    const result = overlappingHofAndSink();
    const sink = result.find(n => n.id === "sink")!;
    expect(sink.y).toBe(158);
  });
});
