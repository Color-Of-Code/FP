import { describe, expect, it } from "vitest";
import { PIN_SZ, type GNode, type PinPlacement, type Side } from "../types.ts";
import {
  clockwisePinIndexes,
  defaultPinSide,
  findPinAnchor,
  nodePinSlots,
  pinBox,
  pinCenter,
  pinCaptionPlacement,
  pinPlacementForNode,
  pinPlacementForSlot,
  pinSlots,
  pinTip,
  requiredPinHeight,
  type DirectedPinSlot,
  type TextPlacement,
} from "./pin-geometry.ts";
import { action } from "../test-utils/graph-fixtures.ts";
import { pinsAndSides } from "../model/graph.ts";
import { directedPinSlots } from "./pin-geometry.ts";
import { resizeHeight } from "../lib/geometry.ts";

const node = (extra: Partial<GNode> = {}): GNode =>
  action("n", { x: 100, y: 100, w: 80, h: 60, ...extra });

const geometryNode = { x: 100, y: 200, w: 80, h: 60 };
const pin = (side: Side, offset: number): PinPlacement => ({ side, offset });

it("keeps pin centers within clearance without shrinking the node", () => {
  const expandedHeight = requiredPinHeight(40, 100, [80, 125], 12);
  const unchangedHeight = requiredPinHeight(40, 100, [100], 12);
  expect(expandedHeight).toBe(74);
  expect(unchangedHeight).toBe(40);
});

it("resizes around the node center without shifting side pins vertically", () => {
  const n = node();
  const pins: readonly PinPlacement[] = [
    { side: "LEFT", offset: -20 },
    { side: "RIGHT", offset: 15 },
  ];
  const resized = resizeHeight(n, 100);
  const originalPinY = pins.map(pin => pinCenter(n, pin)[1]);
  const resizedPinY = pins.map(pin => pinCenter(resized, pin)[1]);

  expect(resized).toMatchObject({ x: n.x, y: n.y, w: n.w, h: 100 });
  expect(resizedPinY).toEqual(originalPinY);
  expect(n.h).toBe(60);
});

describe("pinsAndSides", () => {
  it("selects the matching pin array and side map", () => {
    const n = node({
      inPins: ["a"],
      outPins: ["b"],
      inPinSides: { a: "UP" },
      outPinSides: { b: "DOWN" },
    });
    const inputs = pinsAndSides(n, "in");
    const outputs = pinsAndSides(n, "out");
    expect(inputs).toEqual({
      pins: ["a"],
      sides: { a: "UP" },
    });
    expect(outputs).toEqual({
      pins: ["b"],
      sides: { b: "DOWN" },
    });
  });
});

describe("defaultPinSide", () => {
  it("puts in pins west and out pins east in LR layouts", () => {
    const sides = [defaultPinSide("in", "LR"), defaultPinSide("out", "LR")];
    expect(sides).toEqual(["LEFT", "RIGHT"]);
  });

  // In TB layouts ELK routes wires to the north and south sides, so the
  // pins have to be drawn there too (they used to stay on west / east).
  it("puts in pins north and out pins south in TB layouts", () => {
    const sides = [defaultPinSide("in", "TB"), defaultPinSide("out", "TB")];
    expect(sides).toEqual(["UP", "DOWN"]);
  });
});

describe("pinSlots", () => {
  it("numbers pins per side and counts the pins on each side", () => {
    const sides: Record<string, "LEFT" | "UP"> = { a: "LEFT", b: "UP", c: "LEFT" };
    const slots = pinSlots(["a", "b", "c"], p => sides[p]!);
    expect(slots).toEqual([
      { pin: "a", side: "LEFT", index: 0, total: 2 },
      { pin: "b", side: "UP", index: 0, total: 1 },
      { pin: "c", side: "LEFT", index: 1, total: 2 },
    ]);
  });
});

describe("clockwisePinIndexes", () => {
  it("orders all four sides clockwise and reverses lower and left slots", () => {
    const slots: readonly DirectedPinSlot[] = [
      { pin: "up0", side: "UP", index: 0, total: 2, direction: "in" },
      { pin: "up1", side: "UP", index: 1, total: 2, direction: "in" },
      { pin: "right0", side: "RIGHT", index: 0, total: 2, direction: "out" },
      { pin: "right1", side: "RIGHT", index: 1, total: 2, direction: "out" },
      { pin: "down0", side: "DOWN", index: 0, total: 2, direction: "in" },
      { pin: "down1", side: "DOWN", index: 1, total: 2, direction: "in" },
      { pin: "left0", side: "LEFT", index: 0, total: 2, direction: "out" },
      { pin: "left1", side: "LEFT", index: 1, total: 2, direction: "out" },
    ];

    expect(Object.fromEntries(clockwisePinIndexes(slots))).toEqual({
      "in:up0": 0,
      "in:up1": 1,
      "out:right0": 2,
      "out:right1": 3,
      "in:down1": 4,
      "in:down0": 5,
      "out:left1": 6,
      "out:left0": 7,
    });
  });

  it("keeps same-named input and output pins in stable declaration order", () => {
    const slots: readonly DirectedPinSlot[] = [
      { pin: "_", side: "UP", index: 0, total: 1, direction: "in" },
      { pin: "_", side: "UP", index: 0, total: 1, direction: "out" },
    ];

    expect(Object.fromEntries(clockwisePinIndexes(slots))).toEqual({
      "in:_": 0,
      "out:_": 1,
    });
  });
});

describe("pinCenter", () => {
  it("places an upper pin", () => {
    const center = pinCenter(geometryNode, pin("UP", -20));
    expect(center).toEqual([80, 170]);
  });

  it("places a lower pin", () => {
    const center = pinCenter(geometryNode, pin("DOWN", 20));
    expect(center).toEqual([120, 230]);
  });

  it("places a left pin", () => {
    const center = pinCenter(geometryNode, pin("LEFT", -20));
    expect(center).toEqual([60, 180]);
  });

  it("places a right pin", () => {
    const center = pinCenter(geometryNode, pin("RIGHT", 20));
    expect(center).toEqual([140, 220]);
  });
});

describe("pinBox", () => {
  it.each([
    pin("UP", -20),
    pin("DOWN", 20),
    pin("LEFT", -20),
    pin("RIGHT", 20),
  ])("builds a PIN_SZ square for a %s pin", placement => {
    const center = pinCenter(geometryNode, placement);
    const box = pinBox(geometryNode, placement);
    expect(box).toEqual({
      x: center[0], y: center[1], w: PIN_SZ, h: PIN_SZ,
    });
  });
});

describe("pinTip", () => {
  it("returns the upper pin's outward edge midpoint", () => {
    const tip = pinTip(geometryNode, pin("UP", -20));
    expect(tip).toEqual([80, 170 - PIN_SZ / 2]);
  });

  it("returns the lower pin's outward edge midpoint", () => {
    const tip = pinTip(geometryNode, pin("DOWN", 20));
    expect(tip).toEqual([120, 230 + PIN_SZ / 2]);
  });

  it("returns the left pin's outward edge midpoint", () => {
    const tip = pinTip(geometryNode, pin("LEFT", -20));
    expect(tip).toEqual([60 - PIN_SZ / 2, 180]);
  });

  it("returns the right pin's outward edge midpoint", () => {
    const tip = pinTip(geometryNode, pin("RIGHT", 20));
    expect(tip).toEqual([140 + PIN_SZ / 2, 220]);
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
    const slots = directedPinSlots(n, "LR");
    expect(slots).toEqual([
      { pin: "a", side: "LEFT", index: 0, total: 1, direction: "in" },
      { pin: "b", side: "RIGHT", index: 0, total: 1, direction: "in" },
      { pin: "c", side: "LEFT", index: 0, total: 1, direction: "out" },
    ]);
  });

  it("keeps same-named in and out pins apart", () => {
    const n = node({ inPins: ["_"], outPins: ["_"], inPinSides: { _: "UP" } });
    const inputSlots = nodePinSlots(n, "in");
    const outputSlots = nodePinSlots(n, "out");
    expect(inputSlots[0]!.side).toBe("UP");
    expect(outputSlots[0]!.side).toBe("RIGHT");
  });

  it("falls back to the layout direction's default side", () => {
    const n = node({ inPins: ["a"], outPins: ["b"] });
    const inputSlots = nodePinSlots(n, "in", "TB");
    const outputSlots = nodePinSlots(n, "out", "TB");
    expect(inputSlots[0]!.side).toBe("UP");
    expect(outputSlots[0]!.side).toBe("DOWN");
  });
});

describe("pinCaptionPlacement", () => {
  const cases: readonly (readonly [PinPlacement, Omit<TextPlacement, "text">])[] = [
    [{ side: "UP", offset: -20 }, { origin: [88, 164], alignment: "start", baseline: "alphabetic" }],
    [{ side: "DOWN", offset: 20 }, { origin: [128, 236], alignment: "start", baseline: "hanging" }],
    [{ side: "LEFT", offset: -20 }, { origin: [66, 180], alignment: "start", baseline: "middle" }],
    [{ side: "RIGHT", offset: 20 }, { origin: [134, 220], alignment: "end", baseline: "middle" }],
  ];
  it.each(cases)("preserves the %s label coordinates", (placement, expected) => {
    const caption = pinCaptionPlacement(pinBox(geometryNode, placement), placement.side, "caption");
    expect(caption).toEqual({ text: "caption", ...expected });
  });

  it("starts a left-side caption beyond a wider pin square's right edge", () => {
    const caption = pinCaptionPlacement(
      { x: 100, y: 200, w: 20, h: 8 },
      "LEFT",
      "caption",
    );

    expect(caption).toEqual({
      text: "caption",
      origin: [112, 200],
      alignment: "start",
      baseline: "middle",
    });
  });
});

describe("pinPlacementForNode", () => {
  it("uses the position layout recorded rather than recomputing it", () => {
    const n = node({
      inPins: ["a"],
      pinPlacements: { in: { a: { side: "LEFT", offset: -19 } }, out: {} },
    });
    const placement = pinPlacementForNode(n, "in", "a");
    expect(placement).toEqual({ side: "LEFT", offset: -19 });
  });

  it("keeps an unplaced input in slot two when its sibling has a recorded placement", () => {
    const n = node({
      inPins: ["a", "b"],
      pinPlacements: { in: { a: { side: "LEFT", offset: -19 } }, out: {} },
    });

    expect(directedPinSlots(n)).toEqual([
      { pin: "a", side: "LEFT", index: 0, total: 2, direction: "in" },
      { pin: "b", side: "LEFT", index: 1, total: 2, direction: "in" },
    ]);
    expect(pinPlacementForNode(n, "in", "b")).toEqual({ side: "LEFT", offset: 10 });
  });

  it("falls back to the evenly spaced slot", () => {
    const n = node({ inPins: ["a", "b"] });
    const first = pinPlacementForNode(n, "in", "a");
    const second = pinPlacementForNode(n, "in", "b");
    expect(first).toEqual({ side: "LEFT", offset: -10 });
    expect(second).toEqual({ side: "LEFT", offset: 10 });
  });

  it("uses the node's configured gap for fallback slots", () => {
    const n = node({ inPins: ["a", "b"], pinGap: 8 });
    const first = pinPlacementForNode(n, "in", "a");
    const second = pinPlacementForNode(n, "in", "b");
    expect(first?.offset).toBe(-8);
    expect(second?.offset).toBe(8);
  });

  it("is undefined for a pin the node does not have", () => {
    const placement = pinPlacementForNode(node(), "in", "missing");
    expect(placement).toBeUndefined();
  });
});

describe("findPinAnchor", () => {
  const pinnedNode = node({
    inPins: ["left", "up"], outPins: ["right", "down"],
    pinPlacements: {
      in:  { left: { side: "LEFT", offset: 0 }, up: { side: "UP", offset: 0 } },
      out: { right: { side: "RIGHT", offset: 0 }, down: { side: "DOWN", offset: 0 } },
    },
  });

  it("finds the left input's outer edge and outward direction", () => {
    const anchor = findPinAnchor(pinnedNode, "in", "left");
    expect(anchor).toEqual({ x: 56, y: 100, side: "LEFT", outward: [-1, 0] });
  });

  it("finds the upper input's outer edge and outward direction", () => {
    const anchor = findPinAnchor(pinnedNode, "in", "up");
    expect(anchor).toEqual({ x: 100, y: 66, side: "UP", outward: [0, -1] });
  });

  it("finds the right output's outer edge and outward direction", () => {
    const anchor = findPinAnchor(pinnedNode, "out", "right");
    expect(anchor).toEqual({ x: 144, y: 100, side: "RIGHT", outward: [1, 0] });
  });

  it("finds the lower output's outer edge and outward direction", () => {
    const anchor = findPinAnchor(pinnedNode, "out", "down");
    expect(anchor).toEqual({ x: 100, y: 134, side: "DOWN", outward: [0, 1] });
  });
});

describe("pinPlacementForSlot", () => {
  const nodeSize = { w: 80, h: 60 };

  const cases: readonly (readonly [Side, PinPlacement])[] = [
    ["UP", { side: "UP", offset: 0 }],
    ["DOWN", { side: "DOWN", offset: 0 }],
    ["LEFT", { side: "LEFT", offset: 0 }],
    ["RIGHT", { side: "RIGHT", offset: 0 }],
  ];
  it.each(cases)("centres a lone %s pin", (side, expected) => {
    const placement = pinPlacementForSlot(side, 0, 1, nodeSize);
    expect(placement).toEqual(expected);
  });

  it("distributes pins evenly and applies the configured gap", () => {
    const evenOffsets = [0, 1].map(index => pinPlacementForSlot("LEFT", index, 2, nodeSize).offset);
    const gappedOffsets = [0, 1].map(index => pinPlacementForSlot("LEFT", index, 2, nodeSize, 8).offset);
    expect(evenOffsets).toEqual([-10, 10]);
    expect(gappedOffsets).toEqual([-8, 8]);
  });

});
