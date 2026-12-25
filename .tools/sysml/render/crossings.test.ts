import { describe, expect, it } from "vitest";
import { createSvgRoot, renderSvgTree } from "../lib/svg.ts";
import type { RoutedEdge } from "../layout/types.ts";
import { diagramElements } from "./diagram.ts";
import { wireCrossings } from "./crossings.ts";
import { prepareWire } from "./wire-geometry.ts";

const crossingsFor = (wires: readonly RoutedEdge[]) => wireCrossings(wires.map(prepareWire));

describe("wire crossings", () => {
  const horizontal: RoutedEdge = {
    edge: { kind: "objectFlow", from: "a", to: "b", isHof: false },
    path: [[0, 30], [60, 30]],
  };
  const vertical: RoutedEdge = {
    edge: { kind: "objectFlow", from: "c", to: "d", isHof: false },
    path: [[30, 0], [30, 60]],
  };
  const wires = [horizontal, vertical];

  it("uses a horizontal jump when the line styles match", () => {
    expect(crossingsFor(wires)).toMatchObject([{ x: 30, y: 30, over: 0, under: 1 }]);
  });

  it("puts the jump in the dashed wire when styles differ", () => {
    const dashedHorizontal: RoutedEdge = {
      ...horizontal,
      edge: { kind: "controlFlow", from: "a", to: "b" },
    };
    expect(crossingsFor([dashedHorizontal, vertical])).toMatchObject([
      { over: 0, under: 1, horizontal: true },
    ]);
  });

  it("uses the other bulge direction when the preferred side is blocked", () => {
    const blockedPreferredSide = { ...vertical, path: [[30, 25], [30, 60]] as const };
    expect(crossingsFor([horizontal, blockedPreferredSide])).toMatchObject([
      { x: 30, y: 30, over: 0, under: 1, horizontal: true, bulge: 1 },
    ]);
  });

  it.each([
    { dashed: 0, arc: "A3.5,3.5 0 0,1 33.5,30.0" },
    { dashed: 1, arc: "A3.5,3.5 0 0,1 30.0,33.5" },
  ])("draws the jump in dashed wire $dashed, not in the solid wire", ({ dashed, arc }) => {
    const root = createSvgRoot(60, 60);
    renderSvgTree(root.svg, diagramElements(
      [],
      wires.map(({ edge, path }, i) => ({
        edge: i === dashed ? { kind: "controlFlow", from: edge.from, to: edge.to } : edge,
        path,
      })),
      [],
    ));
    const rendered = [...root.serialize().matchAll(/<path\b[^>]+>/g)].map(path => path[0]);
    expect(rendered).toHaveLength(2);
    expect(rendered[dashed]).toContain(arc);
    expect(rendered[dashed]).toContain('stroke-dasharray="6,4"');
    expect(rendered[1 - dashed]).not.toContain(" A");
    expect(rendered[1 - dashed]).toContain(`mask="url(#wire-underpass-${1 - dashed})"`);
  });

  it("draws jumps on note attachments without shortening or rounding them", () => {
    const root = createSvgRoot(60, 60);
    renderSvgTree(root.svg, diagramElements([], [
      { edge: { kind: "noteAttachment", from: "n", to: "b" }, path: [[0, 30], [60, 30]] },
      vertical,
    ], []));
    const notePath = [...root.serialize().matchAll(/<path\b[^>]+>/g)][0]![0];
    expect(notePath).toContain("A3.5,3.5");
    expect(notePath).toContain("L60.0,30.0");
    expect(notePath).not.toContain(" Q");
    expect(notePath).not.toContain("marker-end");
  });

  it("does not mark a shared run or a branch at its endpoint", () => {
    expect(crossingsFor([horizontal, { ...vertical, path: [[0, 30], [30, 30], [30, 60]] }]))
      .toEqual([]);
    expect(crossingsFor([horizontal, { ...vertical, path: [[30, 30], [30, 60]] }]))
      .toEqual([]);
  });

  it("does not place a jump on an arrowhead", () => {
    expect(crossingsFor([horizontal, { ...vertical, path: [[54, 0], [54, 60]] }]))
      .toEqual([]);
  });

  it("removes candidate jumps that are too close together", () => {
    const nearbyVertical = { ...vertical, path: [[35, 0], [35, 60]] as const };
    expect(crossingsFor([horizontal, vertical, nearbyVertical])).toEqual([]);
  });
});
