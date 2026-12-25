import { describe, expect, it } from "vitest";
import type { GNode } from "../types.ts";
import {
  measureAction,
  measureNote,
  measureObject,
  measureTextBlock,
} from "./measurement.ts";

const node = (overrides: Partial<GNode>): GNode => ({
  id: "n",
  label: "node",
  kind: "object",
  isHof: false,
  x: 0,
  y: 0,
  w: 0,
  h: 0,
  inPins: [],
  outPins: [],
  ...overrides,
});

describe("node measurement", () => {
  it("measures text blocks", () => {
    expect(measureTextBlock(["a", "long"], 10, 14, 20, 12)).toEqual([60, 40]);
  });

  it("measures action, note, and object nodes", () => {
    expect(measureAction(node({ kind: "action", label: "add" }))).toEqual([120, 44]);
    expect(measureNote(node({ kind: "note", label: "tip", noteLines: ["tip", "more"] })))
      .toEqual([80, 40]);
    expect(measureObject(node({ kind: "object", label: "value" }))).toEqual([110, 38]);
  });
});
