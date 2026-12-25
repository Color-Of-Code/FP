import { describe, expect, it } from "vitest";
import { action, controlFlow, nodeFixture, objectFlow } from "./graph-fixtures.ts";

describe("graph fixtures", () => {
  it("creates typed nodes and edges", () => {
    expect(nodeFixture("source")).toMatchObject({
      id: "source", kind: "object", inPins: [], outPins: [],
    });
    expect(action("add", { inPins: ["a", "b"] })).toMatchObject({
      id: "add", kind: "action", inPins: ["a", "b"],
    });
    expect(objectFlow("source", "add", { dstPin: "a" })).toMatchObject({
      kind: "objectFlow", from: "source", to: "add", dstPin: "a",
    });
    expect(controlFlow("start", "finish")).toMatchObject({
      kind: "controlFlow", from: "start", to: "finish",
    });
  });
});
