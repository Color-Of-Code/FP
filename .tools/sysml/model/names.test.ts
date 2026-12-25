import { describe, expect, it } from "vitest";
import { resolveEndpoint } from "./names.ts";

describe("resolveEndpoint", () => {
  it("resolves a node without a feature", () => {
    expect(resolveEndpoint("node")).toEqual({
      node: "node",
      feature: undefined,
      remainder: [],
    });
  });

  it("resolves a node and feature", () => {
    expect(resolveEndpoint("node.value")).toEqual({
      node: "node",
      feature: "value",
      remainder: [],
    });
  });

  it("reports nested feature remainder", () => {
    expect(resolveEndpoint("node.value.extra")).toEqual({
      node: "node",
      feature: "value",
      remainder: ["extra"],
    });
  });

  it("preserves quoted dotted names", () => {
    expect(resolveEndpoint("'node.part'.value")).toEqual({
      node: "'node.part'",
      feature: "value",
      remainder: [],
    });
  });
});
