import { describe, expect, it } from "vitest";
import { edgeLabelPosition, positionEdgeLabel } from "./labels.ts";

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
    expect(Math.abs(label.x - 100)).toBeGreaterThan("each x".length * 2.5);
  });

  it("moves a label beside a vertical run off a crossing wire", () => {
    const pts: [number, number][] = [[10, 0], [10, 200]];
    const label = positionEdgeLabel(pts, "f x", false, [], [], [horizontalWireAt(100)]);
    expect(label.x).toBe(14);
    expect(Math.abs(label.y - 100)).toBeGreaterThan(5);
  });
});
