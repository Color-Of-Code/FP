import { describe, it, expect } from "vitest";
import type { GNode, GEdge, PinPlacement, Side } from "../types.ts";
import { requireAt } from "../lib/fp.ts";
import { buildContext } from "./context.ts";
import {
  actionChild, actionIncidentEdges, applyElkPositions, blockChild, buildRootLayoutOptions,
  controlChild, controlNodePorts, elkChild, elkEndpointIds, extractRoutedEdges, fromElkNodePosition,
  fromElkPinPosition, localBox, parallelComponents, runElk, toElkPinPosition,
} from "./elk.ts";
import type { LaneSpec } from "./types.ts";
import { action, controlFlow, objectFlow, nodeFixture } from "../test-utils/graph-fixtures.ts";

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
  const source = action("source", { outPins: ["out"] });
  const target = action("target", { inPins: ["in"] });
  const objectEdge = objectFlow(source.id, target.id, { srcPin: "out", dstPin: "in" });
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

    const controlEdge = controlFlow(source.id, target.id);
    expect(elkEndpointIds({
      edge: controlEdge,
      index,
      source,
      target,
      ports: ports(),
    })).toEqual(["source__ctl2", "target__ctl2"]);

    const sourceObject = nodeFixture("source-object", { kind: "object", w: 60 });
    const targetObject = nodeFixture("target-object", { kind: "object", w: 60 });
    const unpinnedEdge = objectFlow(sourceObject.id, targetObject.id);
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
    const decision = nodeFixture("decision", { kind: "decision", w: 80, h: 40 });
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
    const object = nodeFixture("object", { kind: "object", w: 70, h: 30 });
    const actionNode = action("action", { inPins: ["x"], outPins: ["r"], w: 90, h: 50 });
    const ctx = buildContext([object, actionNode], [], "LR", []);

    expect(elkChild(object, [], ctx, new Map(), new Map(), {
      input: "LEFT", output: "RIGHT", previousLane: "UP", nextLane: "DOWN",
    }).layoutOptions).toBeUndefined();
    expect(actionChild(actionNode, [], ctx, {
      input: "LEFT", output: "RIGHT", previousLane: "UP", nextLane: "DOWN",
    }).ports).toHaveLength(2);
  });

  it("adds fixed object ports and lane constraints to block children", () => {
    const object = nodeFixture("object", { kind: "object", w: 70, h: 30 });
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
      controlFlow("other", "act"),
      controlFlow("act", "act"),
      controlFlow("act", "other"),
    ];
    const ctx = buildContext([
      action("act"),
      action("other"),
    ], edges, "LR", []);

    expect(actionIncidentEdges("act", ctx)).toEqual({
      dataIn: false,
      dataOut: false,
      controlIndexes: [0, 1, 2],
    });
  });

  it("detects object flow through the incoming and outgoing indexes", () => {
    const edges: GEdge[] = [
      objectFlow("source", "act", { dstPin: "x" }),
      objectFlow("act", "sink", { srcPin: "r" }),
    ];
    const ctx = buildContext([
      action("act", { inPins: ["x"], outPins: ["r"] }),
      nodeFixture("source", { kind: "object", w: 60 }),
      nodeFixture("sink", { kind: "object", w: 60 }),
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
    const merge = nodeFixture("merge", { kind: "merge", w: 60 });
    const incoming = [
      { edge: objectFlow("a", "merge"), index: 3 },
      { edge: objectFlow("b", "merge"), index: 7 },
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
    const decision = nodeFixture("decision", { kind: "decision", w: 60 });
    const outgoing = [
      { edge: objectFlow("decision", "merge"), index: 4 },
      { edge: objectFlow("decision", "object"), index: 9 },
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
  const nodesOf = (ids: string) => ids.split(" ").map(id => action(id));
  const chain = (ids: string) => ids.split(" ").slice(1)
    .map((to, i) => controlFlow(requireAt(ids.split(" "), i), to));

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
      controlFlow("a", "b"),
      controlFlow("b", "a"),
      controlFlow("x", "y"),
      controlFlow("y", "x"),
    ];

    expect(parallelComponents(nodes, edges)).toBe(true);
  });

  it("treats a self-loop as isolated when finding components", () => {
    const nodes = nodesOf("a b x");
    const edges = [
      controlFlow("a", "b"),
      controlFlow("b", "a"),
      controlFlow("x", "x"),
    ];

    expect(parallelComponents(nodes, edges)).toBe(false);
  });
});

describe("cross-lane ELK placement", () => {
  const objectNode = (id: string) => nodeFixture(id, { kind: "object", w: 60 });
  const valueInput = (id: string) => action(id, { inPins: ["value"] });
  const valueFlow = (from: string, to: string) => objectFlow(from, to, { dstPin: "value" });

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
    const nodes = [action("action", { outPins: ["value"] }), objectNode("value")];
    const edges = [objectFlow("action", "value", { srcPin: "value" })];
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
    const nodes = [nodeFixture("decision", { kind: "decision", w: 60 }), valueInput("action")];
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
    const nodes = [action("action", { outPins: ["value"] }), objectNode("value")];
    const edges = [objectFlow("action", "value", { srcPin: "value" })];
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
    const nodes = [objectNode("above"), action("action", { outPins: ["value"] }), objectNode("below")];
    const edges = [objectFlow("action", "above", { srcPin: "value" }),
      objectFlow("action", "below", { srcPin: "value" })];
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

describe("extractRoutedEdges", () => {
  const inputEdges = () => ({
    first: controlFlow("a", "b", { label: "first" }),
    skipped: controlFlow("a", "missing"),
    last: controlFlow("a", "b", { label: "last" }),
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
    const edge = controlFlow("a", "b");
    const result = extractRoutedEdges({
      id: "root",
      edges: [{ id: "e0", sources: ["a"], targets: ["b"] }],
    }, [edge]);
    expect(result).toEqual([{ edge, path: [] }]);
  });

  it("rejects non-finite coordinates in an ELK route", () => {
    const edge = controlFlow("a", "b");
    const section = { id: "e0s0", startPoint: { x: Number.NaN, y: 0 }, endPoint: { x: 10, y: 10 } };
    const graph = { id: "root", edges: [{ id: "e0", sources: ["a"], targets: ["b"], sections: [section] }] };
    const extract = () => extractRoutedEdges(graph, [edge]);
    expect(extract).toThrow('ELK result has invalid route point for edge "e0"');
  });
});

describe("ELK edge construction", () => {
  it("skips missing endpoints without renumbering later edges", async () => {
    const nodes = [action("a"), action("b")];
    const edges = [
      controlFlow("missing", "b"),
      controlFlow("a", "b"),
    ];
    const result = await runElk(nodes, edges, buildContext(nodes, edges, "LR", []));

    expect(result.routedEdges.map(({ edge }) => edge)).toEqual(edges);
    expect(result.routedEdges[0]?.path).toEqual([]);
    expect(result.routedEdges[1]?.path.length).toBeGreaterThan(0);
  });
});

describe("applyElkPositions", () => {
  it("rejects nodes without ELK coordinates", () => {
    const node = action("a");
    const ctx = buildContext([node], [], "LR", []);
    const apply = () => applyElkPositions({ id: "root", children: [{ id: "a" }] }, [node], ctx);
    expect(apply).toThrow('ELK result has invalid position for node "a"');
  });

  it("rejects missing ports for declared action pins", () => {
    const node = action("a", { inPins: ["input"] });
    const ctx = buildContext([node], [], "LR", []);
    const apply = () => applyElkPositions({ id: "root", children: [{ id: "a", x: 0, y: 0 }] }, [node], ctx);
    expect(apply).toThrow('ELK result is missing pin port "in:input" on node "a"');
  });

  it("rejects non-finite coordinates for action pin ports", () => {
    const node = action("a", { inPins: ["input"] });
    const ctx = buildContext([node], [], "LR", []);
    const port = { id: "a__in__input", x: Number.NaN, y: 0 };
    const child = { id: "a", x: 0, y: 0, ports: [port] };
    const apply = () => applyElkPositions({ id: "root", children: [child] }, [node], ctx);
    expect(apply).toThrow('ELK result has invalid position for pin port "in:input" on node "a"');
  });
});
