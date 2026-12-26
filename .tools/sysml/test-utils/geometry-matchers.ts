import { expect } from "vitest";
import { adjacentPairs } from "../lib/fp.ts";
import type { Point } from "../lib/geometry.ts";
import { auditSvg } from "./svg-geometry.ts";

declare module "vitest" {
  interface Matchers {
    toBeOrthogonalRoute(): void;
    toHaveFinalRunAtLeast(minimum: number): void;
    toStartAtPoint(target: Point, precision?: number): void;
    toEndAtPoint(target: Point, precision?: number): void;
    toHaveNoGeometryFindings(): void;
  }
}

const DEFAULT_ENDPOINT_PRECISION = 5;
const point = ([x, y]: Point): string => `(${x}, ${y})`;

function matchEndpoint(actual: Point | undefined, target: Point, position: "start" | "end", precision: number) {
  // Match Vitest's toBeCloseTo cutoff independently on each axis.
  const tolerance = 10 ** -precision / 2;
  const pass = actual !== undefined && Math.abs(actual[0] - target[0]) < tolerance &&
    Math.abs(actual[1] - target[1]) < tolerance;
  return {
    pass,
    message: () => `Expected route ${pass ? "not " : ""}to ${position} at ${point(target)} (precision ${precision}); ${
      actual ? `${position === "start" ? "started" : "ended"} at ${point(actual)}` : "route has no points"
    }`,
  };
}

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
    if (!start || !end) {
      return { pass: false, message: () => `Expected a route with a final segment; received ${route.length} points` };
    }

    const length = Math.hypot(end[0] - start[0], end[1] - start[1]);
    const pass = length >= minimum;
    return {
      pass,
      message: () => `Expected final run ${point(start)} to ${point(end)} to be ${
        pass ? "shorter than" : "at least"
      } ${minimum}; measured ${length}`,
    };
  },
  toStartAtPoint(route: readonly Point[], target: Point, precision = DEFAULT_ENDPOINT_PRECISION) {
    return matchEndpoint(route[0], target, "start", precision);
  },
  toEndAtPoint(route: readonly Point[], target: Point, precision = DEFAULT_ENDPOINT_PRECISION) {
    return matchEndpoint(route.at(-1), target, "end", precision);
  },
  toHaveNoGeometryFindings(svg: string) {
    const findings = auditSvg(svg);
    return {
      pass: findings.length === 0,
      message: () => findings.length === 0
        ? "Expected at least one SVG geometry finding"
        : `Expected no SVG geometry findings:\n${findings.map(({ kind, detail }) => `- ${kind}: ${detail}`).join("\n")}`,
    };
  },
});
