import { describe, expect, it } from "vitest";
import { PIN_SZ, type GNode } from "../types.ts";
import {
  defaultPinSide,
  findPinAnchor,
  nodePinSlots,
  pinBox,
  pinBoxFromPlacement,
  pinCenter,
  pinLabelAttrs,
  pinPlacementFromElk,
  pinPosition,
  pinRect,
  pinSlots,
  pinTip,
  repositionPins,
  requiredPinHeight,
} from "./pin-geometry.ts";
import { action } from "../test-utils/graph-fixtures.ts";
import { pinsAndSides } from "../model/graph.ts";
import { directedPinSlots } from "./pin-geometry.ts";
import { anchor } from "../lib/geometry.ts";

const node = (extra: Partial<GNode> = {}): GNode =>
  action("n", { x: 100, y: 100, w: 80, h: 60, ...extra });

it("keeps pin centers within clearance without shrinking the node", () => {
  expect(requiredPinHeight(40, 100, [80, 125], 12)).toBe(74);
  expect(requiredPinHeight(40, 100, [100], 12)).toBe(40);
});

it("shifts existing pins and applies explicit positions without mutating them", () => {
  const pins = { a: { side: "LEFT" as const, offset: 5 }, b: { side: "RIGHT" as const, offset: 15 } };
  expect(repositionPins(pins, 10, new Map([["a", 0]]))).toEqual({
    a: { side: "LEFT", offset: 0 },
    b: { side: "RIGHT", offset: 25 },
  });
  expect(pins.a.offset).toBe(5);
  expect(pins.b.offset).toBe(15);
});

describe("pinsAndSides", () => {
  it("selects the matching pin array and side map", () => {
    const n = node({
      inPins: ["a"],
      outPins: ["b"],
      inPinSides: { a: "UP" },
      outPinSides: { b: "DOWN" },
    });
    expect(pinsAndSides(n, "in")).toEqual({
      pins: ["a"],
      sides: { a: "UP" },
    });
    expect(pinsAndSides(n, "out")).toEqual({
      pins: ["b"],
      sides: { b: "DOWN" },
    });
  });
});

describe("defaultPinSide", () => {
  it("puts in pins west and out pins east in LR layouts", () => {
    expect([defaultPinSide("in", "LR"), defaultPinSide("out", "LR")]).toEqual(["LEFT", "RIGHT"]);
  });

  // In TB layouts ELK routes wires to the north and south sides, so the
  // pins have to be drawn there too (they used to stay on west / east).
  it("puts in pins north and out pins south in TB layouts", () => {
    expect([defaultPinSide("in", "TB"), defaultPinSide("out", "TB")]).toEqual(["UP", "DOWN"]);
  });
});

describe("pinSlots", () => {
  it("numbers pins per side and counts the pins on each side", () => {
    const sides: Record<string, "LEFT" | "UP"> = { a: "LEFT", b: "UP", c: "LEFT" };
    expect(pinSlots(["a", "b", "c"], p => sides[p]!)).toEqual([
      { pin: "a", side: "LEFT", index: 0, total: 2 },
      { pin: "b", side: "UP", index: 0, total: 1 },
      { pin: "c", side: "LEFT", index: 1, total: 2 },
    ]);
  });
});

describe("pinPlacementFromElk", () => {
  const nodeSize = { w: 80, h: 60 };
  const centeredNode = { x: 0, y: 0, ...nodeSize };

  it.each([
    [{ side: "UP", x: 16, y: -4 }, { side: "UP", offset: -20 }, [-20, -30]],
    [{ side: "DOWN", x: 56, y: 56 }, { side: "DOWN", offset: 20 }, [20, 30]],
    [{ side: "LEFT", x: -4, y: 6 }, { side: "LEFT", offset: -20 }, [-40, -20]],
    [{ side: "RIGHT", x: 76, y: 46 }, { side: "RIGHT", offset: 20 }, [40, 20]],
  ] as const)("round-trips an ELK pin corner into a center-relative placement", (pin, expected, center) => {
    const placement = pinPlacementFromElk(pin, nodeSize);
    expect(placement).toEqual(expected);
    expect(anchor(centeredNode, placement.side, placement.offset)).toEqual(center);
    expect(pinBoxFromPlacement(placement, nodeSize)).toEqual(pin);
  });
});

describe("pinCenter", () => {
  const node = { x: 100, y: 200, w: 80, h: 60 };

  it.each([
    [{ side: "UP", offset: -20 }, [80, 170]],
    [{ side: "DOWN", offset: 20 }, [120, 230]],
    [{ side: "LEFT", offset: -20 }, [60, 180]],
    [{ side: "RIGHT", offset: 20 }, [140, 220]],
  ] as const)("places a %s pin center", (placement, expected) => {
    expect(pinCenter(node, placement)).toEqual(expected);
  });
});

describe("pinBox", () => {
  const node = { x: 100, y: 200, w: 80, h: 60 };

  it.each([
    { side: "UP", offset: -20 },
    { side: "DOWN", offset: 20 },
    { side: "LEFT", offset: -20 },
    { side: "RIGHT", offset: 20 },
  ] as const)("builds a PIN_SZ square for a %s pin", placement => {
    const center = pinCenter(node, placement);
    expect(pinBox(node, placement)).toEqual({
      x: center[0], y: center[1], w: PIN_SZ, h: PIN_SZ,
    });
  });
});

describe("pinTip", () => {
  const node = { x: 100, y: 200, w: 80, h: 60 };

  it.each([
    [{ side: "UP", offset: -20 }, [80, 170 - PIN_SZ / 2]],
    [{ side: "DOWN", offset: 20 }, [120, 230 + PIN_SZ / 2]],
    [{ side: "LEFT", offset: -20 }, [60 - PIN_SZ / 2, 180]],
    [{ side: "RIGHT", offset: 20 }, [140 + PIN_SZ / 2, 220]],
  ] as const)("returns the outward edge midpoint for a %s pin", (placement, expected) => {
    expect(pinTip(node, placement)).toEqual(expected);
  });
});

describe("nodePinSlots", () => {
  it("combines directed pins once and numbers sides independently", () => {
    const n = node({
      inPins: ["a", "b"],
      outPins: ["c"],
      inPinSides: { a: "LEFT", b: "RIGHT" },
      outPinSides: { c: "LEFT" },
    });
    expect(directedPinSlots(n, "LR")).toEqual([
      { pin: "a", side: "LEFT", index: 0, total: 1, direction: "in" },
      { pin: "b", side: "RIGHT", index: 0, total: 1, direction: "in" },
      { pin: "c", side: "LEFT", index: 0, total: 1, direction: "out" },
    ]);
  });

  it("keeps same-named in and out pins apart", () => {
    const n = node({ inPins: ["_"], outPins: ["_"], inPinSides: { _: "UP" } });
    expect(nodePinSlots(n, "in")[0]!.side).toBe("UP");
    expect(nodePinSlots(n, "out")[0]!.side).toBe("RIGHT");
  });

  it("falls back to the layout direction's default side", () => {
    const n = node({ inPins: ["a"], outPins: ["b"] });
    expect(nodePinSlots(n, "in", "TB")[0]!.side).toBe("UP");
    expect(nodePinSlots(n, "out", "TB")[0]!.side).toBe("DOWN");
  });
});

describe("pinLabelAttrs", () => {
  it("anchors the label to the pin it belongs to", () => {
    expect(pinLabelAttrs("LEFT", 10, 20)).toMatchObject({ x: 10 + PIN_SZ + 2, y: 20 + PIN_SZ / 2, "text-anchor": "start" });
    expect(pinLabelAttrs("RIGHT", 10, 20)).toMatchObject({ x: 10 - 2, "text-anchor": "end" });
  });

  it.each(["UP", "DOWN"] as const)(
    "keeps the %s caption to the side of a vertical wire approach", side => {
      const { x, "text-anchor": anchor } = pinLabelAttrs(side, 10, 20);
      expect(x).toBeGreaterThan(10 + PIN_SZ);
      expect(anchor).toBe("start");
    },
  );

  it("agrees with pinPosition", () => {
    const { px, py, labelAttrs } = pinPosition("LEFT", 0, 2, { x: 100, y: 100, w: 80, h: 60 });
    expect(labelAttrs).toEqual(pinLabelAttrs("LEFT", px, py));
  });
});

describe("pinRect", () => {
  it("uses the position layout recorded rather than recomputing it", () => {
    const n = node({
      inPins: ["a"],
      pinPlacements: { in: { a: { side: "LEFT", offset: -19 } }, out: {} },
    });
    expect(pinRect(n, "in", "a")).toEqual({ side: "LEFT", px: 100 - 40 - 4, py: 100 - 30 + 7 });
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
    pinPlacements: {
      in:  { w: { side: "LEFT", offset: 0 }, n: { side: "UP", offset: 0 } },
      out: { e: { side: "RIGHT", offset: 0 }, s: { side: "DOWN", offset: 0 } },
    },
  });

  it("returns the midpoint of the pin's outer edge and the direction away from the node", () => {
    expect(findPinAnchor(n, "in", "w")).toEqual({ x: 56, y: 100, side: "LEFT", outward: [-1, 0] });
    expect(findPinAnchor(n, "in", "n")).toEqual({ x: 100, y: 66, side: "UP", outward: [0, -1] });
    expect(findPinAnchor(n, "out", "e")).toEqual({ x: 144, y: 100, side: "RIGHT", outward: [1, 0] });
    expect(findPinAnchor(n, "out", "s")).toEqual({ x: 100, y: 134, side: "DOWN", outward: [0, 1] });
  });
});

describe("pinPosition", () => {
  const box = { x: 100, y: 100, w: 80, h: 60 };

  it("places a W pin on the left edge", () => {
    const { px, py } = pinPosition("LEFT", 0, 1, box);
    expect(px).toBe(100 - 80 / 2 - 4);
    expect(py).toBe(100 - 60 / 2 + (60 / 2) * 1 - 4);
  });

  it("places an E pin on the right edge", () => {
    const { px } = pinPosition("RIGHT", 0, 1, box);
    expect(px).toBe(100 + 80 / 2 - 4);
  });

  it("places a N pin on the top edge", () => {
    const { py } = pinPosition("UP", 0, 1, box);
    expect(py).toBe(100 - 60 / 2 - 4);
  });

  it("places a S pin on the bottom edge", () => {
    const { py } = pinPosition("DOWN", 0, 1, box);
    expect(py).toBe(100 + 60 / 2 - 4);
  });

  it("distributes two W pins evenly", () => {
    const p0 = pinPosition("LEFT", 0, 2, box);
    const p1 = pinPosition("LEFT", 1, 2, box);
    expect(p0.py).toBeLessThan(p1.py);
    expect(p0.px).toBe(p1.px);
  });

  it("returns label attrs with correct text-anchor for each side", () => {
    expect(pinLabelAttrs("UP", 0, 0)["text-anchor"]).toBe("start");
    expect(pinLabelAttrs("DOWN", 0, 0)["text-anchor"]).toBe("start");
    expect(pinLabelAttrs("LEFT", 0, 0)["text-anchor"]).toBe("start");
    expect(pinLabelAttrs("RIGHT", 0, 0)["text-anchor"]).toBe("end");
  });
});
