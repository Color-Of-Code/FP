import { describe, expect, it } from "vitest";
import { adjacentPairs, indexBy, requireAt } from "./fp.ts";

describe("adjacentPairs", () => {
  it("returns consecutive pairs", () => {
    expect(adjacentPairs([1, 2, 3])).toEqual([[1, 2], [2, 3]]);
  });

  it("returns no pairs for zero or one value", () => {
    expect(adjacentPairs([])).toEqual([]);
    expect(adjacentPairs([1])).toEqual([]);
  });
});

describe("collection helpers", () => {
  it("indexes items and reads known positions", () => {
    expect(indexBy([{ id: "a" }], item => item.id).get("a")).toEqual({ id: "a" });
    expect(requireAt(["a"], 0)).toBe("a");
  });

  it("rejects missing positions", () => {
    expect(() => requireAt([], 0)).toThrow(RangeError);
  });
});
