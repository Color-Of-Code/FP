import { describe, expect, it } from "vitest";
import { edgeLabelPosition, edgeLabelWidth, positionEdgeLabel } from "./labels.ts";
import { action, nodeFixture } from "../test-utils/graph-fixtures.ts";
import { nodeGeometry } from "./node-geometry.ts";

describe("edgeLabelPosition", () => {
  it("places the label beside the longest run when it is vertical", () => {
    expect(edgeLabelPosition([[0, 0], [10, 0], [10, 20]], false))
      .toEqual({ x: 14, y: 10, "text-anchor": "start" });
  });

  it("keeps a near-source label on its first run", () => {
    expect(edgeLabelPosition([[0, 0], [10, 0], [10, 20]], true))
      .toEqual({ x: 5, y: -6, "text-anchor": "middle" });
  });
});

describe("positionEdgeLabel", () => {
  const verticalWireAt = (x: number) => ({ x0: x - 1, x1: x + 1, y0: -50, y1: 50 });
  const horizontalWireAt = (y: number) => ({ x0: -50, x1: 50, y0: y - 1, y1: y + 1 });

  it("slides a label along its horizontal run away from a crossing wire", () => {
    const pts: [number, number][] = [[0, 10], [200, 10]];
    const label = positionEdgeLabel(pts, "each x", false, [], [], [verticalWireAt(100)]);
    expect(label.y).toBe(4);
    expect(label.x).toBe(82);
  });

  it("moves a label beside a vertical run off a crossing wire", () => {
    const pts: [number, number][] = [[10, 0], [10, 200]];
    const label = positionEdgeLabel(pts, "f x", false, [], [], [horizontalWireAt(100)]);
    expect(label.x).toBe(14);
    expect(Math.abs(label.y - 100)).toBeGreaterThan(5);
  });

  it("chooses the nearest free-gap midpoint for a horizontal node obstacle", () => {
    const obstacle = { x0: 70, x1: 120, y0: -10, y1: 10 };
    const label = positionEdgeLabel([[0, 0], [200, 0]], "A", false, [obstacle], []);
    expect(label.x).toBe(160);
  });

  it("keeps the first gap when horizontal midpoints or vertical widths tie", () => {
    const node = { x0: 90, x1: 110, y0: -10, y1: 10 };
    const blocker = { x0: 10, x1: 30, y0: 80, y1: 120 };
    expect(positionEdgeLabel([[0, 0], [200, 0]], "A", false, [node], []).x).toBe(45);
    expect(positionEdgeLabel([[10, 0], [10, 200]], "A", false, [], [blocker]).y).toBe(40);
  });

  it("treats zero-width horizontal obstacles as gap boundaries", () => {
    const point = { x0: 100, x1: 100, y0: -10, y1: 10 };
    expect(positionEdgeLabel([[0, 0], [200, 0]], "A", false, [point], []).x).toBe(50);
    expect(positionEdgeLabel([[0, 0], [200, 0]], "A", false, [], [], [point]).x).toBe(95.5);
  });

  it("leaves a horizontal label in place when no gap is wide enough", () => {
    const label = positionEdgeLabel([[0, 10], [20, 10]], "each x", false, [], [], [verticalWireAt(10)]);
    expect(label.x).toBe(10);
  });

  it("fits a label in a gap exactly its padded width, but not one pixel less", () => {
    const text = "x";
    const width = edgeLabelWidth(text);
    const positionInGap = (gap: number) => positionEdgeLabel(
      [[0, 6], [100, 6]],
      text,
      false,
      [],
      [],
      [{ x0: gap, x1: 100 - gap, y0: -10, y1: 10 }],
    ).x;

    expect(positionInGap(width)).not.toBe(50);
    expect(positionInGap(width - 1)).toBe(50);
  });

  it("avoids a protruding pin near a horizontal edge label", () => {
    const node = action("a", {
      x: 100, y: 120, w: 80, h: 40, inPins: ["in"], hideInPinLabels: true,
      pinPlacements: { in: { in: { side: "UP", offset: 0 } }, out: {} },
    });
    const label = positionEdgeLabel([[0, 94], [200, 94]], "edge", false, nodeGeometry(node).visible, []);
    expect(label.x).not.toBe(100);
  });

  it("does not reserve pin margins for a pinless block", () => {
    const node = nodeFixture("a", { x: 120, y: 94, w: 20, h: 20 });
    const label = positionEdgeLabel([[0, 100], [200, 100]], "A", false, nodeGeometry(node).visible, []);
    expect(label.x).toBe(100);
  });
});
