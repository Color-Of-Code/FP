import { beforeEach, expect, it, vi } from "vitest";
import type { GNode, ObjectFlowEdge } from "../types.ts";
import { buildContext } from "./context.ts";
import { runElk } from "./elk.ts";
import { optimizePlacement } from "./placement.ts";
import type { PlacementCandidate, RoutedEdge } from "./types.ts";

vi.mock("./elk.ts", () => ({ runElk: vi.fn() }));
const layout = vi.mocked(runElk);
beforeEach(() => layout.mockReset());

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

function inputFixture() {
  const narrow = node("lower", { y: 40 });
  const wide = node("upper", { w: 80 });
  const action = node("combine", { kind: "action", x: 120, inPins: ["bottom", "top"] });
  const nodes = [narrow, wide, action, node("output", { x: 200, boundaryPort: "out" })];
  const positioned = nodes.map(n => n === action ? {
    ...n,
    pinBoxes: { in: { bottom: { side: "W" as const, x: 0, y: 0 }, top: { side: "W" as const, x: 0, y: 10 } }, out: {} },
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
  return { nodes, edges, ctx: buildContext(nodes, edges, "LR", []), first, clear };
}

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
