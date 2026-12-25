import { describe, expect, it } from "vitest";
import { translateLayout } from "./coordinates.ts";
import type { GNode } from "../types.ts";
import type { LaneGeom, LayoutResult, RoutedEdge } from "./types.ts";
import { requireAt } from "../lib/fp.ts";

const empty: LayoutResult = { width: 100, height: 50, nodes: [], routedEdges: [], lanes: [] };

describe("translateLayout", () => {
  it("returns shifted node positions", () => {
    const nodes: GNode[] = [
      {
        id: "a", label: "", kind: "action", isHof: false, x: 10, y: 20, w: 50, h: 30,
        inPins: ["in"], outPins: [],
        pinPlacements: { in: { in: { side: "LEFT", offset: 5 } }, out: {} },
      },
    ];
    const layout = { ...empty, nodes };
    const translated = translateLayout(layout, [5, 7]);
    expect(requireAt(translated.nodes, 0).x).toBe(15);
    expect(requireAt(translated.nodes, 0).y).toBe(27);
    expect(translated.nodes[0]!.pinPlacements).toBe(nodes[0]!.pinPlacements);
    expect([translated.width, translated.height]).toEqual([100, 50]);
    expect(requireAt(nodes, 0).x).toBe(10);
    expect(requireAt(nodes, 0).y).toBe(20);
  });

  it("shifts the route without changing its edge metadata or the original coordinates", () => {
    const wire: RoutedEdge = {
      edge: { kind: "objectFlow", from: "a", to: "b", isHof: false, dstPin: "x" },
      path: [[0, 0], [10, 20]],
    };
    const translated = translateLayout({ ...empty, routedEdges: [wire] }, [3, 4]);
    expect(translated.routedEdges).toEqual([{ edge: wire.edge, path: [[3, 4], [13, 24]] }]);
    expect(translated.routedEdges[0]!.edge).toBe(wire.edge);
    expect(wire.path).toEqual([[0, 0], [10, 20]]);
  });

  it("returns shifted lane geometries", () => {
    const lanes: LaneGeom[] = [
      { id: "l1", label: "Lane", x: 0, y: 0, w: 100, h: 50 },
    ];
    const translated = translateLayout({ ...empty, lanes }, [10, 20]);
    expect(translated.lanes[0]).toEqual({ id: "l1", label: "Lane", x: 10, y: 20, w: 100, h: 50 });
  });

  it("handles empty inputs", () => {
    const translated = translateLayout(empty, [5, 5]);
    expect(translated).toEqual(empty);
  });

  it("returns the original layout for zero translation", () => {
    expect(translateLayout(empty, [0, 0])).toBe(empty);
  });

  it("composes translations across nodes, routes and lanes", () => {
    const layout: LayoutResult = {
      ...empty,
      nodes: [{ id: "a", label: "", kind: "object", isHof: false, x: 10, y: 20, w: 8, h: 6, inPins: [], outPins: [] }],
      routedEdges: [
        { edge: { kind: "controlFlow", from: "a", to: "b" }, path: [[10, 20], [30, 20]] },
        { edge: { kind: "controlFlow", from: "b", to: "c" }, path: [] },
      ],
      lanes: [{ id: "lane", x: 0, y: 0, w: 100, h: 50 }],
    };
    expect(translateLayout(translateLayout(layout, [5, -4]), [-2, 10]))
      .toEqual(translateLayout(layout, [3, 6]));
  });
});
