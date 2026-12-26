import { beforeEach, expect, it, vi } from "vitest";
import type { GEdge, GNode, LayoutDirection, Side } from "../types.ts";
import { buildContext } from "./context.ts";
import { runElk } from "./elk.ts";
import {
  acceptsHigherOrderPlacement,
  higherOrderProposal,
  inputOrders,
  keepBaselineUnlessAccepted,
  columnWidths,
  optimizePlacement,
  outputOrders,
  parallelActionLayout,
  reducesRouteCrossings,
  withinWidthAllowance,
} from "./placement.ts";
import type { PlacementCandidate, RoutedEdge } from "./types.ts";
import { action, controlFlow, nodeFixture, objectFlow } from "../test-utils/graph-fixtures.ts";

vi.mock("./elk.ts", () => ({ runElk: vi.fn() }));
const layout = vi.mocked(runElk);
beforeEach(() => layout.mockReset());

it("accepts placement decisions without running ELK", () => {
  const baseline = {
    nodes: [] as GNode[],
    widths: new Map<string, number>(),
    result: { width: 100, positioned: [] as GNode[], routedEdges: [] as RoutedEdge[] },
  };
  const candidate = {
    ...baseline,
    result: { ...baseline.result, width: 100.25 },
  };
  expect(withinWidthAllowance(baseline, candidate)).toBe(true);
  expect(reducesRouteCrossings(baseline, candidate)).toBe(false);
  expect(keepBaselineUnlessAccepted(baseline, candidate, withinWidthAllowance)).toBe(candidate);
});

function node(id: string, overrides: Partial<GNode>): GNode {
  return overrides.kind === "action"
    ? action(id, overrides)
    : nodeFixture(id, overrides);
}

const pin = (side: Side, offset = 0) => ({ side, offset });
const flowContext = (edges: readonly GEdge[]) => buildContext([], edges, "LR", []);

function higherOrderFixture() {
  const nodes = [
    node("function", { isHof: true }),
    node("argument", { y: 40 }),
    node("apply", { kind: "action", x: 120, inPins: ["argument", "function"], outPins: ["result"] }),
    node("output", { x: 240 }),
  ];
  const edges = [
    objectFlow("function", "apply", { dstPin: "function" }),
    objectFlow("argument", "apply", { dstPin: "argument" }),
    objectFlow("apply", "output", { srcPin: "result" }),
  ];
  const routedEdges: RoutedEdge[] = edges.map((edge, i) => ({
    edge,
    path: i === 0 ? [[0, 0], [1, 0], [1, 1]] : [[0, 0], [1, 0]],
  }));
  const result: PlacementCandidate = { positioned: nodes, routedEdges };
  return { nodes, edges, result, ctx: buildContext(nodes, edges, "LR", []) };
}

it("proposes and checks higher-order alignment without running ELK", () => {
  const { nodes, edges, result, ctx } = higherOrderFixture();
  const baseline = { nodes, widths: new Map<string, number>(), result };
  const proposal = higherOrderProposal(baseline, edges, ctx)!;
  expect(proposal.nodes.find(n => n.id === "apply")).toMatchObject({
    inPins: ["function", "argument"],
    pinGap: 32,
  });
  const straight = { ...baseline, result: {
    ...result,
    routedEdges: result.routedEdges.map(wire => ({ ...wire, path: [[0, 0], [1, 0]] as const })),
  } };
  expect(acceptsHigherOrderPlacement(proposal, straight)).toBe(true);
  expect(acceptsHigherOrderPlacement(proposal, baseline)).toBe(false);
  const offset = { ...straight, result: {
    ...straight.result,
    positioned: nodes.map(n => n.id === "output" ? { ...n, y: 0.5 } : n),
  } };
  expect(acceptsHigherOrderPlacement(proposal, offset)).toBe(false);
  expect(higherOrderProposal(straight, edges, ctx)).toBeUndefined();
});

it("executes the higher-order proposal once and accepts its straight result", async () => {
  const { nodes, edges, result, ctx } = higherOrderFixture();
  const straight = {
    ...result,
    routedEdges: result.routedEdges.map(wire => ({ ...wire, path: [[0, 0], [1, 0]] as const })),
  };
  layout.mockResolvedValueOnce(result).mockResolvedValueOnce(straight);

  expect((await optimizePlacement(nodes, edges, ctx)).routedEdges).toBe(straight.routedEdges);
  expect(layout).toHaveBeenCalledTimes(2);
});

it.each([
  { alignedWidth: 100.5, expected: 100.5 },
  { alignedWidth: 100.51, expected: 100 },
])("selects width $expected when column alignment gives $alignedWidth", async ({ alignedWidth, expected }) => {
  const nodes = [node("narrow", {}), node("wide", { w: 80, y: 40 })];
  const ctx = buildContext(nodes, [], "LR", []);
  layout
    .mockResolvedValueOnce({ width: 100, positioned: nodes, routedEdges: [] })
    .mockResolvedValueOnce({ width: alignedWidth, positioned: nodes, routedEdges: [] });

  expect((await optimizePlacement(nodes, [], ctx)).width).toBe(expected);
  expect(layout).toHaveBeenCalledTimes(2);
});

function inputFixture(rankdir: LayoutDirection = "LR") {
  const horizontal = rankdir === "LR";
  const narrow = node("lower", horizontal ? { y: 40 } : { x: 40 });
  const wide = node("upper", { w: 80 });
  const action = node("combine", {
    kind: "action",
    x: horizontal ? 120 : 0,
    y: horizontal ? 0 : 120,
    inPins: ["bottom", "top"],
  });
  const output = node("output", horizontal ? { x: 200, boundaryPort: "out" } : { y: 200 });
  const nodes = [narrow, wide, action, output];
  const inputSide = horizontal ? ("LEFT" as const) : ("UP" as const);
  const positioned = nodes.map(n => n === action ? {
    ...n,
    pinPlacements: {
      in: {
        bottom: pin(inputSide),
        top: pin(inputSide, 10),
      },
      out: {},
    },
  } : n);
  const lower = objectFlow(narrow.id, action.id, { dstPin: "bottom" });
  const upper = objectFlow(wide.id, action.id, { dstPin: "top" });
  const edges = [lower, upper];
  const crossing: RoutedEdge[] = [
    { edge: lower, path: [[0, 40], [60, 40], [60, 10], [120, 10]] },
    { edge: upper, path: [[0, 0], [40, 0], [40, 25], [120, 25]] },
  ];
  const clear: RoutedEdge[] = [
    { edge: lower, path: [[0, 40], [120, 40]] },
    { edge: upper, path: [[0, 0], [120, 0]] },
  ];
  const first: PlacementCandidate = { width: 240, positioned, routedEdges: crossing };
  return { nodes, edges, ctx: buildContext(nodes, edges, rankdir, []), first, clear, lower, upper };
}

function outputFixture(connectivity: "connected" | "unconnected" | "multiply fed" | "equal position") {
  const action = node("split", {
    kind: "action",
    x: 120,
    outPins: ["lower", "upper"],
    pinPlacements: {
      in: {},
      out: {
        lower: pin("RIGHT"),
        upper: pin("RIGHT", 10),
      },
    },
  });
  const lower = node("lower-target", {
    x: 220,
    y: 40,
    boundaryPort: "in",
    inPins: ["input"],
    pinPlacements: { in: { input: pin("LEFT") }, out: {} },
  });
  const upper = node("upper-target", {
    x: 220,
    y: connectivity === "equal position" ? 40 : 0,
    inPins: ["input"],
    pinPlacements: { in: { input: pin("LEFT") }, out: {} },
  });
  const lowerEdge = objectFlow(action.id, lower.id, { srcPin: "lower", dstPin: "input" });
  const upperEdge = objectFlow(action.id, upper.id, { srcPin: "upper", dstPin: "input" });
  const edges = connectivity === "unconnected"
    ? [lowerEdge]
    : connectivity === "multiply fed"
      ? [lowerEdge, { ...lowerEdge, to: upper.id }]
      : [lowerEdge, upperEdge];
  const nodes = [action, lower, upper];
  return { nodes, edges };
}

function parallelBranchFixture(extraIncoming = false) {
  const source = node("source", {});
  const narrow = node("narrow", {
    kind: "action",
    x: 100,
    w: 40,
    inPins: ["value"],
    pinPlacements: { in: { value: pin("LEFT") }, out: {} },
  });
  const wide = node("wide", {
    kind: "action",
    x: 130,
    y: 40,
    w: 80,
    inPins: ["value"],
    pinPlacements: { in: { value: pin("LEFT") }, out: {} },
  });
  const edges = [
    objectFlow(source.id, narrow.id, { dstPin: "value" }),
    ...(extraIncoming ? [controlFlow(source.id, narrow.id)] : []),
    objectFlow(source.id, wide.id, { dstPin: "value" }),
  ];
  const nodes = [source, narrow, wide];
  return { nodes, edges };
}

it.each([
  ["LR", "unconnected"],
  ["LR", "multiply connected"],
  ["TB", "unconnected"],
  ["TB", "multiply connected"],
] as const)("orders input pins directly in %s layout (%s)", (rankdir, connectivity) => {
  const { lower, upper, first } = inputFixture(rankdir);
  const edges = connectivity === "unconnected" ? [lower] : [lower, upper, lower];
  expect(inputOrders(first.positioned, flowContext(edges), rankdir).get("combine"))
    .toBeUndefined();
});

it.each(["LR", "TB"] as const)("reorders connected input pins in %s layout", rankdir => {
  const { edges, first } = inputFixture(rankdir);
  expect(inputOrders(first.positioned, flowContext(edges), rankdir).get("combine"))
    .toEqual(["top", "bottom"]);
});

it.each(["LR", "TB"] as const)("orders %s input pins by source pin centers", rankdir => {
  const { first, lower, upper } = inputFixture(rankdir);
  const side = rankdir === "LR" ? "RIGHT" : "DOWN";
  const positioned = first.positioned.map(n => n.id === "lower" || n.id === "upper" ? {
    ...n, kind: "action" as const, outPins: ["out"],
    pinPlacements: { in: {}, out: { out: pin(side, n.id === "lower" ? -35 : 35) } },
  } : n);
  const edges = [{ ...lower, srcPin: "out" }, { ...upper, srcPin: "out" }];

  expect(inputOrders(positioned, flowContext(edges), rankdir).get("combine")).toBeUndefined();
});

it.each(["LR", "TB"] as const)("preserves input pin order for equal positions in %s layout", rankdir => {
  const { edges, first } = inputFixture(rankdir);
  const positioned = first.positioned.map(n => n.id === "lower"
    ? { ...n, [rankdir === "LR" ? "y" : "x"]: 0 }
    : n);
  expect(inputOrders(positioned, flowContext(edges), rankdir).get("combine")).toBeUndefined();
});

it.each(["LR", "TB"] as const)("rejects duplicate input feeds with unchanged edge count in %s layout", rankdir => {
  const { lower, upper, first } = inputFixture(rankdir);
  const edges = [lower, { ...upper, dstPin: lower.dstPin }];
  expect(inputOrders(first.positioned, flowContext(edges), rankdir).get("combine")).toBeUndefined();
});

it.each([
  ["connected", ["upper", "lower"]],
  ["unconnected", undefined],
  ["multiply fed", undefined],
  ["equal position", undefined],
] as const)("orders output pins directly (%s)", (connectivity, expected) => {
  const { nodes, edges } = outputFixture(connectivity);
  expect(outputOrders(nodes, flowContext(edges)).get("split")).toEqual(expected);
});

it("orders output pins by target pin centers", () => {
  const { nodes, edges } = outputFixture("connected");
  const positioned = nodes.map(n => n.id === "lower-target" ? {
    ...n, pinPlacements: { in: { input: pin("LEFT", -50) }, out: {} },
  } : n);
  expect(outputOrders(positioned, flowContext(edges)).get("split")).toBeUndefined();
});

it("keeps aligned columns when the input retry ties on crossings", async () => {
  const { nodes, edges, ctx, first } = inputFixture();
  const aligned = { ...first, width: 240.5 };
  layout.mockResolvedValueOnce(first).mockResolvedValueOnce(aligned)
    .mockResolvedValueOnce({ ...first, width: 225 });

  expect((await optimizePlacement(nodes, edges, ctx)).width).toBe(aligned.width);
  expect(layout).toHaveBeenCalledTimes(3);
});

it("retries with the unaligned nodes and widths when rejected columns would widen the layout", async () => {
  const { nodes, edges, ctx, first, clear } = inputFixture();
  const aligned = {
    ...first,
    width: 241,
    positioned: first.positioned.map(n => n.id === "lower" ? { ...n, w: 80, y: -40 } : n),
  };
  layout.mockResolvedValueOnce(first).mockResolvedValueOnce(aligned)
    .mockResolvedValueOnce({ ...first, routedEdges: clear });

  expect((await optimizePlacement(nodes, edges, ctx)).routedEdges).toBe(clear);
  expect(layout).toHaveBeenCalledTimes(3);
  expect(layout).toHaveBeenNthCalledWith(2,
    nodes.map(n => n.id === "lower" ? { ...n, w: 80 } : n),
    edges, ctx, new Map([["lower", 80]]),
  );
  expect(layout).toHaveBeenNthCalledWith(3,
    nodes.map(n => n.id === "combine" ? { ...n, inPins: ["top", "bottom"] } : n),
    edges, ctx, new Map(),
  );
});

it("does not call ELK again when no placement stage has a proposal", async () => {
  const nodes = [node("single", {})];
  const ctx = buildContext(nodes, [], "LR", []);
  const first: PlacementCandidate = { width: 100, positioned: nodes, routedEdges: [] };
  layout.mockResolvedValue(first);

  await optimizePlacement(nodes, [], ctx);

  expect(layout).toHaveBeenCalledTimes(1);
});

it.each(["LR", "TB"] as const)("runs ELK once for %s lane layouts", async rankdir => {
  const { nodes, edges, first } = inputFixture(rankdir);
  const ctx = buildContext(nodes, edges, rankdir, [{ id: "lane", members: nodes.map(n => n.id) }]);
  layout.mockResolvedValue(first);

  expect(await optimizePlacement(nodes, edges, ctx)).toEqual({ ...first, parallelActions: new Set() });
  expect(layout).toHaveBeenCalledExactlyOnceWith(nodes, edges, ctx);
});

it("builds a width-only parallel-branch proposal", () => {
  const { nodes, edges } = parallelBranchFixture();
  expect(parallelActionLayout(nodes, flowContext(edges)))
    .toEqual([{ id: "narrow", inPins: ["value"], width: 80, changed: true },
      { id: "wide", inPins: ["value"], width: 80, changed: false }]);
});

it("rejects a parallel branch with an extra non-object incoming edge", () => {
  const { nodes, edges } = parallelBranchFixture(true);
  expect(parallelActionLayout(nodes, flowContext(edges))).toEqual([]);
});

it("rejects a parallel branch whose source has an incoming note attachment", () => {
  const { nodes, edges } = parallelBranchFixture();
  const annotated = [...edges, { kind: "noteAttachment" as const, from: "note", to: "source" }];
  expect(parallelActionLayout(nodes, flowContext(annotated))).toEqual([]);
});

it("widens peer blocks in the same column", () => {
  const narrow = node("narrow", { kind: "action", x: 100, w: 40 });
  const wide = node("wide", { kind: "action", x: 100, w: 80 });
  expect([...columnWidths([narrow, wide])]).toEqual([["narrow", 80]]);
});
