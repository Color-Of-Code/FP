import { describe, expect, it } from "vitest";
import { prepareWire, shortenEnd } from "./wire-geometry.ts";
import { ARROW_DEPTH } from "../types.ts";

describe("wire geometry preparation", () => {
  it("shortens only the final segment", () => {
    expect(shortenEnd([[0, 0], [10, 0], [10, 20]], 5)).toEqual([
      [0, 0], [10, 0], [10, 15],
    ]);
  });

  it("prepares arrow and rounded geometry once", () => {
    const wire = {
      edge: { kind: "objectFlow", from: "a", to: "b", isHof: false },
      path: [[0, 0], [10, 0], [10, 20]],
    } as const;
    const prepared = prepareWire(wire);
    expect(prepared.edge).toBe(wire.edge);
    expect(prepared.path).toBe(wire.path);
    expect(prepared.points).toEqual([[0, 0], [10, 0], [10, 20 - ARROW_DEPTH]]);
    expect(prepared.segments).toHaveLength(2);
  });

  it("does not shorten note attachments", () => {
    const prepared = prepareWire({
      edge: { kind: "noteAttachment", from: "n", to: "b" },
      path: [[0, 0], [10, 20]],
    });
    expect(prepared.points).toEqual([[0, 0], [10, 20]]);
  });
});
