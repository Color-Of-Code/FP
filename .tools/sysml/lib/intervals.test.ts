import { describe, expect, it } from "vitest";
import { freeIntervals, placeInFreeIntervals } from "./intervals.ts";

describe("freeIntervals", () => {
  it("returns gaps around overlapping occupied intervals", () => {
    expect(freeIntervals([0, 20], [[3, 8], [6, 12], [15, 18]])).toEqual([
      [0, 3], [12, 15], [18, 20],
    ]);
  });

  it("can treat point obstacles as gap boundaries without changing the default", () => {
    expect(freeIntervals([0, 20], [[10, 10]])).toEqual([[0, 20]]);
    expect(freeIntervals([0, 20], [[10, 10]], { includePoints: true })).toEqual([[0, 10], [10, 20]]);
  });

  it("places closest to the preferred position in a sufficiently wide gap", () => {
    expect(placeInFreeIntervals([0, 20], [[5, 15]], 10, 2)).toBe(3);
    expect(placeInFreeIntervals([0, 20], [[5, 15]], 18, 2)).toBe(18);
  });

  it("places at the center of the widest sufficiently wide gap", () => {
    expect(placeInFreeIntervals([0, 20], [[5, 10]], 8, 2, "widest")).toBe(15);
  });

  it("chooses the closest gap midpoint rather than its closest admissible position", () => {
    const occupied = [[70, 120]] as const;
    expect(placeInFreeIntervals([0, 200], occupied, 100, 6, "closest-midpoint")).toBe(160);
    expect(placeInFreeIntervals([0, 200], occupied, 100, 6)).toBe(126);
  });

  it("keeps the first gap when candidates or gap widths tie", () => {
    const occupied = [[8, 12]] as const;
    expect(placeInFreeIntervals([0, 20], occupied, 10, 2, "closest-midpoint")).toBe(4);
    expect(placeInFreeIntervals([0, 20], occupied, 10, 2, "widest")).toBe(4);
    expect(placeInFreeIntervals([0, 20], occupied, 10, 2)).toBe(6);
  });
});
