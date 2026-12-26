import { describe, it, expect } from "vitest";
import type {
  ControlFlowEdge, GNode, GEdge, NoteAttachmentEdge, ObjectFlowEdge, PinPlacement, Side,
} from "./types.ts";
import { ARROW_APPROACH } from "./types.ts";
import { requireAt } from "./lib/fp.ts";
import { boxOf, overlap, segmentBox } from "./lib/geometry.ts";
import { buildContext } from "./layout/context.ts";
import { snapDecisionMergeEdges, straightenLaneEdges } from "./layout/edge-paths.ts";
import { nodeGeometry } from "./layout/node-geometry.ts";
import { pathClearsBoxes } from "./layout/routing.ts";
import {
  actionChild, actionIncidentEdges, applyElkPositions, blockChild, buildRootLayoutOptions, controlChild,
  controlNodePorts, elkChild, elkEndpointIds, extractRoutedEdges, fromElkNodePosition,
  fromElkPinPosition, localBox, parallelComponents, runElk, toElkPinPosition,
} from "./layout/elk.ts";
import { adjustLanePositions, computeCanvasAndLanes, verticalLaneLayout } from "./layout/lanes.ts";
import type { EdgePolyline, LaneSpec } from "./layout/types.ts";
import { action, controlFlow, objectFlow } from "./test-utils/graph-fixtures.ts";

// ── Helpers ─────────────────────────────────────────────────────────────────

function makeNode(overrides: Partial<GNode> & { id: string }): GNode {
  return action(overrides.id, overrides);
}

function makeEdge(overrides: Partial<ControlFlowEdge> & { from: string; to: string }): ControlFlowEdge {
  return controlFlow(overrides.from, overrides.to, overrides);
}

function makeObjectEdge(overrides: Partial<ObjectFlowEdge> & { from: string; to: string }): ObjectFlowEdge {
  return objectFlow(overrides.from, overrides.to, overrides);
}

function makeNoteAttachmentEdge(from: string, to: string): NoteAttachmentEdge {
  return { kind: "noteAttachment", from, to };
}

// ── buildContext ────────────────────────────────────────────────────────────

describe("ELK coordinate conversions", () => {
  const size = { w: 137, h: 83 };
  const sides: readonly Side[] = ["UP", "RIGHT", "DOWN", "LEFT"];
  const offsets = [-31.5, -4, 0, 12.25, 44];
  const placements: readonly PinPlacement[] = sides.flatMap(side =>
    offsets.map(offset => ({ side, offset })),
  );

  it.each(placements)("round-trips $side pin offset $offset", placement => {
    const position = toElkPinPosition(size, placement);
    const restored = fromElkPinPosition(size, placement.side, position);
    expect(restored.side).toBe(placement.side);
    expect(restored.offset).toBeCloseTo(placement.offset, 10);
  });

  it("uses a local box centered on the ELK child origin", () => {
    expect(localBox(size)).toEqual({ x: size.w / 2, y: size.h / 2, ...size });
  });

  it("converts ELK node top-left coordinates to center coordinates", () => {
    expect(fromElkNodePosition(size, { x: 12.5, y: 30 })).toEqual({
      x: 12.5 + size.w / 2,
      y: 30 + size.h / 2,
    });
  });
});

describe("elkEndpointIds", () => {
  const index = 2;
  const source = makeNode({ id: "source", outPins: ["out"] });
  const target = makeNode({ id: "target", inPins: ["in"] });
  const objectEdge = makeObjectEdge({
    from: source.id, to: target.id, srcPin: "out", dstPin: "in",
  });
  const ports = (
    controlSources: ReadonlyMap<number, string> = new Map(),
    controlTargets: ReadonlyMap<number, string> = new Map(),
    objectSources: ReadonlyMap<number, string> = new Map(),
  ) => ({ controlSources, controlTargets, objectSources });

  it("prefers assigned control ports over object ports and action pins", () => {
    const endpoints = elkEndpointIds({
      edge: objectEdge,
      index,
      source,
      target,
      ports: ports(
        new Map([[index, "control-source"]]),
        new Map([[index, "control-target"]]),
        new Map([[index, "object-source"]]),
      ),
    });

    expect(endpoints).toEqual(["control-source", "control-target"]);
  });

  it("uses an object source assignment before an action output pin", () => {
    const endpoints = elkEndpointIds({
      edge: objectEdge,
      index,
      source,
      target,
      ports: ports(new Map(), new Map(), new Map([[index, "object-source"]])),
    });

    expect(endpoints).toEqual(["object-source", "target__in__in"]);
  });

  it("falls back through action and control ports to node IDs", () => {
    expect(elkEndpointIds({
      edge: objectEdge,
      index,
      source,
      target,
      ports: ports(),
    })).toEqual(["source__out__out", "target__in__in"]);

    const controlEdge = makeEdge({ from: source.id, to: target.id });
    expect(elkEndpointIds({
      edge: controlEdge,
      index,
      source,
      target,
      ports: ports(),
    })).toEqual(["source__ctl2", "target__ctl2"]);

    const sourceObject = makeNode({ id: "source-object", kind: "object" });
    const targetObject = makeNode({ id: "target-object", kind: "object" });
    const unpinnedEdge = makeObjectEdge({ from: sourceObject.id, to: targetObject.id });
    expect(elkEndpointIds({
      edge: unpinnedEdge,
      index,
      source: sourceObject,
      target: targetObject,
      ports: ports(),
    })).toEqual([sourceObject.id, targetObject.id]);
  });
});

describe("ELK child constructors", () => {
  it("constructs control children with fixed positions", () => {
    const decision = makeNode({ id: "decision", kind: "decision", w: 80, h: 40 });
    const port = { id: "decision-port", width: 0, height: 0 };
    expect(controlChild(decision, [port])).toEqual({
      id: "decision",
      width: 80,
      height: 40,
      ports: [port],
      layoutOptions: { "portConstraints": "FIXED_POS" },
    });
  });

  it("constructs object and action children through elkChild", () => {
    const object = makeNode({ id: "object", kind: "object", w: 70, h: 30 });
    const actionNode = makeNode({ id: "action", inPins: ["x"], outPins: ["r"], w: 90, h: 50 });
    const ctx = buildContext([object, actionNode], [], "LR", []);

    expect(elkChild(object, [], ctx, new Map(), new Map(), {
      input: "LEFT", output: "RIGHT", previousLane: "UP", nextLane: "DOWN",
    }).layoutOptions).toBeUndefined();
    expect(actionChild(actionNode, [], ctx, {
      input: "LEFT", output: "RIGHT", previousLane: "UP", nextLane: "DOWN",
    }).ports).toHaveLength(2);
  });

  it("adds fixed object ports and lane constraints to block children", () => {
    const object = makeNode({ id: "object", kind: "object", w: 70, h: 30 });
    const ctx = buildContext([object], [], "LR", []);
    const child = blockChild(object, ctx, [
      { portId: "object__obj__DOWN", side: "DOWN" },
    ]);

    expect(child.ports).toEqual([{
      id: "object__obj__DOWN",
      width: 1,
      height: 1,
      layoutOptions: { "port.side": "SOUTH" },
    }]);
  });
});

describe("actionIncidentEdges", () => {
  it("deduplicates a self-loop and preserves edge-index ordering", () => {
    const edges: GEdge[] = [
      makeEdge({ from: "other", to: "act" }),
      makeEdge({ from: "act", to: "act" }),
      makeEdge({ from: "act", to: "other" }),
    ];
    const ctx = buildContext([
      makeNode({ id: "act" }),
      makeNode({ id: "other" }),
    ], edges, "LR", []);

    expect(actionIncidentEdges("act", ctx)).toEqual({
      dataIn: false,
      dataOut: false,
      controlIndexes: [0, 1, 2],
    });
  });

  it("detects object flow through the incoming and outgoing indexes", () => {
    const edges: GEdge[] = [
      makeObjectEdge({ from: "source", to: "act", dstPin: "x" }),
      makeObjectEdge({ from: "act", to: "sink", srcPin: "r" }),
    ];
    const ctx = buildContext([
      makeNode({ id: "act", inPins: ["x"], outPins: ["r"] }),
      makeNode({ id: "source", kind: "object" }),
      makeNode({ id: "sink", kind: "object" }),
    ], edges, "LR", []);

    expect(actionIncidentEdges("act", ctx)).toEqual({
      dataIn: true,
      dataOut: true,
      controlIndexes: [],
    });
  });
});

describe("controlNodePorts", () => {
  it("assigns several merge inputs to one physical port", () => {
    const merge = makeNode({ id: "merge", kind: "merge" });
    const incoming = [
      { edge: makeObjectEdge({ from: "a", to: "merge" }), index: 3 },
      { edge: makeObjectEdge({ from: "b", to: "merge" }), index: 7 },
    ];
    const result = controlNodePorts(
      merge, incoming, [], new Set(["merge"]), "LEFT", "RIGHT", "UP",
    );

    expect(result.ports.map(port => port.id)).toEqual(["merge__d__in__0"]);
    expect(result.targetPorts).toEqual(new Map([
      [3, "merge__d__in__0"],
      [7, "merge__d__in__0"],
    ]));
  });

  it("keeps decision output side and port assignment consistent", () => {
    const decision = makeNode({ id: "decision", kind: "decision" });
    const outgoing = [
      { edge: makeObjectEdge({ from: "decision", to: "merge" }), index: 4 },
      { edge: makeObjectEdge({ from: "decision", to: "object" }), index: 9 },
    ];
    const result = controlNodePorts(
      decision, [], outgoing, new Set(["merge"]), "LEFT", "RIGHT", "UP",
    );

    expect(result.ports.map(port => port.id)).toEqual([
      "decision__d__outAlt__0",
      "decision__d__outFwd__1",
    ]);
    expect(result.ports.map(port => port.layoutOptions?.["port.side"])).toEqual(["NORTH", "EAST"]);
    expect(result.sourcePorts).toEqual(new Map([
      [4, "decision__d__outAlt__0"],
      [9, "decision__d__outFwd__1"],
    ]));
  });
});

describe("buildRootLayoutOptions", () => {
  it("reserves edge clearance between layers", () => {
    const opts = buildRootLayoutOptions("RIGHT", false);
    expect(opts["elk.layered.spacing.edgeNodeBetweenLayers"]).toBe("24");
  });

  it("uses the requested direction", () => {
    const opts = buildRootLayoutOptions("RIGHT", false);
    expect(opts["elk.direction"]).toBe("RIGHT");
  });

  it("keeps edge clearance with lanes", () => {
    const opts = buildRootLayoutOptions("RIGHT", true);
    expect(opts["elk.layered.spacing.edgeNodeBetweenLayers"]).toBe("24");
  });

  it("uses interactive node placement with lanes", () => {
    const opts = buildRootLayoutOptions("RIGHT", true);
    expect(opts["elk.layered.nodePlacement.strategy"]).toBe("INTERACTIVE");
  });

  it("does not merge edges with lanes", () => {
    const opts = buildRootLayoutOptions("RIGHT", true);
    expect(opts["elk.layered.mergeEdges"]).toBe("false");
  });

  it("lists options alphabetically", () => {
    const keys = Object.keys(buildRootLayoutOptions("RIGHT", false));
    expect(keys).toEqual([...keys].sort());
  });
});

describe("parallelComponents", () => {
  const nodesOf = (ids: string) => ids.split(" ").map(id => makeNode({ id }));
  const chain = (ids: string) => ids.split(" ").slice(1)
    .map((to, i) => makeEdge({ from: requireAt(ids.split(" "), i), to }));

  it("joins chains of similar depth so they share layers", () => {
    const parallel = parallelComponents(nodesOf("a b c x y"), [...chain("a b c"), ...chain("x y")]);
    expect(parallel).toBe(true);
  });

  it("keeps components separate when a node is isolated", () => {
    const parallel = parallelComponents(nodesOf("a b c x y z"), [...chain("a b c"), ...chain("x y")]);
    expect(parallel).toBe(false);
  });

  it("keeps components separate when chain depths differ", () => {
    const parallel = parallelComponents(nodesOf("a b c d x y"), [...chain("a b c d"), ...chain("x y")]);
    expect(parallel).toBe(false);
  });

  it("joins disjoint cycles of equal size", () => {
    const nodes = nodesOf("a b x y");
    const edges = [
      makeEdge({ from: "a", to: "b" }),
      makeEdge({ from: "b", to: "a" }),
      makeEdge({ from: "x", to: "y" }),
      makeEdge({ from: "y", to: "x" }),
    ];

    expect(parallelComponents(nodes, edges)).toBe(true);
  });

  it("treats a self-loop as isolated when finding components", () => {
    const nodes = nodesOf("a b x");
    const edges = [
      makeEdge({ from: "a", to: "b" }),
      makeEdge({ from: "b", to: "a" }),
      makeEdge({ from: "x", to: "x" }),
    ];

    expect(parallelComponents(nodes, edges)).toBe(false);
  });
});

describe("buildContext", () => {
  it("indexes the first node by identity", () => {
    const a = makeNode({ id: "a" });
    const b = makeNode({ id: "b" });
    const ctx = buildContext([a, b], [], "LR", []);
    const indexed = ctx.nodeIndex.get("a");
    expect(indexed).toBe(a);
  });

  it("indexes the second node by identity", () => {
    const a = makeNode({ id: "a" });
    const b = makeNode({ id: "b" });
    const ctx = buildContext([a, b], [], "LR", []);
    const indexed = ctx.nodeIndex.get("b");
    expect(indexed).toBe(b);
  });

  const contextWithNote = () => {
    const edges: GEdge[] = [
      makeEdge({ from: "a", to: "b" }),
      makeNoteAttachmentEdge("c", "d"),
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

describe("cross-lane ELK placement", () => {
  const objectNode = (id: string) => makeNode({ id, kind: "object" });
  const valueInput = (id: string) => makeNode({ id, inPins: ["value"] });
  const valueFlow = (from: string, to: string) => makeObjectEdge({ from, to, dstPin: "value" });

  function runLaneElk(nodes: GNode[], edges: GEdge[], lanes: LaneSpec[], rankdir: "LR" | "TB" = "LR") {
    return runElk(nodes, edges, buildContext(nodes, edges, rankdir, lanes));
  }

  async function objectToAction(rankdir: "LR" | "TB", sourceLane: "first" | "second") {
    const nodes = [objectNode("value"), valueInput("action")];
    const edges = [valueFlow("value", "action")];
    const lanes = sourceLane === "first"
      ? [{ id: "first", members: ["value"] }, { id: "second", members: ["action"] }]
      : [{ id: "first", members: ["action"] }, { id: "second", members: ["value"] }];
    const result = await runLaneElk(nodes, edges, lanes, rankdir);
    return {
      source: result.positioned.find(n => n.id === "value")!,
      start: requireAt(requireAt(result.routedEdges, 0).path, 0),
    };
  }

  function actionToObject({ sourceColumn, targetColumn }: { sourceColumn: number; targetColumn: number }) {
    const nodes = [makeNode({ id: "action", outPins: ["value"] }), objectNode("value")];
    const edges = [makeObjectEdge({ from: "action", to: "value", srcPin: "value" })];
    const lanes = [
      { id: "first", members: ["action"], memberSlots: [sourceColumn] },
      { id: "second", members: ["value"], memberSlots: [targetColumn] },
    ];
    return runLaneElk(nodes, edges, lanes);
  }

  it("uses the lower object port when the LR source is in the first lane", async () => {
    const { source, start } = await objectToAction("LR", "first");
    expect(start[1]).toBeCloseTo(source.y + source.h / 2 + 1, 5);
  });

  it("uses the upper object port when the LR source is in the second lane", async () => {
    const { source, start } = await objectToAction("LR", "second");
    expect(start[1]).toBeCloseTo(source.y - source.h / 2 - 1, 5);
  });

  it("uses the right object port when the TB source is in the first lane", async () => {
    const { source, start } = await objectToAction("TB", "first");
    expect(start[0]).toBeCloseTo(source.x + source.w / 2 + 1, 5);
  });

  it("uses the left object port when the TB source is in the second lane", async () => {
    const { source, start } = await objectToAction("TB", "second");
    expect(start[0]).toBeCloseTo(source.x - source.w / 2 - 1, 5);
  });

  it("places an object-fed input on the side facing its source", async () => {
    const nodes = [objectNode("value"), valueInput("action")];
    const edges = [valueFlow("value", "action")];
    const lanes = [{ id: "first", members: ["value"] }, { id: "second", members: ["action"] }];
    const result = await runLaneElk(nodes, edges, lanes);
    const target = result.positioned.find(n => n.id === "action");
    expect(target?.inPinSides?.value).toBe("UP");
  });

  it("places a decision-fed input on the side facing its source", async () => {
    const nodes = [makeNode({ id: "decision", kind: "decision" }), valueInput("action")];
    const edges = [valueFlow("decision", "action")];
    const lanes = [{ id: "first", members: ["decision"] }, { id: "second", members: ["action"] }];
    const result = await runLaneElk(nodes, edges, lanes);
    const target = result.positioned.find(n => n.id === "action");
    expect(target?.inPinSides?.value).toBe("UP");
  });

  it("places an aligned action output on the side facing the target lane", async () => {
    const result = await actionToObject({ sourceColumn: 0, targetColumn: 0 });
    const source = result.positioned.find(n => n.id === "action");
    expect(source?.outPinSides?.value).toBe("DOWN");
  });

  it("keeps the default side for an action output in a different column", async () => {
    const result = await actionToObject({ sourceColumn: 0, targetColumn: 1 });
    const source = result.positioned.find(n => n.id === "action");
    expect(source?.outPinSides?.value).toBe("RIGHT");
  });

  it("keeps the default side when cross-lane columns are unspecified", async () => {
    const nodes = [makeNode({ id: "action", outPins: ["value"] }), objectNode("value")];
    const edges = [makeObjectEdge({ from: "action", to: "value", srcPin: "value" })];
    const lanes = [{ id: "first", members: ["action"] }, { id: "second", members: ["value"] }];
    const result = await runLaneElk(nodes, edges, lanes);
    const source = result.positioned.find(n => n.id === "action");
    expect(source?.outPinSides?.value).toBe("RIGHT");
  });

  it("lets the last cross-lane edge determine a shared input pin's side", async () => {
    const nodes = [objectNode("above"), valueInput("action"), objectNode("below")];
    const edges = [valueFlow("above", "action"), valueFlow("below", "action")];
    const lanes = [{ id: "first", members: ["above"] }, { id: "second", members: ["action"] },
      { id: "third", members: ["below"] }];
    const result = await runLaneElk(nodes, edges, lanes);
    const target = result.positioned.find(n => n.id === "action");
    expect(target?.inPinSides?.value).toBe("DOWN");
  });

  it("lets the last cross-lane edge determine a shared output pin's side", async () => {
    const nodes = [objectNode("above"), makeNode({ id: "action", outPins: ["value"] }), objectNode("below")];
    const edges = [makeObjectEdge({ from: "action", to: "above", srcPin: "value" }),
      makeObjectEdge({ from: "action", to: "below", srcPin: "value" })];
    const lanes = ["above", "action", "below"].map(id => ({ id, members: [id], memberSlots: [0] }));
    const result = await runLaneElk(nodes, edges, lanes);
    const source = result.positioned.find(n => n.id === "action");
    expect(source?.outPinSides?.value).toBe("DOWN");
  });

  it("shares an object source port between edges leaving the same side", async () => {
    const nodes = [objectNode("value"), valueInput("first"), valueInput("second")];
    const edges = [valueFlow("value", "first"), valueFlow("value", "second")];
    const lanes = [{ id: "first", members: ["value"] }, { id: "second", members: ["first", "second"] }];
    const result = await runLaneElk(nodes, edges, lanes);
    const firstStart = requireAt(requireAt(result.routedEdges, 0).path, 0);
    const secondStart = requireAt(requireAt(result.routedEdges, 1).path, 0);
    expect(firstStart).toEqual(secondStart);
  });

  it("uses separate object source ports for opposite sides", async () => {
    const nodes = [valueInput("above"), objectNode("value"), valueInput("below")];
    const edges = [valueFlow("value", "above"), valueFlow("value", "below")];
    const lanes = ["above", "value", "below"].map(id => ({ id, members: [id] }));
    const result = await runLaneElk(nodes, edges, lanes);
    const source = result.positioned.find(n => n.id === "value")!;
    const starts = result.routedEdges.map(({ path }) => requireAt(path, 0)[1]);
    expect(starts).toEqual([source.y - source.h / 2 - 1, source.y + source.h / 2 + 1]);
  });
});

// ── extractRoutedEdges ──────────────────────────────────────────────────────

describe("extractRoutedEdges", () => {
  const inputEdges = () => ({
    first: makeEdge({ from: "a", to: "b", label: "first" }),
    skipped: makeEdge({ from: "a", to: "missing" }),
    last: makeEdge({ from: "a", to: "b", label: "last" }),
  });
  const routedEdge = (id: string, bend: { x: number; y: number }) => ({
    id, sources: ["a"], targets: ["b"],
    sections: [{
      id: `${id}s0`, startPoint: { x: 0, y: 0 }, endPoint: { x: 100, y: 50 }, bendPoints: [bend],
    }],
  });

  it("matches reordered routes with their input edges", () => {
    const { first, skipped, last } = inputEdges();
    const edges = [routedEdge("e2", { x: 0, y: 50 }), routedEdge("e0", { x: 100, y: 0 })];
    const routed = extractRoutedEdges({ id: "root", edges }, [first, skipped, last]);
    expect(routed).toEqual([
      { edge: first, path: [[0, 0], [100, 0], [100, 50]] },
      { edge: skipped, path: [] },
      { edge: last, path: [[0, 0], [0, 50], [100, 50]] },
    ]);
  });

  it("keeps an edge without any sections but gives it an empty path", () => {
    const edge = makeEdge({ from: "a", to: "b" });
    const result = extractRoutedEdges({
      id: "root",
      edges: [{ id: "e0", sources: ["a"], targets: ["b"] }],
    }, [edge]);
    expect(result).toEqual([{ edge, path: [] }]);
  });

  it("rejects non-finite coordinates in an ELK route", () => {
    const edge = makeEdge({ from: "a", to: "b" });
    const section = { id: "e0s0", startPoint: { x: Number.NaN, y: 0 }, endPoint: { x: 10, y: 10 } };
    const graph = { id: "root", edges: [{ id: "e0", sources: ["a"], targets: ["b"], sections: [section] }] };
    const extract = () => extractRoutedEdges(graph, [edge]);
    expect(extract).toThrow('ELK result has invalid route point for edge "e0"');
  });
});

describe("ELK edge construction", () => {
  it("skips missing endpoints without renumbering later edges", async () => {
    const nodes = [makeNode({ id: "a" }), makeNode({ id: "b" })];
    const edges = [
      makeEdge({ from: "missing", to: "b" }),
      makeEdge({ from: "a", to: "b" }),
    ];
    const result = await runElk(nodes, edges, buildContext(nodes, edges, "LR", []));

    expect(result.routedEdges.map(({ edge }) => edge)).toEqual(edges);
    expect(result.routedEdges[0]?.path).toEqual([]);
    expect(result.routedEdges[1]?.path.length).toBeGreaterThan(0);
  });
});

describe("applyElkPositions", () => {
  it("rejects nodes without ELK coordinates", () => {
    const node = makeNode({ id: "a" });
    const ctx = buildContext([node], [], "LR", []);
    const apply = () => applyElkPositions({ id: "root", children: [{ id: "a" }] }, [node], ctx);
    expect(apply).toThrow('ELK result has invalid position for node "a"');
  });

  it("rejects missing ports for declared action pins", () => {
    const node = makeNode({ id: "a", inPins: ["input"] });
    const ctx = buildContext([node], [], "LR", []);
    const apply = () => applyElkPositions({ id: "root", children: [{ id: "a", x: 0, y: 0 }] }, [node], ctx);
    expect(apply).toThrow('ELK result is missing pin port "in:input" on node "a"');
  });

  it("rejects non-finite coordinates for action pin ports", () => {
    const node = makeNode({ id: "a", inPins: ["input"] });
    const ctx = buildContext([node], [], "LR", []);
    const port = { id: "a__in__input", x: Number.NaN, y: 0 };
    const child = { id: "a", x: 0, y: 0, ports: [port] };
    const apply = () => applyElkPositions({ id: "root", children: [child] }, [node], ctx);
    expect(apply).toThrow('ELK result has invalid position for pin port "in:input" on node "a"');
  });
});

// ── snapDecisionMergeEdges ──────────────────────────────────────────────────

describe("snapDecisionMergeEdges", () => {
  it("rewrites decision→merge edge to L-shape in LR mode", () => {
    const decision = makeNode({ id: "d", kind: "decision", x: 100, y: 50 });
    const merge = makeNode({ id: "m", kind: "merge", x: 200, y: 100 });
    const edge = makeEdge({ from: "d", to: "m" });
    const ctx = buildContext([decision, merge], [edge], "LR", []);
    const path: EdgePolyline = [[100, 50], [120, 60], [180, 90], [200, 100]];

    const result = snapDecisionMergeEdges([{ edge, path }], ctx);
    expect(result).toEqual([{ edge, path: [[100, 50], [100, 100], [200, 100]] }]);
  });

  it("rewrites to straight line when x matches in LR mode", () => {
    const decision = makeNode({ id: "d", kind: "decision", x: 100, y: 50 });
    const merge = makeNode({ id: "m", kind: "merge", x: 100, y: 100 });
    const edge = makeEdge({ from: "d", to: "m" });
    const ctx = buildContext([decision, merge], [edge], "LR", []);
    const path: EdgePolyline = [[100, 50], [100, 100]];
    const result = snapDecisionMergeEdges([{ edge, path }], ctx);
    expect(result).toEqual([{ edge, path }]);
  });

  it("does not touch non-decision→merge edges", () => {
    const a = makeNode({ id: "a" });
    const b = makeNode({ id: "b" });
    const edge = makeEdge({ from: "a", to: "b" });
    const ctx = buildContext([a, b], [edge], "LR", []);

    const original = { edge, path: [[0, 0], [50, 25], [100, 50]] as const };
    const result = snapDecisionMergeEdges([original], ctx);
    expect(result[0]).toBe(original);
  });
});

// ── computeCanvasAndLanes ───────────────────────────────────────────────────

describe("computeCanvasAndLanes", () => {
  it("uses ELK dimensions when no lanes", () => {
    const ctx = buildContext([], [], "LR", []);
    const result = computeCanvasAndLanes([], ctx, 300, 150);
    expect(result).toMatchObject({ totalW: 300, totalH: 150, laneGeoms: [] });
  });

  it("computes content-based dimensions for lane diagrams", () => {
    const nodes = [makeNode({ id: "a", x: 100, y: 50, w: 60, h: 30 }),
      makeNode({ id: "b", x: 200, y: 100, w: 60, h: 30 })];
    const lanes: LaneSpec[] = [{ id: "top", members: ["a"] }, { id: "bot", members: ["b"] }];
    const ctx = buildContext(nodes, [], "LR", lanes);
    const { totalW, totalH } = computeCanvasAndLanes(nodes, ctx, 500, 500);
    expect([totalW, totalH]).toEqual([260, 127]);
  });

  const stackedLanes = () => {
    const nodes = [
      makeNode({ id: "a", x: 100, y: 30, w: 60, h: 30 }),
      makeNode({ id: "b", x: 100, y: 80, w: 60, h: 30 }),
    ];
    const lanes: LaneSpec[] = [
      { id: "top", label: "Plain", members: ["a"] },
      { id: "bot", label: "Monad", members: ["b"] },
    ];
    const ctx = buildContext(nodes, [], "LR", lanes);
    return computeCanvasAndLanes(nodes, ctx, 500, 200).laneGeoms;
  };

  it("creates both lane geometries", () => {
    const laneGeoms = stackedLanes();
    expect(laneGeoms).toHaveLength(2);
  });

  it("stacks lane geometries flush", () => {
    const laneGeoms = stackedLanes();
    const topBottom = requireAt(laneGeoms, 0).y + requireAt(laneGeoms, 0).h;
    const botTop = requireAt(laneGeoms, 1).y;
    const gap = Math.abs(topBottom - botTop);
    expect(gap).toBeLessThan(1);
  });

  it("retains lane labels", () => {
    const laneGeoms = stackedLanes();
    const labels = laneGeoms.map(lane => lane.label);
    expect(labels).toEqual(["Plain", "Monad"]);
  });

  const enclosingLanes = () => {
    const nodes = [
      makeNode({ id: "late", x: 20, y: 140, w: 20, h: 20 }),
      makeNode({ id: "early", x: 300, y: 50, w: 20, h: 20 }),
      makeNode({ id: "tall", x: 30, y: 80, w: 20, h: 40 }),
    ];
    const lanes: LaneSpec[] = [
      { id: "late", members: ["late"] },
      { id: "empty", members: ["missing"] },
      { id: "early", members: ["early", "tall"] },
    ];
    const ctx = buildContext(nodes, [], "LR", lanes);
    return computeCanvasAndLanes(nodes, ctx, 500, 500);
  };

  it("sizes the canvas around lane members", () => {
    const result = enclosingLanes();
    expect([result.totalW, result.totalH]).toEqual([340, 162]);
  });

  it("preserves empty lanes and declaration order", () => {
    const result = enclosingLanes();
    const bounds = result.laneGeoms.map(({ id, y, h }) => [id, y, h]);
    expect(bounds).toEqual([
      ["late", 115, 47], ["empty", 0, 20], ["early", 20, 95],
    ]);
  });

  const emptyLane = () => {
    const lanes: LaneSpec[] = [{ id: "empty", members: [] }];
    const ctx = buildContext([], [], "LR", lanes);
    return computeCanvasAndLanes([], ctx, 500, 500);
  };

  it("keeps the minimum canvas size without nodes", () => {
    const result = emptyLane();
    expect([result.totalW, result.totalH]).toEqual([230, 112]);
  });

  it("sets empty-lane bounds without nodes", () => {
    const result = emptyLane();
    const bounds = result.laneGeoms.map(({ y, h }) => [y, h]);
    expect(bounds).toEqual([[0, 12]]);
  });

  it("uses node bodies rather than protruding pins for canvas bounds", () => {
    const node = makeNode({ id: "a", x: 195, y: 95, w: 10, h: 10, outPins: ["out"] });
    const lanes: LaneSpec[] = [{ id: "lane", members: ["a"] }];
    const result = computeCanvasAndLanes([node], buildContext([node], [], "LR", lanes), 500, 500);

    expect([result.totalW, result.totalH]).toEqual([230, 112]);
  });
});

describe("verticalLaneLayout", () => {
  const layoutWithEmptyLane = () => {
    const nodes = [
      makeNode({ id: "a", w: 40, h: 20 }),
      makeNode({ id: "b", w: 60, h: 30 }),
      makeNode({ id: "c", w: 30, h: 10 }),
    ];
    const lanes: LaneSpec[] = [
      { id: "empty", label: "Empty", members: [] },
      { id: "first", members: ["a", "b"], memberSlots: [1, 4] },
      { id: "second", members: ["c"], memberSlots: [4] },
    ];
    return verticalLaneLayout(nodes, buildContext(nodes, [], "TB", lanes));
  };

  it("reserves width for an empty lane", () => {
    const [empty] = layoutWithEmptyLane().laneGeoms;
    expect(empty!.w).toBeGreaterThan(0);
  });

  it("places the first lane after the empty lane", () => {
    const [empty, first] = layoutWithEmptyLane().laneGeoms;
    expect(first!.x).toBe(empty!.x + empty!.w);
  });

  it("places the second lane after the first", () => {
    const [, first, second] = layoutWithEmptyLane().laneGeoms;
    expect(second!.x).toBe(first!.x + first!.w);
  });

  it("centers a member in the first lane", () => {
    const result = layoutWithEmptyLane();
    const [, first] = result.laneGeoms;
    const [a] = result.nodes;
    expect(a!.x).toBe(first!.x + first!.w / 2);
  });

  it("centers a member in the second lane", () => {
    const result = layoutWithEmptyLane();
    const [, , second] = result.laneGeoms;
    const [, , c] = result.nodes;
    expect(c!.x).toBe(second!.x + second!.w / 2);
  });

  it("orders members by row slot", () => {
    const [a, b] = layoutWithEmptyLane().nodes;
    expect(a!.y).toBeLessThan(b!.y);
  });

  it("aligns members with the same row slot", () => {
    const [, b, c] = layoutWithEmptyLane().nodes;
    expect(b!.y).toBe(c!.y);
  });

  it("sets the canvas width to the final lane edge", () => {
    const result = layoutWithEmptyLane();
    const [, , second] = result.laneGeoms;
    expect(result.totalW).toBe(second!.x + second!.w);
  });

  const layoutWithSparseSlots = () => {
    const nodes = [
      makeNode({ id: "a", h: 20 }),
      makeNode({ id: "b", h: 10 }),
      makeNode({ id: "c", h: 60 }),
      makeNode({ id: "d", h: 30 }),
    ];
    const lanes: LaneSpec[] = [
      { id: "first", members: ["a", "b"], memberSlots: [9, 2] },
      { id: "second", members: ["c", "d"], memberSlots: [9, 5] },
    ];
    return verticalLaneLayout(nodes, buildContext(nodes, [], "TB", lanes));
  };

  it("aligns sparse slots shared across lanes", () => {
    const [a, , c] = layoutWithSparseSlots().nodes;
    expect(a!.y).toBe(c!.y);
  });

  it("spaces the first sparse rows by their heights", () => {
    const [, b, , d] = layoutWithSparseSlots().nodes;
    expect(d!.y - b!.y).toBe(10 / 2 + 2 * ARROW_APPROACH + 30 / 2);
  });

  it("sizes a shared row to its tallest member", () => {
    const [a, , , d] = layoutWithSparseSlots().nodes;
    expect(a!.y - d!.y).toBe(30 / 2 + 2 * ARROW_APPROACH + 60 / 2);
  });

  const emptyLayout = () => {
    const empty: LaneSpec[] = [{ id: "empty", members: [] }];
    return verticalLaneLayout([], buildContext([], [], "TB", empty));
  };

  it("keeps an empty layout free of nodes", () => {
    const result = emptyLayout();
    expect(result.nodes).toEqual([]);
  });

  it("preserves the empty lane", () => {
    const result = emptyLayout();
    expect(result.laneGeoms).toHaveLength(1);
  });

  it("assigns finite height to an empty layout", () => {
    const result = emptyLayout();
    const finiteHeight = Number.isFinite(result.totalH);
    expect(finiteHeight).toBe(true);
  });

  it("rejects duplicate slots within a lane", () => {
    const nodes = [makeNode({ id: "a" }), makeNode({ id: "b" })];
    const duplicate: LaneSpec[] = [{ id: "same", members: ["a", "b"], memberSlots: [3, 3] }];
    const layout = () => verticalLaneLayout(nodes, buildContext(nodes, [], "TB", duplicate));
    expect(layout).toThrow("Vertical lane 'same' needs distinct member slots");
  });
});

// ── straightenLaneEdges ─────────────────────────────────────────────────────

describe("straightenLaneEdges", () => {
  const lanesOf = (...members: string[][]): LaneSpec[] =>
    members.map((m, i) => ({ id: `L${i}`, members: m }));
  const straighten = (edge: GEdge, path: EdgePolyline, ctx: ReturnType<typeof buildContext>) =>
    requireAt(straightenLaneEdges([{ edge, path }], ctx), 0).path;
  const actionWithUpperPins = () => makeNode({
    id: "act", kind: "action", x: 100, y: 80, w: 60, h: 30, inPins: ["a", "b"],
    pinPlacements: { in: { a: { side: "UP", offset: -12 }, b: { side: "UP", offset: 12 } }, out: {} },
  });

  it("redraws a same-lane edge between the facing sides as a straight line when they are level", () => {
    const a = makeNode({ id: "a", kind: "action", x: 50, y: 50, w: 40, h: 20 });
    const b = makeNode({ id: "b", kind: "action", x: 150, y: 50, w: 40, h: 20 });
    const edge = makeObjectEdge({ from: "a", to: "b" });
    const ctx = buildContext([a, b], [edge], "LR", lanesOf(["a", "b"]));

    const path = straighten(edge, [[70, 50], [70, 30], [130, 30], [130, 50]], ctx);
    expect(path).toEqual([[70, 50], [130, 50]]);
  });

  // The ELK route is stale once lane passes have moved the nodes, so a
  // same-lane edge between nodes at different heights is rebuilt too.
  it("redraws a same-lane edge at different heights as a Z between the facing sides", () => {
    const a = makeNode({ id: "a", kind: "action", x: 50, y: 50, w: 40, h: 20 });
    const b = makeNode({ id: "b", kind: "action", x: 150, y: 80, w: 40, h: 20 });
    const edge = makeObjectEdge({ from: "a", to: "b" });
    const ctx = buildContext([a, b], [edge], "LR", lanesOf(["a", "b"]));

    const path = straighten(edge, [[70, 50], [130, 80]], ctx);
    expect(path).toEqual([[70, 50], [100, 50], [100, 80], [130, 80]]);
  });

  it("drops a cross-lane object→action wire vertically onto the middle of the action's top", () => {
    const obj = makeNode({ id: "obj", kind: "object", x: 100, y: 30, w: 40, h: 20 });
    const act = makeNode({ id: "act", kind: "action", x: 100, y: 80, w: 60, h: 30 });
    const edge = makeObjectEdge({ from: "obj", to: "act" });
    const ctx = buildContext([obj, act], [edge], "LR", lanesOf(["obj"], ["act"]));

    const path = straighten(edge, [[100, 40], [80, 50], [80, 60], [100, 65]], ctx);
    expect(path).toEqual([[100, 40], [100, 65]]);
  });

  it("ends a cross-lane wire on the pin's outer edge", () => {
    const obj = makeNode({ id: "obj", kind: "object", x: 100, y: 30, w: 40, h: 20 });
    const act = actionWithUpperPins();
    const edge = makeObjectEdge({ from: "obj", to: "act", dstPin: "b" });
    const ctx = buildContext([obj, act], [edge], "LR", lanesOf(["obj"], ["act"]));

    const path = straighten(edge, [[0, 0], [1, 1]], ctx);
    const endpoint = path.at(-1);
    expect(endpoint).toEqual([100 - 30 + 38 + 4, 80 - 15 - 4]);
  });

  const routeAroundBlocker = () => {
    const obj = makeNode({ id: "obj", kind: "object", x: 100, y: 30, w: 40, h: 20 });
    const blocker = makeNode({ id: "blk", kind: "object", x: 100, y: 80, w: 60, h: 20 });
    const act = makeNode({ id: "act", kind: "action", x: 100, y: 140, w: 60, h: 30 });
    const edge = makeObjectEdge({ from: "obj", to: "act" });
    const ctx = buildContext([obj, blocker, act], [edge], "LR", lanesOf(["obj", "blk"], ["act"]));
    return { path: straighten(edge, [[0, 0], [1, 1]], ctx), blocker };
  };

  it("routes around an intermediate node", () => {
    const { path, blocker } = routeAroundBlocker();
    const insideBlocker = path.slice(1).some((point, i) =>
      overlap(segmentBox(requireAt(path, i), point), boxOf(blocker)));
    expect(insideBlocker).toBe(false);
  });

  const pathsThroughThreeNodes = (middleY: number) => {
    const a = makeNode({ id: "a", kind: "object", x: 50, y: 50, w: 40, h: 20 });
    const b = makeNode({ id: "b", kind: "object", x: 150, y: middleY, w: 40, h: 20 });
    const c = makeNode({ id: "c", kind: "object", x: 250, y: 50, w: 40, h: 20 });
    const edges = [
      makeObjectEdge({ from: "a", to: "c" }),
      makeObjectEdge({ from: "a", to: "b" }),
      makeObjectEdge({ from: "b", to: "c" }),
    ];
    const wires = edges.map(edge => ({ edge, path: [[0, 0], [1, 1]] as EdgePolyline }));
    const lanes = lanesOf(["a", "b", "c"]);
    const paths = straightenLaneEdges(wires, buildContext([a, b, c], edges, "LR", lanes)).map(w => w.path);
    return { paths, blocker: b };
  };

  it("routes around an intermediate node", () => {
    const { paths, blocker } = pathsThroughThreeNodes(50);
    const clearsBlocker = pathClearsBoxes(requireAt(paths, 0), nodeGeometry(blocker).visible, 8);
    expect(clearsBlocker).toBe(true);
  });

  it("does not treat the first wire's target as an obstacle", () => {
    const { paths } = pathsThroughThreeNodes(50);
    expect(paths[1]).toEqual([[70, 50], [130, 50]]);
  });

  it("does not treat the second wire's source as an obstacle", () => {
    const { paths } = pathsThroughThreeNodes(50);
    expect(paths[2]).toEqual([[170, 50], [230, 50]]);
  });

  it("recomputes obstacles for moved nodes", () => {
    const { paths } = pathsThroughThreeNodes(150);
    expect(paths[0]).toEqual([[70, 50], [230, 50]]);
  });

  const routeAroundPin = () => {
    const source = makeNode({ id: "source", kind: "object", x: 150, y: 20, w: 10, h: 10 });
    const target = makeNode({ id: "target", kind: "object", x: 150, y: 180, w: 10, h: 10 });
    const blocker = makeNode({
      id: "blocker", x: 100, y: 100, w: 80, h: 40, outPins: ["out"],
      pinPlacements: { in: {}, out: { out: { side: "RIGHT", offset: 0 } } },
    });
    const edge = makeObjectEdge({ from: "source", to: "target" });
    const ctx = buildContext([source, target, blocker], [edge], "LR", lanesOf(["source", "blocker"], ["target"]));
    const path = straighten(edge, [[150, 25], [150, 175]], ctx);
    return { path, blocker };
  };

  it("detours around a neighbouring pin", () => {
    const { path } = routeAroundPin();
    expect(path).not.toEqual([[150, 25], [150, 175]]);
  });

  it("keeps clearance from a neighbouring pin", () => {
    const { path, blocker } = routeAroundPin();
    const clearsPin = pathClearsBoxes(path, nodeGeometry(blocker).occupied, 8);
    expect(clearsPin).toBe(true);
  });

  const routeAroundCaption = () => {
    const source = makeNode({ id: "source", kind: "object", x: 10, y: 65, w: 10, h: 10 });
    const target = makeNode({ id: "target", kind: "object", x: 190, y: 65, w: 10, h: 10 });
    const blocker = makeNode({
      id: "blocker", x: 100, y: 100, w: 80, h: 40, outPins: ["longCaption"],
      pinPlacements: { in: {}, out: { longCaption: { side: "UP", offset: 0 } } },
    });
    const edge = makeObjectEdge({ from: "source", to: "target" });
    const ctx = buildContext([source, target, blocker], [edge], "LR", lanesOf(["source", "blocker", "target"]));
    const path = straighten(edge, [[15, 65], [185, 65]], ctx);
    return { path, blocker };
  };

  it("detours around a neighbouring caption", () => {
    const { path } = routeAroundCaption();
    expect(path).not.toEqual([[15, 65], [185, 65]]);
  });

  it("keeps clearance from a neighbouring caption", () => {
    const { path, blocker } = routeAroundCaption();
    const clearsCaption = pathClearsBoxes(path, nodeGeometry(blocker).captions, 8);
    expect(clearsCaption).toBe(true);
  });
});

// ── adjustLanePositions ─────────────────────────────────────────────────────

describe("adjustLanePositions", () => {
  it("shifts top-lane members down by 8", () => {
    const a = makeNode({ id: "a", x: 50, y: 30, w: 40, h: 20 });
    const lanes: LaneSpec[] = [{ id: "top", members: ["a"] }, { id: "bot", members: [] }];
    const ctx = buildContext([a], [], "LR", lanes);
    const result = adjustLanePositions([a], [], ctx);
    const shifted = result.find(n => n.id === "a")!;
    expect(shifted.y).toBe(38);
  });

  it("shifts lower-lane members down by 14", () => {
    const b = makeNode({ id: "b", x: 100, y: 80, w: 60, h: 30 });
    const lanes: LaneSpec[] = [{ id: "top", members: [] }, { id: "bot", members: ["b"] }];
    const ctx = buildContext([b], [], "LR", lanes);
    const result = adjustLanePositions([b], [], ctx);
    const shifted = result.find(n => n.id === "b")!;
    expect(shifted.y).toBe(94);
  });

  it("compacts each lower-lane member relative to its adjusted predecessor", () => {
    const nodes = [makeNode({ id: "a", x: 50 }), makeNode({ id: "b", x: 300 }), makeNode({ id: "c", x: 550 })];
    const edges = [makeEdge({ from: "a", to: "b" }), makeEdge({ from: "b", to: "c" })];
    const lanes = [{ id: "top", members: [] }, { id: "bottom", members: ["a", "b", "c"] }];
    const ctx = buildContext(nodes, edges, "LR", lanes);
    const positions = adjustLanePositions(nodes, edges, ctx).map(n => n.x);
    expect(positions).toEqual([50, 150, 250]);
  });

  it("does not move a lower-lane member right to meet the spacing limit", () => {
    const nodes = [makeNode({ id: "a", x: 50 }), makeNode({ id: "b", x: 125 })];
    const edges = [makeEdge({ from: "a", to: "b" })];
    const lanes = [{ id: "top", members: [] }, { id: "bottom", members: ["a", "b"] }];
    const ctx = buildContext(nodes, edges, "LR", lanes);
    const positions = adjustLanePositions(nodes, edges, ctx).map(n => n.x);
    expect(positions).toEqual([50, 125]);
  });

  it("aligns cross-lane object to single target action x", () => {
    const obj = makeNode({ id: "obj", kind: "object", x: 50, y: 30, w: 40, h: 20 });
    const act = makeNode({ id: "act", kind: "action", x: 150, y: 80, w: 60, h: 30 });
    const edges: GEdge[] = [makeObjectEdge({ from: "obj", to: "act" })];
    const lanes: LaneSpec[] = [{ id: "top", members: ["obj"] }, { id: "bot", members: ["act"] }];
    const ctx = buildContext([obj, act], edges, "LR", lanes);
    const result = adjustLanePositions([obj, act], edges, ctx);
    const object = result.find(n => n.id === "obj")!;
    expect(object.x).toBe(150);
  });

  const compactHofTarget = () => {
    const hof = makeNode({ id: "hof", kind: "object", isHof: true, x: 20, w: 80 });
    const previous = makeNode({ id: "previous", kind: "object", x: 50 });
    const target = makeNode({ id: "target", kind: "object", x: 500 });
    const edges: GEdge[] = [
      makeObjectEdge({ from: "hof", to: "target", isHof: true }),
      makeEdge({ from: "previous", to: "target" }),
    ];
    const nodes = [hof, previous, target];
    const ctx = buildContext(nodes, edges, "LR", [
      { id: "top", members: ["hof"] },
      { id: "bottom", members: ["previous", "target"] },
    ]);

    return adjustLanePositions(nodes, edges, ctx);
  };

  it("compacts the lower-lane HOF target", () => {
    const result = compactHofTarget();
    const target = result.find(n => n.id === "target")!;
    expect(target.x).toBe(150);
  });

  it("realigns the HOF after target compaction", () => {
    const result = compactHofTarget();
    const hof = result.find(n => n.id === "hof")!;
    expect(hof.x).toBe(150);
  });

  const placeHof = (lanes: LaneSpec[]) => {
    const hof = makeNode({ id: "hof", kind: "object", isHof: true, x: 20 });
    const target = makeNode({ id: "target", kind: "object", x: 300 });
    const nodes = [hof, target];
    const edges = [makeObjectEdge({ from: "hof", to: "target", isHof: true })];
    const ctx = buildContext(nodes, edges, "LR", lanes);
    return adjustLanePositions(nodes, edges, ctx).find(n => n.id === "hof")!;
  };

  it("does not align HOF endpoints in the same lane", () => {
    const hof = placeHof([{ id: "only", members: ["hof", "target"] }]);
    expect(hof.x).toBe(20);
  });

  it("does not align unranked HOF endpoints", () => {
    const hof = placeHof([]);
    expect(hof.x).toBe(20);
  });

  const placeSink = (lanes: LaneSpec[]) => {
    const action = makeNode({ id: "action", kind: "action", x: 500 });
    const sink = makeNode({ id: "sink", kind: "object", x: 800 });
    const nodes = [action, sink];
    const edges = [makeObjectEdge({ from: "action", to: "sink" })];
    const ctx = buildContext(nodes, edges, "LR", lanes);
    return adjustLanePositions(nodes, edges, ctx).find(n => n.id === "sink")!;
  };

  it("pulls a terminal sink when its source is in a lower lane", () => {
    const sink = placeSink([{ id: "top", members: ["sink"] }, { id: "bottom", members: ["action"] }]);
    expect(sink.x).toBe(632);
  });

  it("does not pull a terminal sink when its source is in the top lane", () => {
    const sink = placeSink([{ id: "top", members: ["action"] }, { id: "bottom", members: ["sink"] }]);
    expect(sink.x).toBe(800);
  });

  const overlappingHofAndSink = () => {
    const hof = makeNode({ id: "hof", kind: "object", isHof: true, x: 200, y: 40, w: 60, h: 30 });
    const sink = makeNode({ id: "sink", kind: "object", x: 200, y: 150, w: 60, h: 30 });
    const producer = makeNode({ id: "producer", x: 200, y: 250 });
    const nodes = [hof, sink, producer];
    const edges = [
      makeObjectEdge({ from: "hof", to: "producer", isHof: true }),
      makeObjectEdge({ from: "producer", to: "sink" }),
    ];
    const ctx = buildContext(nodes, edges, "LR", [
      { id: "top", members: ["sink", "hof"] },
      { id: "bottom", members: ["producer"] },
    ]);

    return adjustLanePositions(nodes, edges, ctx);
  };

  it("keeps the HOF in its lane when sink alignment would overlap", () => {
    const result = overlappingHofAndSink();
    const hof = result.find(n => n.id === "hof")!;
    expect(hof.y).toBe(48);
  });

  it("keeps the sink apart when HOF alignment would overlap", () => {
    const result = overlappingHofAndSink();
    const sink = result.find(n => n.id === "sink")!;
    expect(sink.y).toBe(158);
  });
});
