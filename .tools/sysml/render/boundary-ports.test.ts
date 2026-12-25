import { describe, expect, it } from "vitest";
import type { GNode } from "../types.ts";
import type { PortUsage } from "../model/ast.ts";
import { placeBoundaryPorts } from "./boundary-ports.ts";
import { boundaryPortNodeId } from "../model/names.ts";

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
    const output: GNode = { ...node(boundaryPortNodeId("output"), 80), boundaryPort: "out" };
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
    const placement = placeBoundaryPorts(
      [input],
      [],
      200,
      120,
      [port("input", "in")],
      [port("output", "out")],
    );
    expect(placement.input.map(({ y }) => y)).toEqual([35]);
    expect(placement.output.map(({ y }) => y)).toEqual([60]);
  });

  it.each([
    ["in", false], ["in", true], ["out", false], ["out", true],
  ] as const)("attaches a note to the %s port when connected=%s", (direction, connected) => {
    const boundary = { ...node(boundaryPortNodeId("value"), 35), boundaryPort: direction };
    const note = { ...node("note", 65), boundaryPort: undefined, x: 100, w: 40, h: 20 };
    const connection = direction === "in"
      ? { edge: { kind: "objectFlow" as const, from: boundary.id, to: "part", isHof: false }, path: [[20, 45], [100, 45]] as const }
      : { edge: { kind: "objectFlow" as const, from: "part", to: boundary.id, isHof: false }, path: [[100, 45], [180, 45]] as const };
    const attachment = {
      edge: { kind: "noteAttachment" as const, from: note.id, to: boundary.id },
      path: [[100, 55], [20, 39]] as const,
    };
    const placement = placeBoundaryPorts(
      [boundary, note],
      [...(connected ? [connection] : []), attachment],
      200,
      100,
      direction === "in" ? [port("value", "in")] : [],
      direction === "out" ? [port("value", "out")] : [],
    );
    const path = placement.snappedEdges.at(-1)!.path;
    expect(path.at(-1)).toEqual([direction === "in" ? 4 : 196, connected ? 45 : 35]);
    expect(path.slice(1).every((point, index) =>
      point[0] === path[index]![0] || point[1] === path[index]![1])).toBe(true);
  });

  it("keeps both sides of an inout port available to connections", () => {
    const boundary = { ...node(boundaryPortNodeId("value"), 35), boundaryPort: "out" as const };
    const bidirectional: PortUsage = { kind: "port", id: "value", direction: "inout" };
    const placement = placeBoundaryPorts(
      [boundary],
      [
        { edge: { kind: "objectFlow", from: boundary.id, to: "part", isHof: false }, path: [[20, 35], [100, 35]] },
        { edge: { kind: "objectFlow", from: "part", to: boundary.id, isHof: false }, path: [[100, 35], [180, 35]] },
      ],
      200,
      100,
      [bidirectional],
      [bidirectional],
    );
    expect(placement.snappedEdges[0]!.path[0]).toEqual([4, 35]);
    expect(placement.snappedEdges[1]!.path.at(-1)).toEqual([196, 35]);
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
    expect(placement.input.map(({ y }) => y)).toEqual([100 / 3, 200 / 3]);
  });
});
