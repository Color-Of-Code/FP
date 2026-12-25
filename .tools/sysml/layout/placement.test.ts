import { beforeEach, expect, it, vi } from "vitest";
import type { GNode, ObjectFlowEdge } from "../types.ts";
import { buildContext } from "./context.ts";
import { runElk } from "./elk.ts";
import { keepBaselineUnlessAccepted, optimizePlacement, reducesRouteCrossings, withinWidthAllowance } from "./placement.ts";
import type { PlacementCandidate, RoutedEdge } from "./types.ts";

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
  return {
    id, label: id, kind: "object", isHof: false, x: 0, y: 0, w: 40, h: 30,
    inPins: [], outPins: [], ...overrides,
  };
}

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

function inputFixture(rankdir: "LR" | "TB" = "LR") {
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
  const inputSide = horizontal ? ("W" as const) : ("N" as const);
  const positioned = nodes.map(n => n === action ? {
    ...n,
    pinBoxes: {
      in: {
        bottom: { side: inputSide, x: 0, y: 0 },
        top: { side: inputSide, x: 0, y: 10 },
      },
      out: {},
    },
  } : n);
  const lower: ObjectFlowEdge = { kind: "objectFlow", isHof: false, from: narrow.id, to: action.id, dstPin: "bottom" };
  const upper: ObjectFlowEdge = { kind: "objectFlow", isHof: false, from: wide.id, to: action.id, dstPin: "top" };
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
    pinBoxes: {
      in: {},
      out: {
        lower: { side: "E", x: 0, y: 0 },
        upper: { side: "E", x: 0, y: 10 },
      },
    },
  });
  const lower = node("lower-target", {
    x: 220,
    y: 40,
    boundaryPort: "in",
    inPins: ["input"],
    pinBoxes: { in: { input: { side: "W", x: 0, y: 0 } }, out: {} },
  });
  const upper = node("upper-target", {
    x: 220,
    y: connectivity === "equal position" ? 40 : 0,
    inPins: ["input"],
    pinBoxes: { in: { input: { side: "W", x: 0, y: 0 } }, out: {} },
  });
  const lowerEdge: ObjectFlowEdge = {
    kind: "objectFlow", isHof: false, from: action.id, to: lower.id, srcPin: "lower", dstPin: "input",
  };
  const upperEdge: ObjectFlowEdge = {
    kind: "objectFlow", isHof: false, from: action.id, to: upper.id, srcPin: "upper", dstPin: "input",
  };
  const edges = connectivity === "unconnected"
    ? [lowerEdge]
    : connectivity === "multiply fed"
      ? [lowerEdge, { ...lowerEdge, to: upper.id }]
      : [lowerEdge, upperEdge];
  const nodes = [action, lower, upper];
  const first: PlacementCandidate = { width: 240, positioned: nodes, routedEdges: [] };
  return { nodes, edges, ctx: buildContext(nodes, edges, "LR", []), first };
}

function parallelBranchFixture(extraIncoming = false) {
  const source = node("source", {});
  const narrow = node("narrow", {
    kind: "action",
    x: 100,
    w: 40,
    inPins: ["value"],
    pinBoxes: { in: { value: { side: "W", x: 0, y: 0 } }, out: {} },
  });
  const wide = node("wide", {
    kind: "action",
    x: 130,
    y: 40,
    w: 80,
    inPins: ["value"],
    pinBoxes: { in: { value: { side: "W", x: 0, y: 0 } }, out: {} },
  });
  const edges = [
    { kind: "objectFlow" as const, isHof: false, from: source.id, to: narrow.id, dstPin: "value" },
    ...(extraIncoming ? [{ kind: "controlFlow" as const, from: source.id, to: narrow.id }] : []),
    { kind: "objectFlow" as const, isHof: false, from: source.id, to: wide.id, dstPin: "value" },
  ];
  const nodes = [source, narrow, wide];
  const first: PlacementCandidate = { width: 240, positioned: nodes, routedEdges: [] };
  return { nodes, edges, ctx: buildContext(nodes, edges, "LR", []), first };
}

it.each([
  { rankdir: "LR" as const, connectivity: "unconnected" as const },
  { rankdir: "LR" as const, connectivity: "multiply connected" as const },
  { rankdir: "TB" as const, connectivity: "unconnected" as const },
  { rankdir: "TB" as const, connectivity: "multiply connected" as const },
])("preserves input pin order for $connectivity pins in $rankdir layout", async ({ rankdir, connectivity }) => {
  const { nodes, lower, upper, first } = inputFixture(rankdir);
  const edges = connectivity === "unconnected" ? [lower] : [lower, upper, lower];
  const ctx = buildContext(nodes, edges, rankdir, []);
  layout.mockResolvedValue(first).mockResolvedValueOnce(first);
  if (rankdir === "LR") layout.mockResolvedValueOnce({ ...first, width: 240.5 });

  const result = await optimizePlacement(nodes, edges, ctx);

  expect(layout.mock.calls.map(([candidate]) =>
    candidate.find(n => n.id === "combine")?.inPins,
  )).not.toContainEqual(["top", "bottom"]);
  expect(layout).toHaveBeenCalledTimes(rankdir === "LR" ? 2 : 1);
  expect(result.positioned.find(n => n.id === "combine")?.inPins).toEqual(["bottom", "top"]);
});

it.each([
  { connectivity: "connected" as const, expectedOrder: ["upper", "lower"] },
  { connectivity: "unconnected" as const, expectedOrder: undefined },
  { connectivity: "multiply fed" as const, expectedOrder: undefined },
  { connectivity: "equal position" as const, expectedOrder: undefined },
])("orders output pins only when every pin has an eligible target ($connectivity)", async ({ connectivity, expectedOrder }) => {
  const { nodes, edges, ctx, first } = outputFixture(connectivity);
  layout.mockResolvedValue(first);

  await optimizePlacement(nodes, edges, ctx);

  const calls = layout.mock.calls.map(([candidate]) => candidate.find(n => n.id === "split")?.outPins);
  if (expectedOrder) {
    expect(calls).toContainEqual(expectedOrder);
    expect(layout).toHaveBeenCalledTimes(2);
  } else {
    expect(calls).not.toContainEqual(["upper", "lower"]);
    expect(layout).toHaveBeenCalledTimes(1);
  }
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

it("does not call ELK again when neither retry has a proposal", async () => {
  const nodes = [node("single", {})];
  const ctx = buildContext(nodes, [], "LR", []);
  const first: PlacementCandidate = { width: 100, positioned: nodes, routedEdges: [] };
  layout.mockResolvedValue(first);

  await optimizePlacement(nodes, [], ctx);

  expect(layout).toHaveBeenCalledTimes(1);
});

it("keeps a width-only parallel-branch proposal", async () => {
  const { nodes, edges, ctx, first } = parallelBranchFixture();
  layout.mockResolvedValue(first);

  await optimizePlacement(nodes, edges, ctx);

  expect(layout).toHaveBeenCalledTimes(2);
  expect(layout).toHaveBeenNthCalledWith(
    2,
    expect.any(Array),
    edges,
    ctx,
    new Map([["narrow", 80], ["wide", 80]]),
  );
});

it("rejects a parallel branch with an extra non-object incoming edge", async () => {
  const { nodes, edges, ctx, first } = parallelBranchFixture(true);
  layout.mockResolvedValue(first);

  await optimizePlacement(nodes, edges, ctx);

  expect(layout).toHaveBeenCalledTimes(1);
});
