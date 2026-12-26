import { expect, it } from "vitest";
import "./geometry-matchers.ts";

it("reports the first diagonal segment in a route", () => {
  expect([[0, 0], [0, 4], [5, 4]]).toBeOrthogonalRoute();
  expect(() => { expect([[0, 0], [0, 4], [5, 6]]).toBeOrthogonalRoute(); })
    .toThrow("diagonal segment (0, 4) to (5, 6)");
  expect(() => { expect([]).toBeOrthogonalRoute(); }).toThrow("received 0");
});
