import { describe, expect, it } from "vitest";
import { freeIntervals, placeInFreeIntervals } from "./intervals.ts";

describe("freeIntervals", () => {
  it("returns gaps around overlapping occupied intervals", () => {
    expect(freeIntervals([0, 20], [[3, 8], [6, 12], [15, 18]])).toEqual([
      [0, 3], [12, 15], [18, 20],
    ]);
  });

  it("places closest to the preferred position in a sufficiently wide gap", () => {
    expect(placeInFreeIntervals([0, 20], [[5, 15]], 10, 2)).toBe(3);
    expect(placeInFreeIntervals([0, 20], [[5, 15]], 18, 2)).toBe(18);
  });

  it("places at the center of the widest sufficiently wide gap", () => {
    expect(placeInFreeIntervals([0, 20], [[5, 10]], 8, 2, "widest")).toBe(15);
  });
});
