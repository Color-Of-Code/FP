import { describe, expect, it } from "vitest";
import { boxOf, grow, overlap, segmentBox, segments } from "./geometry.ts";

describe("geometry primitives", () => {
  it("creates a node box from centre and size", () => {
    expect(boxOf({ x: 10, y: 20, w: 8, h: 6 })).toEqual({
      x0: 6, y0: 17, x1: 14, y1: 23,
    });
  });

  it("creates padded segment boxes and segment records", () => {
    expect(segmentBox([5, 8], [2, 3], 1)).toEqual({
      x0: 1, y0: 2, x1: 6, y1: 9,
    });
    expect(segments([[0, 0], [3, 0], [3, 4]])).toHaveLength(2);
  });

  it("grows and detects overlapping boxes", () => {
    const box = { x0: 0, y0: 0, x1: 10, y1: 10 };
    expect(grow(box, 2)).toEqual({ x0: -2, y0: -2, x1: 12, y1: 12 });
    expect(overlap(box, { x0: 9, y0: 9, x1: 20, y1: 20 })).toBe(true);
  });
});
