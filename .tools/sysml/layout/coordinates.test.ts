import { describe, expect, it } from "vitest";
import { shiftCoordinates } from "./coordinates.ts";
import type { GNode } from "../types.ts";
import type { LaneGeom, RoutedEdge } from "./types.ts";
import { requireAt } from "../lib/fp.ts";

describe("shiftCoordinates", () => {
  it("returns shifted node positions", () => {
    const nodes: GNode[] = [
      { id: "a", label: "", kind: "action", isHof: false, x: 10, y: 20, w: 50, h: 30, inPins: [], outPins: [] },
    ];
    const { shiftedNodes } = shiftCoordinates(nodes, [], [], 5, 7);
    expect(requireAt(shiftedNodes, 0).x).toBe(15);
    expect(requireAt(shiftedNodes, 0).y).toBe(27);
    expect(requireAt(nodes, 0).x).toBe(10);
    expect(requireAt(nodes, 0).y).toBe(20);
  });

  it("shifts the route without changing its edge metadata or the original coordinates", () => {
    const wire: RoutedEdge = {
      edge: { from: "a", to: "b", isObjectFlow: true, isHof: false, dstPin: "x" },
      path: [[0, 0], [10, 20]],
    };
    const { shiftedEdges } = shiftCoordinates([], [wire], [], 3, 4);
    expect(shiftedEdges).toEqual([{ edge: wire.edge, path: [[3, 4], [13, 24]] }]);
    expect(wire.path).toEqual([[0, 0], [10, 20]]);
  });

  it("returns shifted lane geometries", () => {
    const lanes: LaneGeom[] = [
      { id: "l1", label: "Lane", x: 0, y: 0, w: 100, h: 50 },
    ];
    const { shiftedLanes } = shiftCoordinates([], [], lanes, 10, 20);
    expect(shiftedLanes[0]).toEqual({ id: "l1", label: "Lane", x: 10, y: 20, w: 100, h: 50 });
  });

  it("handles empty inputs", () => {
    const { shiftedEdges, shiftedLanes } = shiftCoordinates([], [], [], 5, 5);
    expect(shiftedEdges).toEqual([]);
    expect(shiftedLanes).toEqual([]);
  });
});
