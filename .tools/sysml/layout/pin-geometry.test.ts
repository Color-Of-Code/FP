import { describe, expect, it } from "vitest";
import { PIN_SZ, type GNode } from "../types.ts";
import {
  defaultPinSide,
  findPinAnchor,
  nodePinSlots,
  pinLabelAttrs,
  pinPosition,
  pinRect,
  pinSlots,
} from "./pin-geometry.ts";
import { action } from "../test-utils/graph-fixtures.ts";
import { pinsAndSides } from "../model/graph.ts";
import { directedPinSlots } from "./pin-geometry.ts";

const node = (extra: Partial<GNode> = {}): GNode =>
  action("n", { x: 100, y: 100, w: 80, h: 60, ...extra });

describe("pinsAndSides", () => {
  it("selects the matching pin array and side map", () => {
    const n = node({
      inPins: ["a"],
      outPins: ["b"],
      inPinSides: { a: "N" },
      outPinSides: { b: "S" },
    });
    expect(pinsAndSides(n, "in")).toEqual({
      pins: ["a"],
      sides: { a: "N" },
    });
    expect(pinsAndSides(n, "out")).toEqual({
      pins: ["b"],
      sides: { b: "S" },
    });
  });
});

describe("defaultPinSide", () => {
  it("puts in pins west and out pins east in LR layouts", () => {
    expect([defaultPinSide("in", "LR"), defaultPinSide("out", "LR")]).toEqual(["W", "E"]);
  });

  // In TB layouts ELK routes wires to the north and south sides, so the
  // pins have to be drawn there too (they used to stay on west / east).
  it("puts in pins north and out pins south in TB layouts", () => {
    expect([defaultPinSide("in", "TB"), defaultPinSide("out", "TB")]).toEqual(["N", "S"]);
  });
});

describe("pinSlots", () => {
  it("numbers pins per side and counts the pins on each side", () => {
    const sides: Record<string, "W" | "N"> = { a: "W", b: "N", c: "W" };
    expect(pinSlots(["a", "b", "c"], p => sides[p]!)).toEqual([
      { pin: "a", side: "W", index: 0, total: 2 },
      { pin: "b", side: "N", index: 0, total: 1 },
      { pin: "c", side: "W", index: 1, total: 2 },
    ]);
  });
});

describe("nodePinSlots", () => {
  it("combines directed pins once and numbers sides independently", () => {
    const n = node({
      inPins: ["a", "b"],
      outPins: ["c"],
      inPinSides: { a: "W", b: "E" },
      outPinSides: { c: "W" },
    });
    expect(directedPinSlots(n, "LR")).toEqual([
      { pin: "a", side: "W", index: 0, total: 1, direction: "in" },
      { pin: "b", side: "E", index: 0, total: 1, direction: "in" },
      { pin: "c", side: "W", index: 0, total: 1, direction: "out" },
    ]);
  });

  it("keeps same-named in and out pins apart", () => {
    const n = node({ inPins: ["_"], outPins: ["_"], inPinSides: { _: "N" } });
    expect(nodePinSlots(n, "in")[0]!.side).toBe("N");
    expect(nodePinSlots(n, "out")[0]!.side).toBe("E");
  });

  it("falls back to the layout direction's default side", () => {
    const n = node({ inPins: ["a"], outPins: ["b"] });
    expect(nodePinSlots(n, "in", "TB")[0]!.side).toBe("N");
    expect(nodePinSlots(n, "out", "TB")[0]!.side).toBe("S");
  });
});

describe("pinLabelAttrs", () => {
  it("anchors the label to the pin it belongs to", () => {
    expect(pinLabelAttrs("W", 10, 20)).toMatchObject({ x: 10 + PIN_SZ + 2, y: 20 + PIN_SZ / 2, "text-anchor": "start" });
    expect(pinLabelAttrs("E", 10, 20)).toMatchObject({ x: 10 - 2, "text-anchor": "end" });
  });

  it.each(["N", "S"] as const)(
    "keeps the %s caption to the side of a vertical wire approach", side => {
      const { x, "text-anchor": anchor } = pinLabelAttrs(side, 10, 20);
      expect(x).toBeGreaterThan(10 + PIN_SZ);
      expect(anchor).toBe("start");
    },
  );

  it("agrees with pinPosition", () => {
    const { px, py, labelAttrs } = pinPosition("W", 0, 2, { x: 100, y: 100, w: 80, h: 60 });
    expect(labelAttrs).toEqual(pinLabelAttrs("W", px, py));
  });
});

describe("pinRect", () => {
  it("uses the position layout recorded rather than recomputing it", () => {
    const n = node({
      inPins: ["a"],
      pinBoxes: { in: { a: { side: "W", x: -4, y: 7 } }, out: {} },
    });
    expect(pinRect(n, "in", "a")).toEqual({ side: "W", px: 100 - 40 - 4, py: 100 - 30 + 7 });
  });

  it("falls back to the evenly spaced slot", () => {
    const n = node({ inPins: ["a", "b"] });
    const a = pinRect(n, "in", "a")!, b = pinRect(n, "in", "b")!;
    expect(a.px).toBe(b.px);
    expect(a.py).toBeLessThan(b.py);
  });

  it("is undefined for a pin the node does not have", () => {
    expect(pinRect(node(), "in", "missing")).toBeUndefined();
  });
});

describe("findPinAnchor", () => {
  const n = node({
    inPins: ["w", "n"], outPins: ["e", "s"],
    pinBoxes: {
      in:  { w: { side: "W", x: -4, y: 26 }, n: { side: "N", x: 36, y: -4 } },
      out: { e: { side: "E", x: 76, y: 26 }, s: { side: "S", x: 36, y: 56 } },
    },
  });

  it("returns the midpoint of the pin's outer edge and the direction away from the node", () => {
    expect(findPinAnchor(n, "in", "w")).toEqual({ x: 56, y: 100, outward: [-1, 0] });
    expect(findPinAnchor(n, "in", "n")).toEqual({ x: 100, y: 66, outward: [0, -1] });
    expect(findPinAnchor(n, "out", "e")).toEqual({ x: 144, y: 100, outward: [1, 0] });
    expect(findPinAnchor(n, "out", "s")).toEqual({ x: 100, y: 134, outward: [0, 1] });
  });
});

describe("pinPosition", () => {
  const box = { x: 100, y: 100, w: 80, h: 60 };

  it("places a W pin on the left edge", () => {
    const { px, py } = pinPosition("W", 0, 1, box);
    expect(px).toBe(100 - 80 / 2 - 4);
    expect(py).toBe(100 - 60 / 2 + (60 / 2) * 1 - 4);
  });

  it("places an E pin on the right edge", () => {
    const { px } = pinPosition("E", 0, 1, box);
    expect(px).toBe(100 + 80 / 2 - 4);
  });

  it("places a N pin on the top edge", () => {
    const { py } = pinPosition("N", 0, 1, box);
    expect(py).toBe(100 - 60 / 2 - 4);
  });

  it("places a S pin on the bottom edge", () => {
    const { py } = pinPosition("S", 0, 1, box);
    expect(py).toBe(100 + 60 / 2 - 4);
  });

  it("distributes two W pins evenly", () => {
    const p0 = pinPosition("W", 0, 2, box);
    const p1 = pinPosition("W", 1, 2, box);
    expect(p0.py).toBeLessThan(p1.py);
    expect(p0.px).toBe(p1.px);
  });

  it("returns label attrs with correct text-anchor for each side", () => {
    expect(pinPosition("W", 0, 1, box).labelAttrs["text-anchor"]).toBe("start");
    expect(pinPosition("E", 0, 1, box).labelAttrs["text-anchor"]).toBe("end");
    expect(pinPosition("N", 0, 1, box).labelAttrs["text-anchor"]).toBe("start");
    expect(pinPosition("S", 0, 1, box).labelAttrs["text-anchor"]).toBe("start");
  });
});
