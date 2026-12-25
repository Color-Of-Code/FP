import { describe, it, expect } from "vitest";
import type {
  ControlFlowEdge, GNode, GEdge, NoteAttachmentEdge, ObjectFlowEdge,
} from "./types.ts";
import { ARROW_APPROACH } from "./types.ts";
import { requireAt } from "./lib/fp.ts";
import { buildContext } from "./layout/context.ts";
import { snapDecisionMergeEdges, straightenLaneEdges } from "./layout/edge-paths.ts";
import { nodeGeometry } from "./layout/node-geometry.ts";
import { pathClearsBoxes } from "./layout/routing.ts";
import {
  applyElkPositions, buildRootLayoutOptions, extractRoutedEdges, parallelComponents,
} from "./layout/elk.ts";
import { adjustLanePositions, computeCanvasAndLanes, verticalLaneLayout } from "./layout/lanes.ts";
import type { EdgePolyline, LaneSpec } from "./layout/types.ts";
import { action, controlFlow, objectFlow } from "./test-utils/graph-fixtures.ts";

// ── Helpers ─────────────────────────────────────────────────────────────────

function makeNode(overrides: Partial<GNode> & { id: string }): GNode {
  return action(overrides.id, overrides);
}

function makeEdge(overrides: Partial<ControlFlowEdge> & { from: string; to: string }): ControlFlowEdge {
  return controlFlow(overrides.from, overrides.to, overrides);
}

function makeObjectEdge(overrides: Partial<ObjectFlowEdge> & { from: string; to: string }): ObjectFlowEdge {
  return objectFlow(overrides.from, overrides.to, overrides);
}

function makeNoteAttachmentEdge(from: string, to: string): NoteAttachmentEdge {
  return { kind: "noteAttachment", from, to };
}

// ── buildContext ────────────────────────────────────────────────────────────

describe("buildRootLayoutOptions", () => {
  it("reserves edge clearance between layers", () => {
    const opts = buildRootLayoutOptions("RIGHT", false);
    expect(opts["elk.layered.spacing.edgeNodeBetweenLayers"]).toBe("24");
    expect(opts["elk.direction"]).toBe("RIGHT");
  });

  it("keeps the edge clearance and tightens layer spacing when lanes are used", () => {
    const opts = buildRootLayoutOptions("RIGHT", true);
    expect(opts["elk.layered.spacing.edgeNodeBetweenLayers"]).toBe("24");
    expect(opts["elk.layered.nodePlacement.strategy"]).toBe("INTERACTIVE");
    expect(opts["elk.layered.mergeEdges"]).toBe("false");
  });

  it("lists options alphabetically", () => {
    const keys = Object.keys(buildRootLayoutOptions("RIGHT", false));
    expect(keys).toEqual([...keys].sort());
  });
});

describe("parallelComponents", () => {
  const nodesOf = (ids: string) => ids.split(" ").map(id => makeNode({ id }));
  const chain = (ids: string) => ids.split(" ").slice(1)
    .map((to, i) => makeEdge({ from: requireAt(ids.split(" "), i), to }));

  it("joins chains of similar depth so they share layers", () => {
    expect(parallelComponents(nodesOf("a b c x y"), [...chain("a b c"), ...chain("x y")])).toBe(true);
  });

  it("keeps components separate when a node is isolated or depths differ", () => {
    expect(parallelComponents(nodesOf("a b c x y z"), [...chain("a b c"), ...chain("x y")])).toBe(false);
    expect(parallelComponents(nodesOf("a b c d x y"), [...chain("a b c d"), ...chain("x y")])).toBe(false);
  });
});

describe("buildContext", () => {
  it("builds nodeIndex from nodes", () => {
    const a = makeNode({ id: "a" });
    const b = makeNode({ id: "b" });
    const ctx = buildContext([a, b], [], "LR", []);
    expect(ctx.nodeIndex.get("a")).toBe(a);
    expect(ctx.nodeIndex.get("b")).toBe(b);
  });

  it("computes hasOutgoing and hasIncoming (ignoring note attachments)", () => {
    const edges: GEdge[] = [
      makeEdge({ from: "a", to: "b" }),
      makeNoteAttachmentEdge("c", "d"),
    ];
    const ctx = buildContext([], edges, "LR", []);
    expect(ctx.hasOutgoing.has("a")).toBe(true);
    expect(ctx.hasIncoming.has("b")).toBe(true);
    expect(ctx.hasOutgoing.has("c")).toBe(false); // note attachment excluded
    expect(ctx.hasIncoming.has("d")).toBe(false);
  });

  it("sets direction for LR layout", () => {
    const ctx = buildContext([], [], "LR", []);
    expect(ctx.direction).toBe("RIGHT");
  });

  it("sets direction for TB layout", () => {
    const ctx = buildContext([], [], "TB", []);
    expect(ctx.direction).toBe("DOWN");
  });

  it("builds lane lookups", () => {
    const lanes: LaneSpec[] = [
      { id: "top", members: ["a", "b"] },
      { id: "bot", members: ["c"] },
    ];
    const ctx = buildContext([], [], "LR", lanes);
    expect(ctx.useLanes).toBe(true);
    expect(ctx.laneRankOf.get("a")).toBe(0);
    expect(ctx.laneRankOf.get("c")).toBe(1);
    expect(ctx.laneRankOf.get("b")).toBe(0);
    expect(ctx.laneRankOf.get("c")).toBe(1);
  });
});

// ── extractRoutedEdges ──────────────────────────────────────────────────────

describe("extractRoutedEdges", () => {
  it("pairs reordered ELK routes with their input edges, even for shared endpoints", () => {
    const first = makeEdge({ from: "a", to: "b", label: "first" });
    const skipped = makeEdge({ from: "a", to: "missing" });
    const last = makeEdge({ from: "a", to: "b", label: "last" });
    const routed = extractRoutedEdges({
      edges: [
        {
          id: "e2",
          sources: ["a"],
          targets: ["b"],
          sections: [{
            id: "e2s0",
            startPoint: { x: 0, y: 0 },
            endPoint: { x: 100, y: 50 },
            bendPoints: [{ x: 0, y: 50 }],
          }],
        },
        {
          id: "e0",
          sources: ["a"],
          targets: ["b"],
          sections: [{
            id: "e0s0",
            startPoint: { x: 0, y: 0 },
            endPoint: { x: 100, y: 50 },
            bendPoints: [{ x: 100, y: 0 }],
          }],
        },
      ],
      id: "root",
    }, [first, skipped, last]);

    expect(routed).toEqual([
      { edge: first, path: [[0, 0], [100, 0], [100, 50]] },
      { edge: skipped, path: [] },
      { edge: last, path: [[0, 0], [0, 50], [100, 50]] },
    ]);
  });

  it("keeps an edge without any sections but gives it an empty path", () => {
    const edge = makeEdge({ from: "a", to: "b" });
    expect(extractRoutedEdges({
      id: "root",
      edges: [{ id: "e0", sources: ["a"], targets: ["b"] }],
    }, [edge])).toEqual([{ edge, path: [] }]);
  });

  it("rejects non-finite coordinates in an ELK route", () => {
    const edge = makeEdge({ from: "a", to: "b" });
    expect(() => extractRoutedEdges({
      id: "root",
      edges: [{
        id: "e0",
        sources: ["a"],
        targets: ["b"],
        sections: [{
          id: "e0s0",
          startPoint: { x: Number.NaN, y: 0 },
          endPoint: { x: 10, y: 10 },
        }],
      }],
    }, [edge])).toThrow('ELK result has invalid route point for edge "e0"');
  });
});

describe("applyElkPositions", () => {
  it("rejects nodes without ELK coordinates", () => {
    const node = makeNode({ id: "a" });
    const ctx = buildContext([node], [], "LR", []);
    expect(() => applyElkPositions({ id: "root", children: [{ id: "a" }] }, [node], ctx))
      .toThrow('ELK result has invalid position for node "a"');
  });

  it("rejects missing ports for declared action pins", () => {
    const node = makeNode({ id: "a", inPins: ["input"] });
    const ctx = buildContext([node], [], "LR", []);
    expect(() => applyElkPositions({ id: "root", children: [{ id: "a", x: 0, y: 0 }] }, [node], ctx))
      .toThrow('ELK result is missing pin port "in:input" on node "a"');
  });

  it("rejects non-finite coordinates for action pin ports", () => {
    const node = makeNode({ id: "a", inPins: ["input"] });
    const ctx = buildContext([node], [], "LR", []);
    expect(() => applyElkPositions({
      id: "root",
      children: [{
        id: "a",
        x: 0,
        y: 0,
        ports: [{ id: "a__in__input", x: Number.NaN, y: 0 }],
      }],
    }, [node], ctx)).toThrow('ELK result has invalid position for pin port "in:input" on node "a"');
  });
});

// ── snapDecisionMergeEdges ──────────────────────────────────────────────────

describe("snapDecisionMergeEdges", () => {
  it("rewrites decision→merge edge to L-shape in LR mode", () => {
    const decision = makeNode({ id: "d", kind: "decision", x: 100, y: 50 });
    const merge = makeNode({ id: "m", kind: "merge", x: 200, y: 100 });
    const edge = makeEdge({ from: "d", to: "m" });
    const ctx = buildContext([decision, merge], [edge], "LR", []);
    const path: EdgePolyline = [[100, 50], [120, 60], [180, 90], [200, 100]];

    // Should be rewritten to: drop to ty, then run to tx
    expect(snapDecisionMergeEdges([{ edge, path }], ctx)).toEqual([
      { edge, path: [[100, 50], [100, 100], [200, 100]] },
    ]);
  });

  it("rewrites to straight line when x matches in LR mode", () => {
    const decision = makeNode({ id: "d", kind: "decision", x: 100, y: 50 });
    const merge = makeNode({ id: "m", kind: "merge", x: 100, y: 100 });
    const edge = makeEdge({ from: "d", to: "m" });
    const ctx = buildContext([decision, merge], [edge], "LR", []);
    const path: EdgePolyline = [[100, 50], [100, 100]];
    expect(snapDecisionMergeEdges([{ edge, path }], ctx)).toEqual([{ edge, path }]);
  });

  it("does not touch non-decision→merge edges", () => {
    const a = makeNode({ id: "a" });
    const b = makeNode({ id: "b" });
    const edge = makeEdge({ from: "a", to: "b" });
    const ctx = buildContext([a, b], [edge], "LR", []);

    const original = { edge, path: [[0, 0], [50, 25], [100, 50]] as const };
    expect(snapDecisionMergeEdges([original], ctx)[0]).toBe(original);
  });
});

// ── computeCanvasAndLanes ───────────────────────────────────────────────────

describe("computeCanvasAndLanes", () => {
  it("uses ELK dimensions when no lanes", () => {
    const ctx = buildContext([], [], "LR", []);
    const { totalW, totalH, laneGeoms } = computeCanvasAndLanes([], ctx, 300, 150);
    expect(totalW).toBe(300);
    expect(totalH).toBe(150);
    expect(laneGeoms).toEqual([]);
  });

  it("computes content-based dimensions for lane diagrams", () => {
    const nodes = [
      makeNode({ id: "a", x: 100, y: 50, w: 60, h: 30 }),
      makeNode({ id: "b", x: 200, y: 100, w: 60, h: 30 }),
    ];
    const lanes: LaneSpec[] = [
      { id: "top", members: ["a"] },
      { id: "bot", members: ["b"] },
    ];
    const ctx = buildContext(nodes, [], "LR", lanes);
    const { totalW, totalH } = computeCanvasAndLanes(nodes, ctx, 500, 500);
    // totalW = max(200, 200+30, 100+30) + 30 = 230 + 30 = 260
    expect(totalW).toBe(260);
    // totalH = max(100, 100+15, 50+15) + 12 = 115 + 12 = 127
    expect(totalH).toBe(127);
  });

  it("produces lane geoms that stack flush", () => {
    const nodes = [
      makeNode({ id: "a", x: 100, y: 30, w: 60, h: 30 }),
      makeNode({ id: "b", x: 100, y: 80, w: 60, h: 30 }),
    ];
    const lanes: LaneSpec[] = [
      { id: "top", label: "Plain", members: ["a"] },
      { id: "bot", label: "Monad", members: ["b"] },
    ];
    const ctx = buildContext(nodes, [], "LR", lanes);
    const { laneGeoms } = computeCanvasAndLanes(nodes, ctx, 500, 200);
    expect(laneGeoms).toHaveLength(2);
    // Lane bands should stack: top lane's bottom ≈ bottom lane's top
    const topBottom = requireAt(laneGeoms, 0).y + requireAt(laneGeoms, 0).h;
    const botTop = requireAt(laneGeoms, 1).y;
    expect(Math.abs(topBottom - botTop)).toBeLessThan(1);
    expect(requireAt(laneGeoms, 0).label).toBe("Plain");
    expect(requireAt(laneGeoms, 1).label).toBe("Monad");
  });

  it("uses enclosing member bounds while keeping empty lanes and declaration order", () => {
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
    const result = computeCanvasAndLanes(nodes, ctx, 500, 500);

    expect([result.totalW, result.totalH]).toEqual([340, 162]);
    expect(result.laneGeoms.map(({ id, y, h }) => [id, y, h])).toEqual([
      ["late", 115, 47], ["empty", 0, 20], ["early", 20, 95],
    ]);
  });

  it("keeps the minimum canvas size and empty-lane bounds without nodes", () => {
    const lanes: LaneSpec[] = [{ id: "empty", members: [] }];
    const ctx = buildContext([], [], "LR", lanes);
    const result = computeCanvasAndLanes([], ctx, 500, 500);

    expect([result.totalW, result.totalH]).toEqual([230, 112]);
    expect(result.laneGeoms.map(({ y, h }) => [y, h])).toEqual([[0, 12]]);
  });

  it("uses node bodies rather than protruding pins for canvas bounds", () => {
    const node = makeNode({ id: "a", x: 195, y: 95, w: 10, h: 10, outPins: ["out"] });
    const lanes: LaneSpec[] = [{ id: "lane", members: ["a"] }];
    const result = computeCanvasAndLanes([node], buildContext([node], [], "LR", lanes), 500, 500);

    expect([result.totalW, result.totalH]).toEqual([230, 112]);
  });
});

describe("verticalLaneLayout", () => {
  it("preserves empty lanes and aligns explicitly numbered rows", () => {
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
    const result = verticalLaneLayout(nodes, buildContext(nodes, [], "TB", lanes));
    const [empty, first, second] = result.laneGeoms;
    const [a, b, c] = result.nodes;

    expect(empty!.w).toBeGreaterThan(0);
    expect(first!.x).toBe(empty!.x + empty!.w);
    expect(second!.x).toBe(first!.x + first!.w);
    expect(a!.x).toBe(first!.x + first!.w / 2);
    expect(c!.x).toBe(second!.x + second!.w / 2);
    expect(a!.y).toBeLessThan(b!.y);
    expect(b!.y).toBe(c!.y);
    expect(result.totalW).toBe(second!.x + second!.w);
  });

  it("orders sparse slots and sizes each shared row to its tallest member", () => {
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
    const result = verticalLaneLayout(nodes, buildContext(nodes, [], "TB", lanes));
    const [a, b, c, d] = result.nodes;
    const gap = 2 * ARROW_APPROACH;

    expect(a!.y).toBe(c!.y);
    expect(d!.y - b!.y).toBe(10 / 2 + gap + 30 / 2);
    expect(a!.y - d!.y).toBe(30 / 2 + gap + 60 / 2);
  });

  it("preserves empty layouts and rejects duplicate slots within a lane", () => {
    const empty: LaneSpec[] = [{ id: "empty", members: [] }];
    const result = verticalLaneLayout([], buildContext([], [], "TB", empty));
    expect(result.nodes).toEqual([]);
    expect(result.laneGeoms).toHaveLength(1);
    expect(Number.isFinite(result.totalH)).toBe(true);

    const nodes = [makeNode({ id: "a" }), makeNode({ id: "b" })];
    const duplicate: LaneSpec[] = [{ id: "same", members: ["a", "b"], memberSlots: [3, 3] }];
    expect(() => verticalLaneLayout(nodes, buildContext(nodes, [], "TB", duplicate)))
      .toThrow("Vertical lane 'same' needs distinct member slots");
  });
});

// ── straightenLaneEdges ─────────────────────────────────────────────────────

describe("straightenLaneEdges", () => {
  const lanesOf = (...members: string[][]): LaneSpec[] =>
    members.map((m, i) => ({ id: `L${i}`, members: m }));
  const straighten = (edge: GEdge, path: EdgePolyline, ctx: ReturnType<typeof buildContext>) =>
    requireAt(straightenLaneEdges([{ edge, path }], ctx), 0).path;

  it("redraws a same-lane edge between the facing sides as a straight line when they are level", () => {
    const a = makeNode({ id: "a", kind: "action", x: 50, y: 50, w: 40, h: 20 });
    const b = makeNode({ id: "b", kind: "action", x: 150, y: 50, w: 40, h: 20 });
    const edge = makeObjectEdge({ from: "a", to: "b" });
    const ctx = buildContext([a, b], [edge], "LR", lanesOf(["a", "b"]));

    expect(straighten(edge, [[70, 50], [70, 30], [130, 30], [130, 50]], ctx)).toEqual([[70, 50], [130, 50]]);
  });

  // The ELK route is stale once lane passes have moved the nodes, so a
  // same-lane edge between nodes at different heights is rebuilt too.
  it("redraws a same-lane edge at different heights as a Z between the facing sides", () => {
    const a = makeNode({ id: "a", kind: "action", x: 50, y: 50, w: 40, h: 20 });
    const b = makeNode({ id: "b", kind: "action", x: 150, y: 80, w: 40, h: 20 });
    const edge = makeObjectEdge({ from: "a", to: "b" });
    const ctx = buildContext([a, b], [edge], "LR", lanesOf(["a", "b"]));

    expect(straighten(edge, [[70, 50], [130, 80]], ctx)).toEqual([[70, 50], [100, 50], [100, 80], [130, 80]]);
  });

  it("drops a cross-lane object→action wire vertically onto the middle of the action's top", () => {
    const obj = makeNode({ id: "obj", kind: "object", x: 100, y: 30, w: 40, h: 20 });
    const act = makeNode({ id: "act", kind: "action", x: 100, y: 80, w: 60, h: 30 });
    const edge = makeObjectEdge({ from: "obj", to: "act" });
    const ctx = buildContext([obj, act], [edge], "LR", lanesOf(["obj"], ["act"]));

    expect(straighten(edge, [[100, 40], [80, 50], [80, 60], [100, 65]], ctx)).toEqual([[100, 40], [100, 65]]);
  });

  it("ends a cross-lane wire on the pin's outer edge, not on the node centre", () => {
    const obj = makeNode({ id: "obj", kind: "object", x: 100, y: 30, w: 40, h: 20 });
    const act = makeNode({
      id: "act", kind: "action", x: 100, y: 80, w: 60, h: 30, inPins: ["a", "b"],
      pinPlacements: { in: { a: { side: "UP", offset: -12 }, b: { side: "UP", offset: 12 } }, out: {} },
    });
    const edge = makeObjectEdge({ from: "obj", to: "act", dstPin: "b" });
    const ctx = buildContext([obj, act], [edge], "LR", lanesOf(["obj"], ["act"]));

    expect(straighten(edge, [[0, 0], [1, 1]], ctx).at(-1)).toEqual([100 - 30 + 38 + 4, 80 - 15 - 4]);
  });

  it("routes a wire around a node that stands between its ends", () => {
    const obj = makeNode({ id: "obj", kind: "object", x: 100, y: 30, w: 40, h: 20 });
    const blocker = makeNode({ id: "blk", kind: "object", x: 100, y: 80, w: 60, h: 20 });
    const act = makeNode({ id: "act", kind: "action", x: 100, y: 140, w: 60, h: 30 });
    const edge = makeObjectEdge({ from: "obj", to: "act" });
    const ctx = buildContext([obj, blocker, act], [edge], "LR", lanesOf(["obj", "blk"], ["act"]));

    const path = straighten(edge, [[0, 0], [1, 1]], ctx);
    const insideBlocker = path.slice(1).some((q, i) => {
      const p = requireAt(path, i);
      return Math.max(p[0], q[0]) > 70 && Math.min(p[0], q[0]) < 130 && Math.max(p[1], q[1]) > 70 && Math.min(p[1], q[1]) < 90;
    });
    expect(insideBlocker).toBe(false);
  });

  it("excludes endpoints per wire and recomputes obstacles for moved nodes", () => {
    const a = makeNode({ id: "a", kind: "object", x: 50, y: 50, w: 40, h: 20 });
    const b = makeNode({ id: "b", kind: "object", x: 150, y: 50, w: 40, h: 20 });
    const c = makeNode({ id: "c", kind: "object", x: 250, y: 50, w: 40, h: 20 });
    const edges = [
      makeObjectEdge({ from: "a", to: "c" }),
      makeObjectEdge({ from: "a", to: "b" }),
      makeObjectEdge({ from: "b", to: "c" }),
    ];
    const wires = edges.map(edge => ({ edge, path: [[0, 0], [1, 1]] as EdgePolyline }));
    const lanes = lanesOf(["a", "b", "c"]);
    const paths = straightenLaneEdges(wires, buildContext([a, b, c], edges, "LR", lanes)).map(w => w.path);

    expect(pathClearsBoxes(requireAt(paths, 0), nodeGeometry(b).visible, 8)).toBe(true);
    expect(paths[1]).toEqual([[70, 50], [130, 50]]);
    expect(paths[2]).toEqual([[170, 50], [230, 50]]);

    const moved = { ...b, y: 150 };
    const next = straightenLaneEdges(wires, buildContext([a, moved, c], edges, "LR", lanes));
    expect(next[0]!.path).toEqual([[70, 50], [230, 50]]);
  });

  it("keeps lane wires clear of a neighbouring pin without blocking the rest of its side", () => {
    const source = makeNode({ id: "source", kind: "object", x: 150, y: 20, w: 10, h: 10 });
    const target = makeNode({ id: "target", kind: "object", x: 150, y: 180, w: 10, h: 10 });
    const blocker = makeNode({
      id: "blocker", x: 100, y: 100, w: 80, h: 40, outPins: ["out"],
      pinPlacements: { in: {}, out: { out: { side: "RIGHT", offset: 0 } } },
    });
    const edge = makeObjectEdge({ from: "source", to: "target" });
    const ctx = buildContext([source, target, blocker], [edge], "LR", lanesOf(["source", "blocker"], ["target"]));
    const path = straighten(edge, [[150, 25], [150, 175]], ctx);

    expect(path).not.toEqual([[150, 25], [150, 175]]);
    expect(pathClearsBoxes(path, nodeGeometry(blocker).occupied, 8)).toBe(true);
  });

  it("keeps lane wires clear of a neighbouring pin caption", () => {
    const source = makeNode({ id: "source", kind: "object", x: 10, y: 65, w: 10, h: 10 });
    const target = makeNode({ id: "target", kind: "object", x: 190, y: 65, w: 10, h: 10 });
    const blocker = makeNode({
      id: "blocker", x: 100, y: 100, w: 80, h: 40, outPins: ["longCaption"],
      pinPlacements: { in: {}, out: { longCaption: { side: "UP", offset: 0 } } },
    });
    const edge = makeObjectEdge({ from: "source", to: "target" });
    const ctx = buildContext([source, target, blocker], [edge], "LR", lanesOf(["source", "blocker", "target"]));
    const path = straighten(edge, [[15, 65], [185, 65]], ctx);

    expect(path).not.toEqual([[15, 65], [185, 65]]);
    expect(pathClearsBoxes(path, nodeGeometry(blocker).captions, 8)).toBe(true);
  });
});

// ── adjustLanePositions ─────────────────────────────────────────────────────

describe("adjustLanePositions", () => {
  it("shifts top-lane members down by 8", () => {
    const a = makeNode({ id: "a", x: 50, y: 30, w: 40, h: 20 });
    const lanes: LaneSpec[] = [
      { id: "top", members: ["a"] },
      { id: "bot", members: [] },
    ];
    const ctx = buildContext([a], [], "LR", lanes);
    const result = adjustLanePositions([a], [], ctx);
    expect(result.find(n => n.id === "a")!.y).toBe(38); // 30 + 8
  });

  it("shifts lower-lane members down by 14", () => {
    const b = makeNode({ id: "b", x: 100, y: 80, w: 60, h: 30 });
    const lanes: LaneSpec[] = [
      { id: "top", members: [] },
      { id: "bot", members: ["b"] },
    ];
    const ctx = buildContext([b], [], "LR", lanes);
    const result = adjustLanePositions([b], [], ctx);
    expect(result.find(n => n.id === "b")!.y).toBe(94); // 80 + 14
  });

  it("compacts each lower-lane member relative to its adjusted predecessor", () => {
    const nodes = [
      makeNode({ id: "a", x: 50 }),
      makeNode({ id: "b", x: 300 }),
      makeNode({ id: "c", x: 550 }),
    ];
    const edges = [makeEdge({ from: "a", to: "b" }), makeEdge({ from: "b", to: "c" })];
    const ctx = buildContext(nodes, edges, "LR", [
      { id: "top", members: [] },
      { id: "bottom", members: ["a", "b", "c"] },
    ]);

    expect(adjustLanePositions(nodes, edges, ctx).map(n => n.x)).toEqual([50, 150, 250]);
  });

  it("does not move a lower-lane member right to meet the spacing limit", () => {
    const nodes = [makeNode({ id: "a", x: 50 }), makeNode({ id: "b", x: 125 })];
    const edges = [makeEdge({ from: "a", to: "b" })];
    const ctx = buildContext(nodes, edges, "LR", [
      { id: "top", members: [] },
      { id: "bottom", members: ["a", "b"] },
    ]);

    expect(adjustLanePositions(nodes, edges, ctx).map(n => n.x)).toEqual([50, 125]);
  });

  it("aligns cross-lane object to single target action x", () => {
    const obj = makeNode({ id: "obj", kind: "object", x: 50, y: 30, w: 40, h: 20 });
    const act = makeNode({ id: "act", kind: "action", x: 150, y: 80, w: 60, h: 30 });
    const edges: GEdge[] = [makeObjectEdge({ from: "obj", to: "act" })];
    const lanes: LaneSpec[] = [
      { id: "top", members: ["obj"] },
      { id: "bot", members: ["act"] },
    ];
    const ctx = buildContext([obj, act], edges, "LR", lanes);
    const result = adjustLanePositions([obj, act], edges, ctx);
    expect(result.find(n => n.id === "obj")!.x).toBe(150); // aligned to action's x
  });

  it("re-aligns a rank-zero HOF to the target after lower-lane compaction", () => {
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

    const result = adjustLanePositions(nodes, edges, ctx);

    expect(result.find(n => n.id === "target")!.x).toBe(150);
    expect(result.find(n => n.id === "hof")!.x).toBe(150);
  });

  it.each([
    { label: "same-lane", lanes: [{ id: "only", members: ["hof", "target"] }] },
    { label: "unranked", lanes: [] },
  ])("does not align $label HOF endpoints", ({ lanes }) => {
    const hof = makeNode({ id: "hof", kind: "object", isHof: true, x: 20 });
    const target = makeNode({ id: "target", kind: "object", x: 300 });
    const nodes = [hof, target];
    const edges = [makeObjectEdge({ from: "hof", to: "target", isHof: true })];
    const ctx = buildContext(nodes, edges, "LR", lanes);

    expect(adjustLanePositions(nodes, edges, ctx).find(n => n.id === "hof")!.x).toBe(20);
  });

  it.each([
    {
      label: "source is in a lower lane",
      lanes: [{ id: "top", members: ["sink"] }, { id: "bottom", members: ["action"] }],
      expectedX: 632,
    },
    {
      label: "source is not in a lower lane",
      lanes: [{ id: "top", members: ["action"] }, { id: "bottom", members: ["sink"] }],
      expectedX: 800,
    },
  ])("pulls terminal sinks only when the $label", ({ lanes, expectedX }) => {
    const action = makeNode({ id: "action", kind: "action", x: 500 });
    const sink = makeNode({ id: "sink", kind: "object", x: 800 });
    const nodes = [action, sink];
    const edges = [makeObjectEdge({ from: "action", to: "sink" })];
    const ctx = buildContext(nodes, edges, "LR", lanes);

    expect(adjustLanePositions(nodes, edges, ctx).find(n => n.id === "sink")!.x).toBe(expectedX);
  });

  it("does not align a terminal sink with a HOF when they would overlap", () => {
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

    const result = adjustLanePositions(nodes, edges, ctx);

    expect(result.find(n => n.id === "hof")!.y).toBe(48);
    expect(result.find(n => n.id === "sink")!.y).toBe(158);
  });
});
