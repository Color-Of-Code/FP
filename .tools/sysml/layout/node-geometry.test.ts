import { describe, expect, it } from "vitest";
import { action, nodeFixture } from "../test-utils/graph-fixtures.ts";
import { occupiedBounds } from "./node-geometry.ts";
import { pathClearsBoxes } from "./routing.ts";

describe("occupiedBounds", () => {
  it("keeps body and pin bounds separate on all four sides", () => {
    const node = action("a", {
      x: 100, y: 100, w: 80, h: 40,
      inPins: ["left", "top"], outPins: ["right", "bottom"],
      pinPlacements: {
        in: { left: { side: "LEFT", offset: 0 }, top: { side: "UP", offset: 0 } },
        out: { right: { side: "RIGHT", offset: 0 }, bottom: { side: "DOWN", offset: 0 } },
      },
    });
    const bounds = occupiedBounds(node);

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

  it("uses the rendered fallback for unplaced action pins and ignores non-action pin lists", () => {
    const node = action("a", { x: 100, y: 100, w: 80, h: 40, inPins: ["in"] });
    expect(occupiedBounds(node)[1]).toEqual({ x0: 56, y0: 96, x1: 64, y1: 104 });
    expect(occupiedBounds(nodeFixture("o", { inPins: ["in"] }))).toHaveLength(1);
  });
});
