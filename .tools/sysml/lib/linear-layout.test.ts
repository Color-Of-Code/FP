import { describe, expect, it } from "vitest";
import { linearLayout, vstack } from "./linear-layout.ts";

it("stacks unequal boxes vertically with the same spacing rule", () => {
  expect(vstack([{ w: 4, h: 10 }, { w: 8, h: 20 }], 5)).toEqual({
    box: { x: 0, y: 17.5, w: 8, h: 35 },
    children: [{ x: 0, y: 5, w: 4, h: 10 }, { x: 0, y: 25, w: 8, h: 20 }],
  });
  expect(vstack([], 5)).toEqual({ box: { x: 0, y: 0, w: 0, h: 0 }, children: [] });
});

it("preserves node data while replacing positions in a vertical stack", () => {
  const nodes = [{ id: "a", x: 10, y: 20, w: 4, h: 10 }, { id: "b", x: 30, y: 40, w: 8, h: 20 }];
  const { children } = vstack(nodes, 5);

  expect(children).toEqual([
    { id: "a", x: 0, y: 5, w: 4, h: 10 },
    { id: "b", x: 0, y: 25, w: 8, h: 20 },
  ]);
  expect(nodes.map(({ x, y }) => [x, y])).toEqual([[10, 20], [30, 40]]);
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
