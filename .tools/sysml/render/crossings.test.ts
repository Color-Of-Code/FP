import { describe, expect, it } from "vitest";
import { createSvgRoot, renderSvgTree } from "../lib/svg.ts";
import type { EdgePolyline } from "../layout/types.ts";
import { diagramElements } from "./diagram.ts";
import { wireCrossings } from "./crossings.ts";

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
    renderSvgTree(root.svg, diagramElements(
      [],
      edges.map((e, i) => ({ ...e, isObjectFlow: i !== dashed })),
      paths,
      [],
    ));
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
