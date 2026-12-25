import { describe, expect, it } from "vitest";
import { axisPoint, axisSize, linearLayout } from "./linear-layout.ts";

it("projects sizes and points consistently when axes are exchanged", () => {
  expect(axisSize({ w: 30, h: 10 }, "horizontal")).toBe(
    axisSize({ w: 10, h: 30 }, "vertical"),
  );
  expect(axisPoint(30, 10, "horizontal")).toEqual([30, 10]);
  expect(axisPoint(30, 10, "vertical")).toEqual([10, 30]);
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
