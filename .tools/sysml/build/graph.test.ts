import { describe, it, expect } from "vitest";
import { buildNoteNode } from "./graph.ts";

// ── buildNoteNode ─────────────────────────────────────────────────────────

describe("buildNoteNode", () => {
  it("creates a note GNode with correct dimensions", () => {
    const { node } = buildNoteNode(
      { id: "n1", text: "Hello", target: "a1" },
      {},
    );
    expect(node.id).toBe("n1");
    expect(node.kind).toBe("note");
    expect(node.label).toBe("Hello");
    expect(node.noteLines).toEqual(["Hello"]);
    expect(node.w).toBeGreaterThan(0);
    expect(node.h).toBeGreaterThan(0);
  });

  it("splits text on escaped newlines", () => {
    const { node } = buildNoteNode(
      { id: "n2", text: "Line1\\nLine2", target: "t" },
      {},
    );
    expect(node.noteLines).toEqual(["Line1", "Line2"]);
  });

  it("produces a note-attachment edge when target is set", () => {
    const { edge } = buildNoteNode(
      { id: "n3", text: "x", target: "t1" },
      {},
    );
    expect(edge).not.toBeNull();
    expect(edge!.from).toBe("n3");
    expect(edge!.to).toBe("t1");
    expect(edge!.isNoteAttachment).toBe(true);
    expect(edge!.isObjectFlow).toBe(false);
  });

  it("attaches tooltip from tooltips map", () => {
    const { node } = buildNoteNode(
      { id: "n4", text: "tip", target: "t" },
      { n4: "My tooltip" },
    );
    expect(node.tooltip).toBe("My tooltip");
  });
});

