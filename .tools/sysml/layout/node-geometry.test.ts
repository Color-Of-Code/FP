import { describe, expect, it } from "vitest";
import { boxOf, clearanceBounds } from "../lib/geometry.ts";
import { action, nodeFixture } from "../test-utils/graph-fixtures.ts";
import { geometryChanges, nodeGeometry, nodeGeometryCache, pinCaptionBounds } from "./node-geometry.ts";
import { pinPlacementForNode, pinTip } from "./pin-geometry.ts";
import { pathClearsBoxes } from "./routing.ts";

describe("occupied geometry", () => {
  it("keeps body and pin bounds separate on all four sides", () => {
    const node = action("a", {
      x: 100, y: 100, w: 80, h: 40,
      inPins: ["left", "top"], outPins: ["right", "bottom"],
      pinPlacements: {
        in: { left: { side: "LEFT", offset: 0 }, top: { side: "UP", offset: 0 } },
        out: { right: { side: "RIGHT", offset: 0 }, bottom: { side: "DOWN", offset: 0 } },
      },
    });

    const bounds = nodeGeometry(node).occupied;

    expect(bounds).toEqual([
      { x0: 60, y0: 80, x1: 140, y1: 120 },
      { x0: 56, y0: 96, x1: 64, y1: 104 },
      { x0: 96, y0: 76, x1: 104, y1: 84 },
      { x0: 136, y0: 96, x1: 144, y1: 104 },
      { x0: 96, y0: 116, x1: 104, y1: 124 },
    ]);
    expect(pathClearsBoxes([[142, 90], [142, 110]], bounds)).toBe(false);
    expect(pathClearsBoxes([[142, 80], [142, 90]], bounds)).toBe(true);
  });

  describe("caption geometry", () => {
    it("keeps the pin and wire tip fixed when its caption is hidden", () => {
      const node = action("a", {
        x: 100, y: 100, w: 80, h: 40, inPins: ["upper"],
        inPinSides: { upper: "UP" },
        pinLabels: { in: new Map([["upper", "abc"]]), out: new Map() },
      });
      const hiddenCaption = { ...node, hideInPinLabels: true };
      const placement = pinPlacementForNode(node, "in", "upper");
      const hiddenPlacement = pinPlacementForNode(hiddenCaption, "in", "upper");

      expect(placement).toEqual({ side: "UP", offset: 0 });
      expect(hiddenPlacement).toEqual(placement);
      if (!placement || !hiddenPlacement) throw new Error("Expected the input pin placement");

      const visible = nodeGeometry(node);
      const hidden = nodeGeometry(hiddenCaption);
      expect(visible.pins[0]?.box).toEqual({ x: 100, y: 80, w: 8, h: 8 });
      expect(visible.pins[0]?.caption?.bounds).toEqual({ x0: 108, y0: 66, x1: 122, y1: 76 });
      expect(visible.visible).toContainEqual({ x0: 108, y0: 66, x1: 122, y1: 76 });
      expect(hidden.visible).not.toContainEqual({ x0: 108, y0: 66, x1: 122, y1: 76 });
      expect(hidden.pins[0]?.box).toEqual(visible.pins[0]?.box);
      expect(pinTip(node, placement)).toEqual([100, 76]);
      expect(pinTip(hiddenCaption, hiddenPlacement)).toEqual([100, 76]);
    });

    it("uses caption positions, visible labels, and measured text width", () => {
      const node = action("a", {
        x: 100, y: 100, w: 80, h: 40, inPins: ["hidden"], outPins: ["top", "bottom"],
        hideInPinLabels: true,
        pinLabels: { in: new Map(), out: new Map([["top", "abc"], ["bottom", "de"]]) },
        pinPlacements: {
          in: { hidden: { side: "LEFT", offset: 0 } },
          out: { top: { side: "UP", offset: 0 }, bottom: { side: "DOWN", offset: 0 } },
        },
      });

      expect(nodeGeometry(node).captions).toEqual([
        { x0: 108, y0: 66, x1: 122, y1: 76 },
        { x0: 108, y0: 126, x1: 117, y1: 134 },
      ]);
    });

    it("uses the text anchor for left and right captions", () => {
      const node = action("a", {
        x: 100, y: 100, w: 80, h: 40, inPins: ["left"], outPins: ["right"],
        pinLabels: { in: new Map([["left", "abcd"]]), out: new Map([["right", "xy"]]) },
      });

      expect(nodeGeometry(node).captions).toEqual([
        { x0: 66, y0: 96, x1: 84, y1: 104 },
        { x0: 125, y0: 96, x1: 134, y1: 104 },
      ]);
    });
  });

  it("uses the rendered fallback for unplaced action pins and ignores non-action pin lists", () => {
    const node = action("a", { x: 100, y: 100, w: 80, h: 40, inPins: ["in"] });
    expect(nodeGeometry(node).occupied[1]).toEqual({ x0: 56, y0: 96, x1: 64, y1: 104 });
    expect(nodeGeometry(nodeFixture("o", { inPins: ["in"] })).occupied).toHaveLength(1);
  });

  it("adds clearance to each occupied part without filling the gaps between them", () => {
    const node = action("a", { x: 100, y: 100, w: 80, h: 40, outPins: ["out"] });
    const bounds = clearanceBounds(nodeGeometry(node).occupied, 2);

    expect(pathClearsBoxes([[145, 90], [145, 110]], bounds)).toBe(false);
    expect(pathClearsBoxes([[145, 80], [145, 90]], bounds)).toBe(true);
  });

  it("shares pin and caption geometry with the visible bounds", () => {
    const node = action("a", {
      x: 100, y: 100, w: 80, h: 40, inPins: ["same"], outPins: ["same", "empty"],
      inPinSides: { same: "UP" },
      pinLabels: { in: new Map([["same", "input"]]), out: new Map([["same", "output"], ["empty", ""]]) },
    });
    const geometry = nodeGeometry(node);

    expect(geometry.pins.map(pin => [pin.direction, pin.name, pin.caption?.placement.text])).toEqual([
      ["in", "same", "input"], ["out", "same", "output"], ["out", "empty", undefined],
    ]);
    expect(geometry.visible).toEqual([...geometry.occupied, ...geometry.captions]);
    expect(geometry.pins[0]?.caption?.bounds).toEqual(geometry.captions[0]);
  });

  it("reuses unchanged node geometry but computes replacements independently", () => {
    const node = action("a", { x: 100, y: 100, outPins: ["out"] });
    const geometryOf = nodeGeometryCache();
    const original = geometryOf(node);
    const moved = geometryOf({ ...node, x: 150 });

    expect(geometryOf(node)).toBe(original);
    expect(moved.pins[0]!.box.x - original.pins[0]!.box.x).toBe(50);
  });
});

it("centers measured caption bounds on a middle-aligned placement", () => {
  expect(pinCaptionBounds({
    text: "abc", origin: [100, 100], alignment: "middle", baseline: "middle",
  })).toEqual({ x0: 93, y0: 96, x1: 107, y1: 104 });
});

it("keeps end-aligned captions at their anchor and includes alphabetic descent", () => {
  expect(pinCaptionBounds({
    text: "abc", origin: [100, 100], alignment: "end", baseline: "alphabetic",
  })).toEqual({ x0: 86, y0: 92, x1: 100, y1: 102 });
});

describe("geometry changes", () => {
  const node = action("a", {
    x: 100, y: 100, w: 80, h: 40, inPins: ["same"], outPins: ["same"],
    pinPlacements: {
      in: { same: { side: "LEFT", offset: -10 } },
      out: { same: { side: "RIGHT", offset: 0 } },
    },
    pinLabels: { in: new Map([["same", "input"]]), out: new Map([["same", "output"]]) },
  });

  it("reports no changes for equivalent geometry", () => {
    expect(geometryChanges(nodeGeometry(node), nodeGeometry({ ...node }))).toEqual({
      bodyChanged: false, changedPins: [], changedBounds: [],
    });
  });

  it("matches pins by direction and name and reports a moved pin and its caption", () => {
    const previous = nodeGeometry(node);
    const reordered = { ...previous, pins: [...previous.pins].reverse() };
    const moved = {
      ...node,
      pinPlacements: { ...node.pinPlacements!, in: { same: { side: "LEFT" as const, offset: 10 } } },
    };
    const proposed = nodeGeometry(moved);
    const pin = proposed.pins[0]!;
    const changes = geometryChanges(reordered, proposed);
    expect(changes).toEqual({
      bodyChanged: false,
      changedPins: [boxOf(pin.box), pin.caption!.bounds],
      changedBounds: [boxOf(pin.box), pin.caption!.bounds],
    });
  });

  it("reports changed or added captions but not removed captions", () => {
    const previous = nodeGeometry(node);
    const changed = nodeGeometry({
      ...node,
      pinLabels: { ...node.pinLabels!, in: new Map([["same", "longer input"]]) },
    });
    const hidden = nodeGeometry({
      ...node,
      pinLabels: { ...node.pinLabels!, in: new Map([["same", ""]]) },
    });
    expect(geometryChanges(previous, changed).changedPins).toEqual([changed.pins[0]!.caption!.bounds]);
    expect(geometryChanges(hidden, previous).changedPins).toEqual([previous.pins[0]!.caption!.bounds]);
    expect(geometryChanges(previous, hidden).changedPins).toEqual([]);
  });

  it("does not report a removed pin as a new obstacle", () => {
    const previous = nodeGeometry(node);
    const proposed = nodeGeometry({ ...node, inPins: [] });

    expect(geometryChanges(previous, proposed)).toEqual({
      bodyChanged: false,
      changedPins: [],
      changedBounds: [],
    });
  });

  it("includes the bounds and caption of a new pin", () => {
    const proposed = nodeGeometry({
      ...node,
      inPins: ["same", "new"],
      pinPlacements: {
        ...node.pinPlacements!,
        in: { ...node.pinPlacements!.in, new: { side: "LEFT", offset: 10 } },
      },
    });
    const pin = proposed.pins[1]!;
    expect(geometryChanges(nodeGeometry(node), proposed).changedPins)
      .toEqual([boxOf(pin.box), pin.caption!.bounds]);
  });

  it("checks all proposed visible bounds when the body changes", () => {
    const proposed = nodeGeometry({ ...node, h: 60 });
    const changes = geometryChanges(nodeGeometry(node), proposed);
    expect(changes).toEqual({
      bodyChanged: true, changedPins: [], changedBounds: proposed.visible,
    });
  });
});
