import { describe, it, expect } from "vitest";
import type {
  ActionBody,
  ActionDef,
  ActionUsage,
  DiagramMeta,
  LaneBlock,
  PackageDecl,
  PartDef,
} from "../model/ast.ts";
import { buildActivityGraph } from "./activity.ts";
import { buildIbdGraph } from "./ibd.ts";
import { buildNoteNode } from "./graph.ts";
import {
  graphErrors,
  validateConnectionEndpoint,
  validateGuard,
} from "./validate.ts";
import { classifyNamedFlows } from "./named-flows.ts";

const lane = (memberSlots?: number[]): LaneBlock => ({
  kind: "lane",
  id: "lane",
  label: "Lane",
  members: ["first", "second"],
  ...(memberSlots === undefined ? {} : { memberSlots }),
});

const diagram = (diagType: DiagramMeta["diagType"], alignLaneColumns: boolean): DiagramMeta => ({
  diagType,
  shows: {},
  tooltips: {},
  alignLaneColumns,
});

const buildActivityLanes = (alignLaneColumns: boolean, memberSlots?: number[]) => {
  const definition = activity([], [lane(memberSlots)]);
  return buildActivityGraph(definition, diagram("activity", alignLaneColumns), []).lanes;
};

const buildIbdLanes = (alignLaneColumns: boolean, memberSlots?: number[]) => {
  const partDef: PartDef = {
    kind: "partDef",
    name: "Example",
    parts: [],
    ports: [],
    connections: [],
    notes: [],
    lanes: [lane(memberSlots)],
    shows: {},
    tooltips: {},
  };
  return buildIbdGraph(partDef, diagram("ibd", alignLaneColumns)).lanes;
};

const actionDef = (
  name: string,
  inPins: readonly string[] = [],
  outPins: readonly string[] = [],
): ActionDef => ({
  kind: "actionDef",
  name,
  parameters: [
    ...inPins.map(id => ({ kind: "parameter" as const, id, type: "Int", direction: "in" as const })),
    ...outPins.map(id => ({ kind: "parameter" as const, id, type: "Int", direction: "out" as const })),
  ],
});

const pkg = (name: string, actionDefs: ActionDef[]): PackageDecl => ({
  name,
  imports: [],
  portDefs: [],
  partDefs: [],
  actionDefs,
  views: [],
});

const activity = (actions: ActionUsage[], lanes: LaneBlock[] = []): ActionDef & { body: ActionBody } => ({
  kind: "actionDef",
  name: "Example",
  parameters: [],
  body: {
    actions,
    items: [],
    decisions: [],
    merges: [],
    flows: [],
    successions: [],
    notes: [],
    lanes,
    shows: {},
    tooltips: {},
  },
});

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
    it("omits member slots when alignment is disabled", () => {
      expect(buildLanes(false)[0]?.memberSlots).toBeUndefined();
    });

    it("preserves explicit gaps and derives member slots when none are given", () => {
      expect(buildLanes(true, [0, 2])[0]?.memberSlots).toEqual([0, 2]);
      expect(buildLanes(true)[0]?.memberSlots).toEqual([0, 1]);
    });
  });
};

testLaneAlignment("activity", buildActivityLanes);
testLaneAlignment("IBD", buildIbdLanes);

describe("activity action parameters", () => {
  const local = pkg("Local", [actionDef("Transform", ["localIn"], ["localOut"])]);
  const remote = pkg("Remote", [actionDef("Transform", ["remoteIn"], ["remoteOut"])]);
  const packages = [local, remote];

  it("draws pins from the linked definition, not from the written type name", () => {
    const actions: ActionUsage[] = [
      { kind: "action", id: "localCall", type: "Transform", definition: "Local::Transform" },
      { kind: "action", id: "remoteCall", type: "Transform", definition: "Remote::Transform" },
      { kind: "action", id: "untypedCall" },
    ];
    const pins = buildActivityGraph(activity(actions), diagram("activity", false), packages).nodes
      .filter(node => node.kind === "action")
      .map(({ id, inPins, outPins }) => ({ id, inPins, outPins }));

    expect(pins).toEqual([
      { id: "localCall", inPins: ["localIn"], outPins: ["localOut"] },
      { id: "remoteCall", inPins: ["remoteIn"], outPins: ["remoteOut"] },
      { id: "untypedCall", inPins: [], outPins: [] },
    ]);
  });

  it("checks flow endpoints against the linked definition's parameters", () => {
    const definition = activity([
      { kind: "action", id: "first", type: "Transform", definition: "Remote::Transform" },
      { kind: "action", id: "second", type: "Transform", definition: "Remote::Transform" },
    ]);
    const flows = (source: string, target: string) => ({
      ...definition,
      body: { ...definition.body, flows: [{ kind: "flow" as const, from: source, to: target }] },
    });

    expect(graphErrors(flows("first.remoteOut", "second.remoteIn"), packages)).toEqual([]);
    expect(graphErrors(flows("first.localOut", "second.remoteIn"), packages))
      .toEqual(["flow 'first.localOut' -> 'second.remoteIn': unknown feature 'first.localOut'"]);
  });
});

describe("graph validation rules", () => {
  it("classifies named flows and duplicate controlling successions once", () => {
    const body = {
      ...activity([]).body,
      flows: [{
        kind: "flow" as const,
        id: "transfer",
        from: "source.value",
        to: "target.value",
      }],
      successions: [
        { kind: "succession" as const, from: "start", to: "transfer" },
        { kind: "succession" as const, from: "again", to: "transfer" },
        { kind: "succession" as const, from: "start", to: "ordinary" },
      ],
    };

    const classification = classifyNamedFlows(body);
    expect([...classification.namedFlows.keys()]).toEqual(["transfer"]);
    expect(classification.controllers.get("transfer")?.from).toBe("again");
    expect(classification.ordinarySuccessions.map(succession => succession.to)).toEqual(["ordinary"]);
    expect([...classification.duplicateControllerIndexes]).toEqual([1]);
  });

  it("validates a Boolean output guard without graph execution", () => {
    const body = {
      ...activity([]).body,
      decisions: [{
        kind: "decision" as const,
        id: "choose",
        features: [{
          id: "ready",
          direction: "out" as const,
          typeDefinition: { name: "Boolean", kind: "dataType" as const, qualifiedName: "ScalarValues::Boolean" },
        }],
      }],
    };
    expect(validateGuard(body, "choose", { condition: "choose.ready", negated: false })).toBeUndefined();
  });

  it("validates a connection endpoint with indexed local data", () => {
    const partDef: PartDef = {
      kind: "partDef",
      name: "Example",
      parts: [{
        kind: "part",
        id: "block",
        ports: [{
          kind: "port",
          id: "input",
          direction: "in",
        }],
      }],
      ports: [],
      connections: [],
      notes: [],
      lanes: [],
      shows: {},
      tooltips: {},
    };
    expect(validateConnectionEndpoint(partDef, "block.input", "target")).toBeUndefined();
    expect(validateConnectionEndpoint(partDef, "block.input", "source"))
      .toBe("port 'block.input' is not an output port");
  });
});
