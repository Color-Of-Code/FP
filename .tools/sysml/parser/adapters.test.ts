import { describe, it, expect } from "vitest";
import { strOrIdent, optionalStrOrIdent, adaptPackage, adaptDiagramMeta } from "./adapters.ts";
import { requireAt } from "../lib/fp.ts";

// ── strOrIdent ──────────────────────────────────────────────────────────────

describe("strOrIdent", () => {
  it("returns bare identifiers unchanged", () => {
    expect(strOrIdent("foo")).toBe("foo");
  });

  it("strips surrounding quotes", () => {
    expect(strOrIdent('"hello"')).toBe("hello");
  });

  it("unescapes backslash-quotes inside quoted strings", () => {
    expect(strOrIdent('"say \\"hi\\""')).toBe('say "hi"');
  });

  it("returns empty string for undefined", () => {
    expect(strOrIdent(undefined)).toBe("");
  });

  it("returns empty string for empty string", () => {
    expect(strOrIdent("")).toBe("");
  });
});

// ── optionalStrOrIdent ──────────────────────────────────────────────────────

describe("optionalStrOrIdent", () => {
  it("normalises a defined value", () => {
    expect(optionalStrOrIdent('"quoted"')).toBe("quoted");
  });

  it("returns undefined for undefined input when no fallback", () => {
    expect(optionalStrOrIdent(undefined)).toBeUndefined();
  });

  it("returns fallback for undefined input", () => {
    expect(optionalStrOrIdent(undefined, "fb")).toBe("fb");
  });

  it("ignores fallback when value is defined", () => {
    expect(optionalStrOrIdent("x", "fb")).toBe("x");
  });
});

// ── adaptPackage (integration via Langium round-trip) ───────────────────────

// Minimal synthetic AST stubs — just enough for the adapter to process.
// Uses the $type discriminator that Langium's generated isX guards check.

const stub = (type: string, props: Record<string, unknown> = {}): Record<string, unknown> =>
  ({ $type: type, ...props });

const presentationMetadata = (
  name: string,
  fields: Record<string, string>,
): Record<string, unknown> =>
  stub("NodeMetadata", {
    name,
    fields: Object.entries(fields).map(([key, value]) => stub("MetadataField", { key, value })),
  });

function adaptActivityObjects(...fields: Record<string, string>[]) {
  const items = fields.map((metadata, index) =>
    stub("ItemUsage", {
      id: `item-${index}`,
      metadata: [presentationMetadata("FpNodePresentation", metadata)],
    }),
  );
  const action = stub("ActionDef", { name: "Example", members: items });
  const pkg = stub("Package", { name: "P", members: [action] });
  return requireAt(adaptPackage(pkg as never).activityDefs, 0);
}

function adaptActivityObjectWithMetadata(...blocks: Record<string, string>[]) {
  const item = stub("ItemUsage", {
    id: "item",
    metadata: blocks.map(fields => presentationMetadata("FpNodePresentation", fields)),
  });
  const action = stub("ActionDef", { name: "Example", members: [item] });
  const pkg = stub("Package", { name: "P", members: [action] });
  return requireAt(requireAt(adaptPackage(pkg as never).activityDefs, 0).objects, 0);
}

function adaptViewDirection(direction?: string): string | undefined {
  const fields: Record<string, string> = direction === undefined ? {} : { direction };
  const view = stub("ViewUsage", {
    id: "diagram",
    viewType: "FpActivityView",
    members: [],
    metadata: [presentationMetadata("FpViewPresentation", fields)],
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
      portDefs: [],
      partDefs: [],
      actionDefs: [],
      activityDefs: [],
      views: [],
    });
  });

  it("adapts a PortDef member", () => {
    const portDef = stub("PortDef", { name: "Eth" });
    const pkg = stub("Package", { name: "P", members: [portDef] });
    const result = adaptPackage(pkg as never);
    expect(result.portDefs).toEqual([{ kind: "portDef", name: "Eth" }]);
  });

  it("adapts an ActionDef with pins", () => {
    const pin = stub("PinDeclaration", { id: "x", type: '"Int"', direction: "in" });
    const actionDef = stub("ActionDef", { name: "add", members: [pin] });
    const pkg = stub("Package", { name: "P", members: [actionDef] });
    const result = adaptPackage(pkg as never);
    expect(result.actionDefs).toEqual([{
      kind: "actionDef",
      name: "add",
      pins: [{ kind: "port", id: "x", type: "Int", direction: "in" }],
      activity: undefined,
    }]);
  });

  it("adapts a PartDef with mixed members", () => {
    const laneMetadata = (memberOrder: number) => [stub("NodeMetadata", {
      name: "FpNodePresentation",
      fields: [
        stub("MetadataField", { key: "laneId", value: '"application"' }),
        stub("MetadataField", { key: "laneLabel", value: '"Applications"' }),
        stub("MetadataField", { key: "laneOrder", value: '"1"' }),
        stub("MetadataField", { key: "laneMemberOrder", value: `"${memberOrder}"` }),
      ],
    })];
    const port = stub("InlinePort", { id: "p1", direction: "in", metadata: laneMetadata(0) });
    const part = stub("PartUsage", { id: "cpu", ports: [], metadata: laneMetadata(2) });
    const conn = stub("ConnectionUsage", { from: "a", to: "b" });
    const note = stub("NoteUsage", { id: "n1", target: "cpu", text: "note" });
    const partDef = stub("PartDef", { name: "Board", members: [port, part, conn, note] });
    const pkg = stub("Package", { name: "P", members: [partDef] });
    const result = adaptPackage(pkg as never);
    const pd = requireAt(result.partDefs, 0);
    expect(pd.ports).toHaveLength(1);
    expect(pd.parts).toHaveLength(1);
    expect(pd.connections).toHaveLength(1);
    expect(pd.notes).toHaveLength(1);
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
      metadata: [stub("NodeMetadata", {
        name: "FpNodePresentation",
        fields: [
          stub("MetadataField", { key: "role", value: '"value"' }),
          stub("MetadataField", { key: "tooltip", value: '"object tip"' }),
          stub("MetadataField", { key: "laneId", value: '"plain"' }),
          stub("MetadataField", { key: "laneLabel", value: '"Plain values"' }),
          stub("MetadataField", { key: "laneOrder", value: '"0"' }),
          stub("MetadataField", { key: "laneMemberOrder", value: '"1"' }),
        ],
      })],
    });
    const decision = stub("DecisionNode", { id: "d1" });
    const merge = stub("MergeNode", { id: "m1" });
    const flow = stub("FlowUsage", { from: "a1", to: "o1", label: '"lbl"' });
    const succ = stub("SuccessionUsage", { from: "a1", to: "d1" });
    const note = stub("NoteUsage", { id: "n1", target: "a1", text: "txt" });
    const actDef = stub("ActionDef", {
      name: "myAct",
      members: [action, obj, decision, merge, flow, succ, note],
    });
    const pkg = stub("Package", { name: "P", members: [actDef] });
    const result = adaptPackage(pkg as never);
    const ad = requireAt(result.activityDefs, 0);
    expect(ad.kind).toBe("activityDef");
    expect(ad.name).toBe("myAct");
    expect(ad.actions).toHaveLength(1);
    expect(ad.objects).toHaveLength(1);
    expect(ad.decisions).toHaveLength(1);
    expect(ad.merges).toHaveLength(1);
    expect(ad.flows).toHaveLength(1);
    expect(requireAt(ad.flows, 0).label).toBe("lbl");
    expect(ad.successions).toHaveLength(1);
    expect(ad.notes).toHaveLength(1);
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
    const result = adaptPackage(pkg as never);
    expect(requireAt(requireAt(result.activityDefs, 0).actions, 0).type).toBeUndefined();
  });

  it("uses explicit type for ActionUsage when provided", () => {
    const action = stub("ActionUsage", { id: "a", type: '"MyAction"' });
    const actDef = stub("ActionDef", { name: "A", members: [action] });
    const pkg = stub("Package", { name: "P", members: [actDef] });
    const result = adaptPackage(pkg as never);
    expect(requireAt(requireAt(result.activityDefs, 0).actions, 0).type).toBe("MyAction");
  });

  it("ObjectNode type is undefined when not provided", () => {
    const obj = stub("ItemUsage", { id: "o" });
    const actDef = stub("ActionDef", { name: "A", members: [obj] });
    const pkg = stub("Package", { name: "P", members: [actDef] });
    const result = adaptPackage(pkg as never);
    expect(requireAt(requireAt(result.activityDefs, 0).objects, 0).type).toBeUndefined();
  });

  it("preserves absent order settings, zero, and explicit lane-member gaps", () => {
    const defaults = requireAt(adaptActivityObjects({}).objects, 0);
    expect(defaults.laneOrder).toBeUndefined();
    expect(defaults.laneMemberOrder).toBeUndefined();

    const activity = adaptActivityObjects(
      {
        laneId: '"captured"',
        laneLabel: '"Captured"',
        laneOrder: '"0"',
        laneMemberOrder: '"0"',
      },
      {
        laneId: '"captured"',
        laneLabel: '"Captured"',
        laneOrder: '"0"',
        laneMemberOrder: '"2"',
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

  it("uses the first matching presentation field across metadata blocks", () => {
    const object = adaptActivityObjectWithMetadata(
      { role: '"value"', laneOrder: '"0"' },
      { role: '"type"', tooltip: '"second block"', laneOrder: '"Infinity"' },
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
    expect(() => adaptActivityObjects({ [field]: JSON.stringify(value) })).toThrow(
      `Invalid FpNodePresentation.${field} value ${JSON.stringify(value)}`,
    );
  });

  it("rejects an invalid presentation direction with its field and value", () => {
    const view = stub("ViewUsage", {
      id: "diagram",
      viewType: "FpActivityView",
      members: [],
      metadata: [presentationMetadata("FpViewPresentation", { direction: '"sideways"' })],
    });
    const pkg = stub("Package", { name: "P", members: [view] });

    expect(() => adaptPackage(pkg as never)).toThrow(
      'Invalid FpViewPresentation.direction value "sideways"',
    );
  });

  it("preserves omitted and valid presentation directions", () => {
    expect(adaptViewDirection()).toBeUndefined();
    expect(adaptViewDirection('"LR"')).toBe("LR");
    expect(adaptViewDirection('"TB"')).toBe("TB");
  });

  it("ConnectionUsage adapts via and label", () => {
    const conn = stub("ConnectionUsage", {
      cid: "c1", from: "a", to: "b", via: "p", label: '"Link"',
    });
    const partDef = stub("PartDef", { name: "X", members: [conn] });
    const pkg = stub("Package", { name: "P", members: [partDef] });
    const result = adaptPackage(pkg as never);
    const c = requireAt(requireAt(result.partDefs, 0).connections, 0);
    expect(c.id).toBe("c1");
    expect(c.via).toBe("p");
    expect(c.label).toBe("Link");
  });
});

// ── adaptDiagramMeta ────────────────────────────────────────────────────────

describe("adaptDiagramMeta", () => {
  it("returns defaults for undefined input", () => {
    const result = adaptDiagramMeta(undefined, undefined);
    expect(result).toEqual({ diagType: "activity", shows: {}, tooltips: {} });
  });

  it("uses the standard view type, documentation and presentation metadata", () => {
    const view = stub("ViewUsage", {
      viewType: "FpIbdView",
      id: "diagram",
      packageName: "Example",
      rendering: "fpIbdDiagram",
      title: "My Title",
      name: "traverse",
      direction: "TB",
      expose: "FmapContext",
      members: [
        stub("Expose", { target: "FmapContext" }),
        stub("RenderUsage", { rendering: "fpIbdDiagram" }),
      ],
    });
    const graph = {
      shows: { f_val: "hof" },
      tooltips: { f_val: "function value" },
    };
    const result = adaptDiagramMeta(view as never, graph as never);
    expect(result.diagType).toBe("ibd");
    expect(result.title).toBe("My Title");
    expect(result.name).toBe("traverse");
    expect(result.direction).toBe("TB");
    expect(result.render).toBe("FmapContext");
    expect(result.shows).toEqual({ f_val: "hof" });
    expect(result.tooltips).toEqual({ f_val: "function value" });
  });
});
