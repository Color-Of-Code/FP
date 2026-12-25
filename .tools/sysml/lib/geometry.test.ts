import { describe, expect, it } from "vitest";
import {
  alignAt, anchor, boxOf, grow, oppositeSide, overlap, pad, segmentBox, SIDE_OUTWARD, SIDE_TANGENT,
  square, translate, union,
} from "./geometry.ts";

describe("geometry primitives", () => {
  it.each([
    ["UP", "DOWN"],
    ["DOWN", "UP"],
    ["LEFT", "RIGHT"],
    ["RIGHT", "LEFT"],
  ] as const)("returns the side opposite %s", (side, opposite) => {
    expect(oppositeSide(side)).toBe(opposite);
  });

  it.each(["UP", "DOWN", "LEFT", "RIGHT"] as const)(
    "aligns the %s anchor at the requested point",
    side => {
      const box = { x: 10, y: 20, w: 80, h: 40 };
      const target = [200, 100] as const;
      const aligned = alignAt(box, side, target, 12);

      expect(anchor(aligned, side, 12)).toEqual(target);
      expect(aligned).toMatchObject({ w: box.w, h: box.h });
    },
  );

  it.each([
    ["UP", [100, 180], [110, 180]],
    ["DOWN", [100, 220], [110, 220]],
    ["LEFT", [60, 200], [60, 210]],
    ["RIGHT", [140, 200], [140, 210]],
  ] as const)("anchors the %s side at its center and offset", (side, center, offset) => {
    const box = { x: 100, y: 200, w: 80, h: 40 };
    expect(anchor(box, side)).toEqual(center);
    expect(anchor(box, side, 10)).toEqual(offset);
  });

  it.each([
    ["UP", [0, -1]],
    ["DOWN", [0, 1]],
    ["LEFT", [-1, 0]],
    ["RIGHT", [1, 0]],
  ] as const)("defines the %s outward unit vector", (side, vector) => {
    expect(SIDE_OUTWARD[side]).toEqual(vector);
    expect(Math.hypot(...SIDE_OUTWARD[side])).toBe(1);
  });

  it.each([
    ["UP", [1, 0]],
    ["DOWN", [1, 0]],
    ["LEFT", [0, 1]],
    ["RIGHT", [0, 1]],
  ] as const)("defines the positive along-side offset for %s", (side, vector) => {
    expect(SIDE_TANGENT[side]).toEqual(vector);
  });

  it("creates a node box from centre and size", () => {
    expect(boxOf({ x: 10, y: 20, w: 8, h: 6 })).toEqual({
      x0: 6, y0: 17, x1: 14, y1: 23,
    });
  });

  it("preserves center and dimensions when converting centered boxes to bounds", () => {
    const centered = { x: -4.5, y: 7.25, w: 11.5, h: 8.25 };
    const bounds = boxOf(centered);

    expect((bounds.x0 + bounds.x1) / 2).toBe(centered.x);
    expect((bounds.y0 + bounds.y1) / 2).toBe(centered.y);
    expect(bounds.x1 - bounds.x0).toBe(centered.w);
    expect(bounds.y1 - bounds.y0).toBe(centered.h);
  });

  it("creates centered squares at positive, negative, and fractional coordinates", () => {
    expect(square([10, 20], 8)).toEqual({ x: 10, y: 20, w: 8, h: 8 });
    expect(square([-10, -20], 8)).toEqual({ x: -10, y: -20, w: 8, h: 8 });
    expect(square([1.5, -2.25], 3.5)).toEqual({ x: 1.5, y: -2.25, w: 3.5, h: 3.5 });
  });

  it("pads centered boxes symmetrically and asymmetrically", () => {
    const box = { x: 10, y: 20, w: 8, h: 6 };
    expect(pad(box, 2)).toEqual({ x: 10, y: 20, w: 12, h: 10 });
    expect(pad(box, { top: 1, right: 3, bottom: 5, left: 7 }))
      .toEqual({ x: 8, y: 22, w: 18, h: 12 });
    expect(box).toEqual({ x: 10, y: 20, w: 8, h: 6 });
  });

  it("translates centered boxes without changing their dimensions", () => {
    const box = { x: 1.5, y: -2, w: 8, h: 4 };

    expect(translate(box, [3.25, -1.5])).toEqual({
      x: 4.75, y: -3.5, w: 8, h: 4,
    });
    expect(translate(box, [0, 0])).toEqual(box);
  });

  it("creates padded segment boxes", () => {
    expect(segmentBox([5, 8], [2, 3], 1)).toEqual({
      x0: 1, y0: 2, x1: 6, y1: 9,
    });
  });

  it("grows and detects overlapping boxes", () => {
    const box = { x0: 0, y0: 0, x1: 10, y1: 10 };
    expect(grow(box, 2)).toEqual({ x0: -2, y0: -2, x1: 12, y1: 12 });
    expect(overlap(box, { x0: 9, y0: 9, x1: 20, y1: 20 })).toBe(true);
  });

  it("unions nested, overlapping, and separated bounds", () => {
    expect(union([
      { x0: 0, y0: 0, x1: 10, y1: 10 },
      { x0: 2, y0: 2, x1: 8, y1: 8 },
      { x0: 8, y0: -2, x1: 14, y1: 4 },
      { x0: 20, y0: 5, x1: 24, y1: 9 },
    ])).toEqual({ x0: 0, y0: -2, x1: 24, y1: 10 });
  });
});
