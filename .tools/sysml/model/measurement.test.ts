import { describe, expect, it } from "vitest";
import type { GNode } from "../types.ts";
import { nodeGeometry } from "../layout/node-geometry.ts";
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

  it("uses the longest action line for width and every line for height", () => {
    const singleLine = measureAction(node({ kind: "action", label: "a long action label" }));
    const shorterLines = measureAction(node({ kind: "action", label: "a long action label\nx\nx" }));

    expect(shorterLines[0]).toBe(singleLine[0]);
    expect(shorterLines[1]).toBeGreaterThan(singleLine[1]);
  });

  it("measures the visible directional caption used by rendering and collision bounds", () => {
    const caption = "abcdefghijabcdefghijabcdefghij";
    const action = node({
      kind: "action", label: "f", w: 120, h: 44,
      inPins: ["same"], outPins: ["same"],
      inPinSides: { same: "RIGHT" }, outPinSides: { same: "LEFT" },
      hideInPinLabels: true,
      pinLabels: { in: new Map([["same", caption + caption]]), out: new Map([["same", caption]]) },
    });
    const geometry = nodeGeometry(action);

    expect(measureAction(action)[0]).toBe(294);
    expect(geometry.pins.map(pin => pin.caption?.placement.text)).toEqual([undefined, caption]);
    expect(geometry.captions[0]!.x1 - geometry.captions[0]!.x0).toBe(132);
  });

  it("counts hidden pins for rows but measures only visible same-side captions", () => {
    const caption = "abcdefghij".repeat(3);
    const action = node({
      kind: "action", label: "f", inPins: ["hidden"], outPins: ["visible"],
      inPinSides: { hidden: "LEFT" }, outPinSides: { visible: "LEFT" },
      hideInPinLabels: true,
      pinLabels: {
        in: new Map([["hidden", caption + caption]]),
        out: new Map([["visible", caption]]),
      },
    });

    expect(measureAction(action)).toEqual([294, 56]);
  });

  it("uses top-side defaults for top-down sizing but honors explicit left pins", () => {
    const caption = "abcdefghij".repeat(3);
    const action = node({
      kind: "action", label: "f", inPins: ["input"],
      pinLabels: { in: new Map([["input", caption]]), out: new Map() },
    });

    expect(measureAction(action, "TB")[0]).toBe(120);
    expect(measureAction({ ...action, inPinSides: { input: "LEFT" } }, "TB")[0]).toBe(294);
  });

  it("does not reserve width or bounds for hidden or empty captions", () => {
    const action = node({
      kind: "action", label: "f", w: 120, h: 44,
      inPins: ["longInputCaption".repeat(4)], outPins: ["out"],
      hideInPinLabels: true,
      pinLabels: { in: new Map(), out: new Map([["out", ""]]) },
    });

    expect(measureAction(action)[0]).toBe(120);
    expect(nodeGeometry(action).captions).toEqual([]);
  });

  it("measures the displayed fallback name when no caption is provided", () => {
    const action = node({
      kind: "action", label: "f", w: 120, h: 44,
      outPins: ["'abcdefghijklmnopqrstuvwx'"],
    });
    const caption = nodeGeometry(action).pins[0]!.caption!;

    expect(caption.placement.text).toBe("abcdefghijklmnopqrstuvwx");
    expect(caption.bounds.x1 - caption.bounds.x0).toBe(106);
    expect(measureAction(action)[0]).toBe(242);
  });
});
