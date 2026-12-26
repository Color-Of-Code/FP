import { expect, it } from "vitest";
import "./geometry-matchers.ts";

it("reports the first diagonal segment in a route", () => {
  expect([[0, 0], [0, 4], [5, 4]]).toBeOrthogonalRoute();
  expect(() => { expect([[0, 0], [0, 4], [5, 6]]).toBeOrthogonalRoute(); })
    .toThrow("diagonal segment (0, 4) to (5, 6)");
  expect(() => { expect([]).toBeOrthogonalRoute(); }).toThrow("received 0");
});

it("measures only the final segment and accepts the exact minimum", () => {
  const route = [[0, 0], [20, 0], [20, 4]];
  expect(route).toHaveFinalRunAtLeast(4);
  expect(() => { expect(route).toHaveFinalRunAtLeast(5); })
    .toThrow("at least 5; measured 4");
  expect(() => { expect([[0, 0]]).toHaveFinalRunAtLeast(0); }).toThrow("a final segment");
});
