import { describe, it, expect } from "vitest";
import type { GEdge } from "../types.ts";
import { buildContext } from "./context.ts";
import type { LaneSpec } from "./types.ts";
import { action, controlFlow, noteAttachment } from "../test-utils/graph-fixtures.ts";

describe("buildContext", () => {
  it("indexes the first node by identity", () => {
    const a = action("a");
    const b = action("b");
    const ctx = buildContext([a, b], [], "LR", []);
    const indexed = ctx.nodeIndex.get("a");
    expect(indexed).toBe(a);
  });

  it("indexes the second node by identity", () => {
    const a = action("a");
    const b = action("b");
    const ctx = buildContext([a, b], [], "LR", []);
    const indexed = ctx.nodeIndex.get("b");
    expect(indexed).toBe(b);
  });

  const contextWithNote = () => {
    const edges: GEdge[] = [
      controlFlow("a", "b"),
      noteAttachment("c", "d"),
    ];
    return buildContext([], edges, "LR", []);
  };

  it("indexes outgoing control flow", () => {
    const ctx = contextWithNote();
    const outgoing = ctx.hasOutgoing.has("a");
    expect(outgoing).toBe(true);
  });

  it("indexes incoming control flow", () => {
    const ctx = contextWithNote();
    const incoming = ctx.hasIncoming.has("b");
    expect(incoming).toBe(true);
  });

  it("ignores outgoing note attachments", () => {
    const ctx = contextWithNote();
    const outgoing = ctx.hasOutgoing.has("c");
    expect(outgoing).toBe(false);
  });

  it("ignores incoming note attachments", () => {
    const ctx = contextWithNote();
    const incoming = ctx.hasIncoming.has("d");
    expect(incoming).toBe(false);
  });

  it("sets direction for LR layout", () => {
    const ctx = buildContext([], [], "LR", []);
    expect(ctx.direction).toBe("RIGHT");
  });

  it("sets direction for TB layout", () => {
    const ctx = buildContext([], [], "TB", []);
    expect(ctx.direction).toBe("DOWN");
  });

  const contextWithLanes = () => {
    const lanes: LaneSpec[] = [
      { id: "top", members: ["a", "b"] },
      { id: "bot", members: ["c"] },
    ];
    return buildContext([], [], "LR", lanes);
  };

  it("enables lanes", () => {
    const ctx = contextWithLanes();
    expect(ctx.useLanes).toBe(true);
  });

  it("indexes lane ranks by member", () => {
    const ctx = contextWithLanes();
    expect(ctx.laneRankOf).toEqual(new Map([["a", 0], ["b", 0], ["c", 1]]));
  });
});
