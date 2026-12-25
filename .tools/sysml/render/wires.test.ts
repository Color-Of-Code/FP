import { describe, it, expect } from "vitest";
import {
  polylineToD,
  renderGEdge,
  roundedPolylineToD,
} from "./wires.ts";
import { prepareWire, shortenEnd } from "./wire-geometry.ts";
import { requireAt } from "../lib/fp.ts";
import { createSvgRoot, renderSvgTree } from "../lib/svg.ts";
import type { EdgePolyline } from "../layout/types.ts";
import { ARROW_DEPTH } from "../types.ts";

const wireFor = (path: EdgePolyline) => prepareWire({
  edge: { kind: "objectFlow", from: "a", to: "b", isHof: false },
  path,
});

// ── shortenEnd ─────────────────────────────────────────────────────────────

describe("shortenEnd", () => {
  it("shortens a horizontal segment", () => {
    const pts: [number, number][] = [[0, 0], [10, 0]];
    const result = shortenEnd(pts, 3);
    expect(result).toEqual([[0, 0], [7, 0]]);
  });

  it("shortens a vertical segment", () => {
    const pts: [number, number][] = [[0, 0], [0, 20]];
    const result = shortenEnd(pts, 5);
    expect(result).toEqual([[0, 0], [0, 15]]);
  });

  it("returns single-point input unchanged", () => {
    const result = shortenEnd([[5, 5]], 3);
    expect(result).toEqual([[5, 5]]);
  });

  it("clamps depth to segment length", () => {
    const result = shortenEnd([[0, 0], [3, 0]], 10);
    expect(requireAt(result, 1)[0]).toBe(0); // clamped, not negative
  });
});

// ── polylineToD ────────────────────────────────────────────────────────────

describe("polylineToD", () => {
  it("returns empty string for empty input", () => {
    expect(polylineToD([])).toBe("");
  });

  it("produces M...L path for multiple points", () => {
    const d = polylineToD([[0, 0], [10, 0], [10, 20]]);
    expect(d).toMatch(/^M0\.0,0\.0 L10\.0,0\.0 L10\.0,20\.0$/);
  });
});

// ── roundedPolylineToD ─────────────────────────────────────────────────────

describe("roundedPolylineToD", () => {
  it("falls back to polylineToD for ≤2 points", () => {
    const wire = wireFor([[0, 0], [10, 0]]);
    expect(roundedPolylineToD(wire)).toBe(polylineToD(wire.points));
  });

  it("produces Q curves at corners", () => {
    const d = roundedPolylineToD(wireFor([[0, 0], [10, 0], [10, 20]]));
    expect(d).toContain("Q");
    expect(d).toMatch(/^M/);
  });

  it("handles collinear points without curves", () => {
    const d = roundedPolylineToD(wireFor([[0, 0], [10, 0], [30, 0]]));
    expect(d).not.toContain("Q");
  });
});

it("positions labels on the original path while drawing the shortened path", () => {
  const wire = prepareWire({
    edge: { kind: "objectFlow", from: "a", to: "b", isHof: false, label: "value" },
    path: [[0, 20], [100, 20]],
  });
  const root = createSvgRoot(100, 40);
  renderSvgTree(root.svg, renderGEdge(wire));
  const svg = root.serialize();
  expect(svg).toContain(`d="M0.0,20.0 L${(100 - ARROW_DEPTH).toFixed(1)},20.0"`);
  expect(svg).toMatch(/<text x="50" y="14"[^>]*>value<\/text>/);
});
