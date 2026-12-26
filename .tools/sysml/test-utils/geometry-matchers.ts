import { expect } from "vitest";
import { adjacentPairs } from "../lib/fp.ts";
import type { Point } from "../lib/geometry.ts";

declare module "vitest" {
  interface Matchers {
    toBeOrthogonalRoute(): void;
    toHaveFinalRunAtLeast(minimum: number): void;
  }
}

const point = ([x, y]: Point): string => `(${x}, ${y})`;

expect.extend({
  toBeOrthogonalRoute(route: readonly Point[]) {
    const diagonal = adjacentPairs(route).find(([a, b]) => a[0] !== b[0] && a[1] !== b[1]);
    return {
      pass: route.length >= 2 && diagonal === undefined,
      message: () => diagonal
        ? `Expected an orthogonal route; found diagonal segment ${point(diagonal[0])} to ${point(diagonal[1])}`
        : route.length < 2
          ? `Expected an orthogonal route with at least two points; received ${route.length}`
          : "Expected the route to contain a diagonal segment",
    };
  },
  toHaveFinalRunAtLeast(route: readonly Point[], minimum: number) {
    const start = route.at(-2);
    const end = route.at(-1);
    if (!start || !end) return { pass: false, message: () => "Expected a route with a final segment" };

    const length = Math.hypot(end[0] - start[0], end[1] - start[1]);
    const pass = length >= minimum;
    return {
      pass,
      message: () => `Expected final run ${point(start)} to ${point(end)} to be ${
        pass ? "shorter than" : "at least"
      } ${minimum}; measured ${length}`,
    };
  },
});
