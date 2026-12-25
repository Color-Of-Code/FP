import { describe, expect, it } from "vitest";
import { ARROW_APPROACH } from "./types.ts";
import { clearanceBounds } from "./lib/geometry.ts";
import { findClearRoute, pathClearsBoxes, portOn, routeBetween, simplify, type Box, type Point, type Port } from "./layout/routing.ts";

const east = (x: number, y: number): Port => ({ point: [x, y], outward: [1, 0] });
const west = (x: number, y: number): Port => ({ point: [x, y], outward: [-1, 0] });
const north = (x: number, y: number): Port => ({ point: [x, y], outward: [0, -1] });
const south = (x: number, y: number): Port => ({ point: [x, y], outward: [0, 1] });

/** Length of the final straight run (the last segment). */
const finalRun = (pts: readonly Point[]): number => {
  const [a, b] = [pts[pts.length - 2]!, pts[pts.length - 1]!];
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
};
const orthogonal = (pts: readonly Point[]): boolean =>
  pts.slice(1).every((q, i) => q[0] === pts[i]![0] || q[1] === pts[i]![1]);

describe("portOn", () => {
  const box = { x: 100, y: 80, w: 60, h: 40 };
  it.each([
    ["UP", [100, 60], [110, 60], [0, -1]],
    ["DOWN", [100, 100], [110, 100], [0, 1]],
    ["LEFT", [70, 80], [70, 90], [-1, 0]],
    ["RIGHT", [130, 80], [130, 90], [1, 0]],
  ] as const)("uses the %s anchor and outward direction", (side, midpoint, offset, outward) => {
    expect(portOn(box, side)).toEqual({ point: midpoint, outward });
    expect(portOn(box, side, 10)).toEqual({ point: offset, outward });
  });
});

describe("simplify", () => {
  it("drops repeated points and the middle of straight runs", () => {
    expect(simplify([[0, 0], [5, 0], [5, 0], [10, 0], [10, 10]])).toEqual([[0, 0], [10, 0], [10, 10]]);
  });
});

describe("routeBetween", () => {
  it("is a straight line between facing ports at the same height", () => {
    expect(routeBetween(east(0, 50), west(100, 50))).toEqual([[0, 50], [100, 50]]);
  });

  it("joins facing ports at different heights with a Z that leaves a final run for the arrowhead", () => {
    const route = routeBetween(east(0, 0), west(100, 40));
    expect(orthogonal(route)).toBe(true);
    expect(finalRun(route)).toBeGreaterThanOrEqual(ARROW_APPROACH);
  });

  // A wire for a pin on a node's top side has to come down onto it; the old
  // lane code ended with a horizontal segment into such a pin.
  it("arrives vertically at a pin on a top side", () => {
    const route = routeBetween(south(50, 0), north(80, 100));
    const [a, b] = [route[route.length - 2]!, route[route.length - 1]!];
    expect(a[0]).toBe(b[0]);
    expect(a[1]).toBeLessThan(b[1]);
    expect(finalRun(route)).toBeGreaterThanOrEqual(ARROW_APPROACH);
  });

  it("uses one bend when the target lies ahead and leaves room for the arrowhead", () => {
    expect(routeBetween(east(0, 0), north(100, 100))).toEqual([[0, 0], [100, 0], [100, 100]]);
  });

  it("detours when the target is behind the source", () => {
    const route = routeBetween(east(100, 0), west(0, 40));
    expect(orthogonal(route)).toBe(true);
    expect(route[1]![0]).toBeGreaterThan(100); // leaves forward before turning back
    expect(finalRun(route)).toBeGreaterThanOrEqual(ARROW_APPROACH);
  });
});

describe("findClearRoute", () => {
  const block: Box = { x0: 40, y0: 20, x1: 80, y1: 80 };

  it("keeps the default route when nothing is in the way", () => {
    expect(findClearRoute(east(0, 50), west(100, 50), [])).toEqual([[0, 50], [100, 50]]);
  });

  it("goes around a box that blocks the direct route", () => {
    const route = findClearRoute(east(0, 50), west(120, 50), clearanceBounds([block], 8))!;
    expect(route).toBeDefined();
    expect(orthogonal(route)).toBe(true);
    const crosses = route.slice(1).some((q, i) => {
      const p = route[i]!;
      return Math.max(p[0], q[0]) > block.x0 && Math.min(p[0], q[0]) < block.x1 &&
             Math.max(p[1], q[1]) > block.y0 && Math.min(p[1], q[1]) < block.y1;
    });
    expect(crosses).toBe(false);
    expect(pathClearsBoxes(route, [block], 8)).toBe(true);
    expect(finalRun(route)).toBeGreaterThanOrEqual(ARROW_APPROACH);
  });

  it("is undefined when the source cannot leave in its direction", () => {
    const wall: Box = { x0: 2, y0: -1000, x1: 1000, y1: 1000 };
    expect(findClearRoute(east(0, 50), west(2000, 50), clearanceBounds([wall], 8))).toBeUndefined();
  });
});
