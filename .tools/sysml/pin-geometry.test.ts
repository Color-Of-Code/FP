import { describe, expect, it } from "vitest";
import { PIN_SZ, type GNode } from "./types.ts";
import {
  defaultPinSide,
  findPinAnchor,
  nodePinSlots,
  pinLabelAttrs,
  pinPosition,
  pinRect,
  pinSlots,
} from "./layout/pin-geometry.ts";

const node = (extra: Partial<GNode> = {}): GNode => ({
  id: "n", label: "n", kind: "action", isHof: false,
  x: 100, y: 100, w: 80, h: 60,
  inPins: [], outPins: [],
  ...extra,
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
