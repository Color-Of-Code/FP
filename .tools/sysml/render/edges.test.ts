import { describe, it, expect } from "vitest";
import {
  shortenEnd,
  polylineToD,
  roundedPolylineToD,
  edgeLabelPosition,
  wireCrossings,
} from "./edges.ts";
import { requireAt } from "../lib/fp.ts";
import { createSvgRoot } from "../lib/svg.ts";
import { appendDiagramElements } from "./diagram.ts";
import type { EdgePolyline } from "../layout/types.ts";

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
    expect(roundedPolylineToD([[0, 0], [10, 0]], 5)).toBe(polylineToD([[0, 0], [10, 0]]));
  });

  it("produces Q curves at corners", () => {
    const d = roundedPolylineToD([[0, 0], [10, 0], [10, 10]], 3);
    expect(d).toContain("Q");
    expect(d).toMatch(/^M/);
  });

  it("handles collinear points without curves", () => {
    const d = roundedPolylineToD([[0, 0], [5, 0], [10, 0]], 3);
    expect(d).not.toContain("Q");
  });
});

describe("edgeLabelPosition", () => {
  it("places the label beside the longest run when it is vertical", () => {
    expect(edgeLabelPosition([[0, 0], [10, 0], [10, 20]], false))
      .toEqual({ x: 14, y: 10, "text-anchor": "start" });
  });

  it("keeps a near-source label on its first run", () => {
    expect(edgeLabelPosition([[0, 0], [10, 0], [10, 20]], true))
      .toEqual({ x: 5, y: -6, "text-anchor": "middle" });
  });
});

describe("wire crossings", () => {
  const edges = [
    { from: "a", to: "b", isObjectFlow: true, isHof: false },
    { from: "c", to: "d", isObjectFlow: true, isHof: false },
  ];
  const paths: EdgePolyline[] = [[[0, 30], [60, 30]], [[30, 0], [30, 60]]];

  it("uses a horizontal jump when the line styles match", () => {
    expect(wireCrossings(edges, paths)).toMatchObject([{ x: 30, y: 30, over: 0, under: 1 }]);
  });

  it.each([
    { dashed: 0, arc: "A3.5,3.5 0 0,1 33.5,30.0" },
    { dashed: 1, arc: "A3.5,3.5 0 0,1 30.0,33.5" },
  ])("draws the jump in dashed wire $dashed, not in the solid wire", ({ dashed, arc }) => {
    const root = createSvgRoot(60, 60);
    appendDiagramElements(root.svg, [], edges.map((e, i) => ({ ...e, isObjectFlow: i !== dashed })), paths, []);
    const rendered = [...root.serialize().matchAll(/<path\b[^>]+>/g)].map(path => path[0]);
    expect(rendered).toHaveLength(2);
    expect(rendered[dashed]).toContain(arc);
    expect(rendered[dashed]).toContain('stroke-dasharray="6,4"');
    expect(rendered[1 - dashed]).not.toContain(" A");
    expect(rendered[1 - dashed]).toContain(`mask="url(#wire-underpass-${1 - dashed})"`);
  });

  it("does not mark a shared run or a branch at its endpoint", () => {
    expect(wireCrossings(edges, [[[0, 30], [60, 30]], [[0, 30], [30, 30], [30, 60]]]))
      .toEqual([]);
    expect(wireCrossings(edges, [[[0, 30], [60, 30]], [[30, 30], [30, 60]]]))
      .toEqual([]);
  });

  it("does not place a jump on an arrowhead", () => {
    expect(wireCrossings(edges, [[[0, 30], [60, 30]], [[54, 0], [54, 60]]]))
      .toEqual([]);
  });
});
