import { describe, expect, it } from "vitest";
import { FRAME_TAB_H, FRAME_TAB_W } from "../types.ts";
import { tabGeometry } from "./frame.ts";

describe("tabGeometry", () => {
  it("sizes the tab to its label and builds the clipped corner", () => {
    const label = "«block» User";
    const tab = tabGeometry(label);

    expect(tab.width).toBe(label.length * 6.2 + 16);
    expect(tab.height).toBe(FRAME_TAB_H);
    expect(tab.path).toBe(
      `M0,0 L${tab.width},0 L${tab.width},${tab.height - 10} L${tab.width - 10},${tab.height} L0,${tab.height} Z`,
    );
  });

  it("caps long labels at the shared tab width", () => {
    const tab = tabGeometry("a".repeat(100));

    expect(tab.width).toBe(FRAME_TAB_W);
    expect(tab.path).toContain(`L${FRAME_TAB_W},0`);
  });
});
