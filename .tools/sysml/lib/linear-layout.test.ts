import { describe, expect, it } from "vitest";
import { axisPoint, axisSize, hstack, linearLayout, vstack } from "./linear-layout.ts";

it("projects sizes and points consistently when axes are exchanged", () => {
  expect(axisSize({ w: 30, h: 10 }, "horizontal")).toBe(
    axisSize({ w: 10, h: 30 }, "vertical"),
  );
  expect(axisPoint(30, 10, "horizontal")).toEqual([30, 10]);
  expect(axisPoint(30, 10, "vertical")).toEqual([10, 30]);
});

it("stacks unequal boxes horizontally with a fixed gap", () => {
  expect(hstack([{ w: 10, h: 4 }, { w: 20, h: 8 }], 5)).toEqual({
    box: { x: 17.5, y: 0, w: 35, h: 8 },
    children: [{ x: 5, y: 0, w: 10, h: 4 }, { x: 25, y: 0, w: 20, h: 8 }],
  });
  expect(hstack([], 5)).toEqual({ box: { x: 0, y: 0, w: 0, h: 0 }, children: [] });
});

it("stacks unequal boxes vertically with the same spacing rule", () => {
  expect(vstack([{ w: 4, h: 10 }, { w: 8, h: 20 }], 5)).toEqual({
    box: { x: 0, y: 17.5, w: 8, h: 35 },
    children: [{ x: 0, y: 5, w: 4, h: 10 }, { x: 0, y: 25, w: 8, h: 20 }],
  });
  expect(vstack([], 5)).toEqual({ box: { x: 0, y: 0, w: 0, h: 0 }, children: [] });
});

describe("linearLayout", () => {
  it("handles empty and singleton layouts", () => {
    expect(linearLayout([], 5)).toEqual({ starts: [], centers: [], extent: 0 });
    expect(linearLayout([10], 5)).toEqual({
      starts: [0],
      centers: [5],
      extent: 10,
    });
  });

  it("lays out unequal sizes with a gap", () => {
    expect(linearLayout([10, 20, 30], 5)).toEqual({
      starts: [0, 15, 40],
      centers: [5, 25, 55],
      extent: 70,
    });
  });

  it("supports origin and zero gap", () => {
    expect(linearLayout([4, 6], 0, 10)).toEqual({
      starts: [10, 14],
      centers: [12, 17],
      extent: 10,
    });
  });
});
