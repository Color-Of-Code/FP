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

it("checks the first point to five decimal places by default", () => {
  expect([[0.000004, -0.000004], [1, 1]]).toStartAtPoint([0, 0]);
  expect(() => { expect([[0.000006, 0], [0, 0]]).toStartAtPoint([0, 0]); })
    .toThrow("start at (0, 0) (precision 5); started at (0.000006, 0)");
});

it("checks each endpoint coordinate to five decimal places by default", () => {
  expect([[1, 1], [0.000004, -0.000004]]).toEndAtPoint([0, 0]);
  expect(() => { expect([[1, 1], [0, 0.000006]]).toEndAtPoint([0, 0]); })
    .toThrow("end at (0, 0) (precision 5); ended at (0, 0.000006)");
  expect(() => { expect([]).toEndAtPoint([0, 0]); }).toThrow("route has no points");
});

it("accepts an explicit endpoint precision override", () => {
  expect([[0, 0], [10.04, 20.04]]).toEndAtPoint([10, 20], 1);
  expect(() => { expect([[0, 0], [10, 20.06]]).toEndAtPoint([10, 20], 1); })
    .toThrow("end at (10, 20) (precision 1); ended at (10, 20.06)");
});

it("lists every geometry finding with its kind and detail", () => {
  const svg = '<svg><g class="edge"><path d="M10,20 L30,20"/></g></svg>';
  expect(() => { expect(svg).toHaveNoGeometryFindings(); }).toThrow([
    "Expected no SVG geometry findings:",
    "- contact: wire end (30.0, 20.0) touches no node or pin",
    "- contact: wire start (10.0, 20.0) touches no node or pin",
  ].join("\n"));
});

it("preserves SVG decoding errors", () => {
  const svg = '<svg><g class="edge"/></svg>';
  expect(() => { expect(svg).toHaveNoGeometryFindings(); }).toThrow("Expected one path in edge 1, found 0");
});
