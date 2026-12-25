import { describe, expect, it } from "vitest";
import type { GNode } from "../types.ts";
import type { PortUsage } from "../model/ast.ts";
import { placeBoundaryPorts } from "./boundary-ports.ts";
import { boundaryPortNodeId } from "../build/ibd.ts";

const node = (id: string, y: number): GNode => ({
  id,
  label: id,
  kind: "object",
  isHof: false,
  boundaryPort: "in",
  x: 0,
  y,
  w: 8,
  h: 8,
  inPins: [],
  outPins: [],
});

const port = (id: string, direction: "in" | "out"): PortUsage => ({
  kind: "port",
  id,
  direction,
});

describe("placeBoundaryPorts", () => {
  it("snaps connected input and output ports to frame edges", () => {
    const input = node(boundaryPortNodeId("input"), 20);
    const output = node(boundaryPortNodeId("output"), 80);
    output.boundaryPort = "out";
    const placement = placeBoundaryPorts(
      [input, output],
      [
        { edge: { kind: "objectFlow", from: input.id, to: "target", isHof: false }, path: [[0, 20], [100, 20]] },
        { edge: { kind: "objectFlow", from: "source", to: output.id, isHof: false }, path: [[100, 80], [200, 80]] },
      ],
      200,
      100,
      [port("input", "in")],
      [port("output", "out")],
    );
    expect(placement.snappedEdges[0]!.path[0]).toEqual([4, 20]);
    expect(placement.snappedEdges[1]!.path.at(-1)).toEqual([196, 80]);
  });

  it("uses node position before fallback spacing for unconnected ports", () => {
    const input = node(boundaryPortNodeId("input"), 35);
    input.boundaryPort = "in";
    const placement = placeBoundaryPorts(
      [input],
      [],
      200,
      120,
      [port("input", "in")],
      [port("output", "out")],
    );
    expect(placement.centers.get(boundaryPortNodeId("input"))).toBe(35);
    expect(placement.centers.get(boundaryPortNodeId("output"))).toBe(60);
  });

  it("falls back to evenly spaced centers", () => {
    const placement = placeBoundaryPorts(
      [],
      [],
      200,
      100,
      [port("a", "in"), port("b", "in")],
      [],
    );
    expect([...placement.centers.values()]).toEqual([100 / 3, 200 / 3]);
  });
});
