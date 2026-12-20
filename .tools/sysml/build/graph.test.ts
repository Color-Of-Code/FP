import { describe, it, expect } from "vitest";
import type { ActivityDef, DiagramMeta, LaneBlock, PartDef } from "../model/ast.ts";
import { buildActivityGraph } from "./activity.ts";
import { buildIbdGraph } from "./ibd.ts";
import { buildNoteNode } from "./graph.ts";

const lane = (memberOrders?: number[]): LaneBlock => ({
  kind: "lane",
  id: "lane",
  label: "Lane",
  members: ["first", "second"],
  ...(memberOrders === undefined ? {} : { memberOrders }),
});

const diagram = (diagType: DiagramMeta["diagType"], alignLaneColumns: boolean): DiagramMeta => ({
  diagType,
  shows: {},
  tooltips: {},
  alignLaneColumns,
});

const buildActivityLanes = (alignLaneColumns: boolean, memberOrders?: number[]) => {
  const activity: ActivityDef = {
    kind: "activityDef",
    name: "Example",
    actions: [],
    objects: [],
    decisions: [],
    merges: [],
    flows: [],
    successions: [],
    notes: [],
    lanes: [lane(memberOrders)],
    shows: {},
    tooltips: {},
  };
  return buildActivityGraph(activity, diagram("activity", alignLaneColumns), new Map()).lanes;
};

const buildIbdLanes = (alignLaneColumns: boolean, memberOrders?: number[]) => {
  const partDef: PartDef = {
    kind: "partDef",
    name: "Example",
    parts: [],
    ports: [],
    connections: [],
    notes: [],
    lanes: [lane(memberOrders)],
    shows: {},
    tooltips: {},
  };
  return buildIbdGraph(partDef, diagram("ibd", alignLaneColumns)).lanes;
};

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
    expect(edge!.kind).toBe("noteAttachment");
  });

  it("attaches tooltip from tooltips map", () => {
    const { node } = buildNoteNode(
      { id: "n4", text: "tip", target: "t" },
      { n4: "My tooltip" },
    );
    expect(node.tooltip).toBe("My tooltip");
  });
});

const testLaneAlignment = (kind: string, buildLanes: typeof buildActivityLanes): void => {
  describe(`${kind} lane alignment`, () => {
    it("omits column orders when alignment is disabled", () => {
      expect(buildLanes(false)[0]?.memberOrders).toBeUndefined();
    });

    it("preserves explicit gaps and derives member positions when orders are absent", () => {
      expect(buildLanes(true, [0, 2])[0]?.memberOrders).toEqual([0, 2]);
      expect(buildLanes(true)[0]?.memberOrders).toEqual([0, 1]);
    });
  });
};

testLaneAlignment("activity", buildActivityLanes);
testLaneAlignment("IBD", buildIbdLanes);

