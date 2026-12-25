import { describe, expect, it } from "vitest";
import { permits, pinConfiguration, pinIds, reverseDirection } from "./directions.ts";

describe("directed features", () => {
  it("permits inout for both directions", () => {
    expect(permits("inout", "in")).toBe(true);
    expect(permits("inout", "out")).toBe(true);
    expect(permits("in", "out")).toBe(false);
  });

  it("conjugates input and output directions", () => {
    expect(reverseDirection("in")).toBe("out");
    expect(reverseDirection("out")).toBe("in");
    expect(reverseDirection("inout")).toBe("inout");
  });

  it("builds input and output pins with inout labels on both sides", () => {
    const pins = [
      { id: "input", direction: "in" as const, label: "A" },
      { id: "both", direction: "inout" as const, label: "B" },
      { id: "output", direction: "out" as const, label: "C" },
    ];
    expect(pinIds(pins, "in")).toEqual(["input", "both"]);
    expect(pinIds(pins, "out")).toEqual(["both", "output"]);
    expect(pinConfiguration(pins)).toEqual({
      inPins: ["input", "both"],
      outPins: ["both", "output"],
      pinLabels: {
        in: new Map([["input", "A"], ["both", "B"]]),
        out: new Map([["both", "B"], ["output", "C"]]),
      },
    });
  });
});
