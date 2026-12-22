import { describe, it, expect } from "vitest";
import { AstUtils } from "langium";
import { isMetadataUsage, type Package } from "../generated/ast.ts";
import { adaptPackage as adaptLinkedPackage } from "./adapters.ts";
import { requireAt } from "../lib/fp.ts";

// ── adaptPackage (integration via Langium round-trip) ───────────────────────

// Minimal synthetic AST stubs — just enough for the adapter to process.
// Uses the $type discriminator that Langium's generated isX guards check.

const stub = (type: string, props: Record<string, unknown> = {}): Record<string, unknown> =>
  ({ $type: type, ...props });

const adaptPackage = (pkg: Package) => adaptLinkedPackage(pkg, new Map(
  AstUtils.streamAllContents(pkg).filter(isMetadataUsage).map(usage => [usage, {
    name: usage.name,
    qualifiedName: `FpDiagram::${usage.name}`,
    kind: "metadataDef" as const,
  }] as const).toArray(),
));

const actionBody = (pkg: Record<string, unknown>) => {
  const body = requireAt(adaptPackage(pkg as never).actionDefs, 0).body;
  if (!body) throw new Error("expected an action body");
  return body;
};

const presentationMetadata = (
  name: string,
  fields: Record<string, string>,
): Record<string, unknown> =>
  stub("MetadataUsage", {
    name,
    fields: Object.entries(fields).map(([key, value]) => stub("MetadataRedefinition", { key, value })),
  });

function adaptActivityObjects(...fields: Record<string, string>[]) {
  const items = fields.map((metadata, index) =>
    stub("ItemUsage", {
      id: `item-${index}`,
      features: [],
      metadata: [presentationMetadata("FpNodePresentation", metadata)],
    }),
  );
  const action = stub("ActionDef", { name: "Example", members: items });
  const pkg = stub("Package", { name: "P", members: [action] });
  return actionBody(pkg);
}

function adaptActivityObjectWithMetadata(...blocks: Record<string, string>[]) {
  const item = stub("ItemUsage", {
    id: "item",
    features: [],
    metadata: blocks.map(fields => presentationMetadata("FpNodePresentation", fields)),
  });
  const action = stub("ActionDef", { name: "Example", members: [item] });
  const pkg = stub("Package", { name: "P", members: [action] });
  return requireAt(actionBody(pkg).items, 0);
}

function adaptViewDirection(direction?: string): string | undefined {
  const fields: Record<string, string> = direction === undefined ? {} : { direction };
  const view = stub("ViewUsage", {
    id: "diagram",
    viewType: "FpActivityView",
    members: [presentationMetadata("FpViewPresentation", fields)],
  });
  const pkg = stub("Package", { name: "P", members: [view] });
  return requireAt(adaptPackage(pkg as never).views, 0).direction;
}

describe("adaptPackage", () => {
  it("partitions empty members", () => {
    const pkg = stub("Package", { name: "P", members: [] });
    const result = adaptPackage(pkg as never);
    expect(result).toEqual({
      name: "P",
      imports: [],
      portDefs: [],
      partDefs: [],
      actionDefs: [],
      views: [],
    });
  });

  it("adapts a PortDef member", () => {
    const portDef = stub("PortDef", { name: "Eth" });
    const pkg = stub("Package", { name: "P", members: [portDef] });
    const result = adaptPackage(pkg as never);
    expect(result.portDefs).toEqual([{ kind: "portDef", name: "Eth" }]);
  });

  it("adapts a signature-only action definition without a body", () => {
    const pin = stub("PinDeclaration", { id: "x", type: "Int", direction: "in", metadata: [] });
    const actionDef = stub("ActionDef", { name: "add", members: [pin] });
    const pkg = stub("Package", { name: "P", members: [actionDef] });
    const result = adaptPackage(pkg as never);
    expect(result.actionDefs).toEqual([{
      kind: "actionDef",
      name: "add",
      parameters: [{ kind: "parameter", id: "x", type: "Int", direction: "in", value: undefined }],
    }]);
  });

  it("keeps explicitly declared import visibility", () => {
    const pkg = stub("Package", {
      name: "P",
      members: [
        stub("ImportDeclaration", { path: "A::*", visibility: "private" }),
        stub("ImportDeclaration", { path: "B::X", visibility: "public" }),
      ],
    });
    expect(adaptPackage(pkg as never).imports).toEqual([
      { path: "A::*", visibility: "private" },
      { path: "B::X", visibility: "public" },
    ]);
  });

  it("adapts a PartDef with mixed members", () => {
    const laneMetadata = (memberOrder: number) => [presentationMetadata("FpNodePresentation", {
      laneId: "application",
      laneLabel: "Applications",
      laneOrder: "1",
      laneMemberOrder: String(memberOrder),
    })];
    const port = stub("InlinePort", {
      id: "p1",
      features: [stub("PinDeclaration", { id: "value", direction: "in", type: "Int" })],
      metadata: laneMetadata(0),
    });
    const part = stub("PartUsage", { id: "cpu", ports: [], metadata: laneMetadata(2) });
    const conn = stub("ConnectionUsage", { from: "a", to: "b", metadata: [] });
    const partDef = stub("PartDef", { name: "Board", members: [port, part, conn] });
    const pkg = stub("Package", { name: "P", members: [partDef] });
    const result = adaptPackage(pkg as never);
    const pd = requireAt(result.partDefs, 0);
    expect(pd.ports).toEqual([expect.objectContaining({ id: "p1", direction: "in", type: "Int" })]);
    expect(pd.parts).toHaveLength(1);
    expect(pd.connections).toHaveLength(1);
    expect(pd.lanes).toEqual([{
      kind: "lane",
      id: "application",
      label: "Applications",
      members: ["port:p1", "cpu"],
      memberOrders: [0, 2],
    }]);
    expect(pd.shows).toEqual({});
    expect(pd.tooltips).toEqual({});
  });

  it("adapts an action definition with activity members and ordered lane metadata", () => {
    const action = stub("ActionUsage", { id: "a1" });
    const obj = stub("ItemUsage", {
      id: "o1",
      features: [],
      metadata: [presentationMetadata("FpNodePresentation", {
        role: "value",
        tooltip: "object tip",
        laneId: "plain",
        laneLabel: "Plain values",
        laneOrder: "0",
        laneMemberOrder: "1",
      })],
    });
    const decision = stub("DecisionNode", { id: "d1", features: [] });
    const merge = stub("MergeNode", { id: "m1", features: [] });
    const flow = stub("FlowUsage", {
      from: "a1.out", to: "o1.value",
      metadata: [presentationMetadata("FpEdgePresentation", { label: "lbl" })],
    });
    const succ = stub("SuccessionUsage", { from: "a1", to: "d1", metadata: [] });
    const actDef = stub("ActionDef", {
      name: "myAct",
      members: [action, obj, decision, merge, flow, succ],
    });
    const pkg = stub("Package", { name: "P", members: [actDef] });
    const ad = actionBody(pkg);
    expect(ad.actions).toHaveLength(1);
    expect(ad.items).toHaveLength(1);
    expect(ad.decisions).toHaveLength(1);
    expect(ad.merges).toHaveLength(1);
    expect(ad.flows).toHaveLength(1);
    expect(requireAt(ad.flows, 0).label).toBe("lbl");
    expect(ad.successions).toHaveLength(1);
    expect(ad.lanes).toHaveLength(1);
    expect(requireAt(ad.lanes, 0)).toEqual({
      kind: "lane",
      id: "plain",
      label: "Plain values",
      members: ["o1"],
      memberOrders: [1],
    });
    expect(ad.shows).toEqual({ o1: "value" });
    expect(ad.tooltips).toEqual({ o1: "object tip" });
  });

  it("leaves ActionUsage untyped when no explicit type is provided", () => {
    const action = stub("ActionUsage", { id: "doStuff" });
    const actDef = stub("ActionDef", { name: "A", members: [action] });
    const pkg = stub("Package", { name: "P", members: [actDef] });
    expect(requireAt(actionBody(pkg).actions, 0).type).toBeUndefined();
  });

  it("uses explicit type for ActionUsage when provided", () => {
    const action = stub("ActionUsage", { id: "a", type: "MyAction" });
    const actDef = stub("ActionDef", { name: "A", members: [action] });
    const pkg = stub("Package", { name: "P", members: [actDef] });
    expect(requireAt(actionBody(pkg).actions, 0)).toMatchObject({ type: "MyAction", definition: "MyAction" });
  });

  it("item usage type is undefined when not provided", () => {
    const obj = stub("ItemUsage", { id: "o", features: [] });
    const actDef = stub("ActionDef", { name: "A", members: [obj] });
    const pkg = stub("Package", { name: "P", members: [actDef] });
    expect(requireAt(actionBody(pkg).items, 0)).toMatchObject({ kind: "item", type: undefined });
  });

  it("preserves absent order settings, zero, and explicit lane-member gaps", () => {
    const defaults = requireAt(adaptActivityObjects({}).items, 0);
    expect(defaults.laneOrder).toBeUndefined();
    expect(defaults.laneMemberOrder).toBeUndefined();

    const activity = adaptActivityObjects(
      {
        laneId: "captured",
        laneLabel: "Captured",
        laneOrder: "0",
        laneMemberOrder: "0",
      },
      {
        laneId: "captured",
        laneLabel: "Captured",
        laneOrder: "0",
        laneMemberOrder: "2",
      },
    );
    expect(activity.lanes).toEqual([{
      kind: "lane",
      id: "captured",
      label: "Captured",
      members: ["item-0", "item-1"],
      memberOrders: [0, 2],
    }]);
  });

  it("resolves shared lane settings and counts implicit positions within each lane", () => {
    const activity = adaptActivityObjects(
      { laneId: "a" },
      { laneId: "b", laneLabel: "B" },
      { laneId: "a", laneLabel: "A", laneOrder: "1" },
      { laneId: "a", laneMemberOrder: "4" },
    );
    expect(activity.lanes).toEqual([
      { kind: "lane", id: "b", label: "B", members: ["item-1"] },
      { kind: "lane", id: "a", label: "A", members: ["item-0", "item-2", "item-3"], memberOrders: [0, 1, 4] },
    ]);
  });

  it.each(["laneLabel", "laneOrder"])("rejects conflicting %s settings", field => {
    expect(() => adaptActivityObjects(
      { laneId: "a", laneLabel: "A", laneOrder: "0" },
      { laneId: "a", [field]: "1" },
    )).toThrow(`Conflicting ${field} for lane 'a'`);
  });

  it("reports an unresolved lane reference", () => {
    expect(() => adaptActivityObjects({ laneId: "typo" })).toThrow("Missing laneLabel for lane 'typo'");
  });

  it("uses the first matching presentation field across metadata blocks", () => {
    const object = adaptActivityObjectWithMetadata(
      { role: "value", laneOrder: "0" },
      { role: "type", tooltip: "second block", laneOrder: "Infinity" },
    );

    expect(object.role).toBe("value");
    expect(object.tooltip).toBe("second block");
    expect(object.laneOrder).toBe(0);
  });

  it.each([
    ["laneOrder", "not-a-number"],
    ["laneOrder", "Infinity"],
    ["laneMemberOrder", "NaN"],
    ["laneMemberOrder", ""],
  ])("rejects invalid %s value %j", (field, value) => {
    expect(() => adaptActivityObjects({ [field]: value })).toThrow(
      `Invalid FpNodePresentation.${field} value ${JSON.stringify(value)}`,
    );
  });

  it("rejects an invalid presentation direction with its field and value", () => {
    const view = stub("ViewUsage", {
      id: "diagram",
      viewType: "FpActivityView",
      members: [presentationMetadata("FpViewPresentation", { direction: "sideways" })],
    });
    const pkg = stub("Package", { name: "P", members: [view] });

    expect(() => adaptPackage(pkg as never)).toThrow(
      'Invalid FpViewPresentation.direction value "sideways"',
    );
  });

  it("preserves omitted and valid presentation directions", () => {
    expect(adaptViewDirection()).toBeUndefined();
    expect(adaptViewDirection("LR")).toBe("LR");
    expect(adaptViewDirection("TB")).toBe("TB");
  });

  it("ConnectionUsage adapts its name and edge label", () => {
    const conn = stub("ConnectionUsage", {
      id: "c1", from: "a", to: "b",
      metadata: [presentationMetadata("FpEdgePresentation", { label: "Link" })],
    });
    const partDef = stub("PartDef", { name: "X", members: [conn] });
    const pkg = stub("Package", { name: "P", members: [partDef] });
    const result = adaptPackage(pkg as never);
    const c = requireAt(requireAt(result.partDefs, 0).connections, 0);
    expect(c.id).toBe("c1");
    expect(c.label).toBe("Link");
  });

  it.each([
    ["no feature", []],
    ["two features", [{ direction: "in" }, { direction: "out" }]],
    ["an inout feature", [{ direction: "inout" }]],
  ])("rejects a port with %s", (_, features) => {
    const port = stub("InlinePort", {
      id: "p",
      features: features.map(f => stub("PinDeclaration", { id: "value", ...f })),
      metadata: [],
    });
    const pkg = stub("Package", { name: "P", members: [stub("PartDef", { name: "X", members: [port] })] });
    expect(() => adaptPackage(pkg as never)).toThrow("Port 'p' must own exactly one 'in' or 'out' feature.");
  });
});

// ── View usages ─────────────────────────────────────────────────────────────

describe("adaptPackage views", () => {
  it("keeps every exposure, the rendering, documentation and presentation metadata", () => {
    const view = stub("ViewUsage", {
      viewType: "FpIbdView",
      id: "diagram",
      members: [
        stub("Documentation", { text: "doc /* My Title */" }),
        presentationMetadata("FpViewPresentation", { name: "traverse", direction: "TB" }),
        stub("Expose", { target: "FmapContext" }),
        stub("Expose", { target: "Other" }),
        stub("RenderUsage", { rendering: "fpIbdDiagram" }),
      ],
    });
    const pkg = stub("Package", { name: "Example", members: [view] });
    expect(requireAt(adaptPackage(pkg as never).views, 0)).toEqual({
      id: "diagram",
      packageName: "Example",
      viewType: "FpIbdView",
      exposes: ["FmapContext", "Other"],
      rendering: "fpIbdDiagram",
      title: " My Title ",
      name: "traverse",
      direction: "TB",
    });
  });
});
