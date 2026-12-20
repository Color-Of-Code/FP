import { describe, it, expect } from "vitest";
import type {
  ActivityDef,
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
import { graphErrors } from "./validate.ts";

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
  return buildActivityGraph(activity, diagram("activity", alignLaneColumns), [], "Example").lanes;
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

const actionDef = (
  name: string,
  inPins: readonly string[] = [],
  outPins: readonly string[] = [],
): ActionDef => ({
  kind: "actionDef",
  name,
  pins: [
    ...inPins.map(id => ({ kind: "port" as const, id, type: "Int", direction: "in" as const })),
    ...outPins.map(id => ({ kind: "port" as const, id, type: "Int", direction: "out" as const })),
  ],
});

const pkg = (name: string, actionDefs: ActionDef[]): PackageDecl => ({
  name,
  portDefs: [],
  partDefs: [],
  actionDefs,
  activityDefs: [],
  views: [],
});

const activity = (actions: ActionUsage[]): ActivityDef => ({
  kind: "activityDef",
  name: "Example",
  actions,
  objects: [],
  decisions: [],
  merges: [],
  flows: [],
  successions: [],
  notes: [],
  lanes: [],
  shows: {},
  tooltips: {},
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

describe("activity action type resolution", () => {
  const local = pkg("Local", [
    actionDef("Transform", ["localIn"], ["localOut"]),
    actionDef("untypedCall", ["mustNotResolve"]),
  ]);
  const remote = pkg("Remote", [
    actionDef("Transform", ["remoteIn"], ["remoteOut"]),
    actionDef("Unique", ["uniqueIn"]),
  ]);
  const actions: ActionUsage[] = [
    { kind: "action", id: "localCall", type: "Transform" },
    { kind: "action", id: "qualifiedCall", type: "Remote::Transform" },
    { kind: "action", id: "externalCall", type: "Unique" },
    { kind: "action", id: "untypedCall" },
  ];

  const pinsFor = (packages: PackageDecl[]) =>
    buildActivityGraph(
      activity(actions),
      diagram("activity", false),
      packages,
      "Local",
    ).nodes
      .filter(node => node.kind === "action")
      .map(({ id, inPins, outPins }) => ({ id, inPins, outPins }));

  it("uses local precedence, qualified targets and unique external names independent of order", () => {
    const expected = [
      { id: "localCall", inPins: ["localIn"], outPins: ["localOut"] },
      { id: "qualifiedCall", inPins: ["remoteIn"], outPins: ["remoteOut"] },
      { id: "externalCall", inPins: ["uniqueIn"], outPins: [] },
      { id: "untypedCall", inPins: [], outPins: [] },
    ];
    expect(pinsFor([local, remote])).toEqual(expected);
    expect(pinsFor([remote, local])).toEqual(expected);
  });

  it("reports ambiguous external action types instead of selecting by package order", () => {
    const alpha = pkg("Alpha", [actionDef("Shared", ["alphaIn"])]);
    const beta = pkg("Beta", [actionDef("Shared", ["betaIn"])]);
    const ambiguous = activity([{ kind: "action", id: "useShared", type: "Shared" }]);
    const build = (packages: PackageDecl[]) =>
      buildActivityGraph(ambiguous, diagram("activity", false), packages, "Local");

    expect(() => build([local, alpha, beta])).toThrow(
      "Ambiguous action type 'Shared' for action 'useShared' in package 'Local'; candidates: Alpha::Shared, Beta::Shared",
    );
    expect(() => build([local, beta, alpha])).toThrow(
      "Ambiguous action type 'Shared' for action 'useShared' in package 'Local'; candidates: Alpha::Shared, Beta::Shared",
    );
  });

  it("reports every ambiguous action in lint and shares candidate ordering with rendering", () => {
    const alpha = pkg("Alpha", [actionDef("Shared")]);
    const beta = pkg("Beta", [actionDef("Shared")]);
    const packages = [local, alpha, beta];
    const ambiguous = activity([
      { kind: "action", id: "first", type: "Shared" },
      { kind: "action", id: "second", type: "Shared" },
    ]);
    const expected = [
      "Ambiguous action type 'Shared' for action 'first' in package 'Local'; candidates: Alpha::Shared, Beta::Shared",
      "Ambiguous action type 'Shared' for action 'second' in package 'Local'; candidates: Alpha::Shared, Beta::Shared",
    ];

    expect(graphErrors(ambiguous, { packages, localPackageName: "Local" })).toEqual(expected);
    expect(graphErrors(ambiguous, {
      packages: [local, beta, alpha],
      localPackageName: "Local",
    })).toEqual(expected);
    expect(() => buildActivityGraph(ambiguous, diagram("activity", false), packages, "Local"))
      .toThrow(expected[0]);
  });

  it("does not report missing or intentionally untyped action definitions", () => {
    const uses = activity([
      { kind: "action", id: "missing", type: "Missing" },
      { kind: "action", id: "untyped" },
    ]);

    expect(graphErrors(uses, {
      packages: [local],
      localPackageName: "Local",
    })).toEqual([]);
  });
});

