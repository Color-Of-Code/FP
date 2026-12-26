import type {
  ControlFlowEdge,
  GNode,
  NoteAttachmentEdge,
  ObjectFlowEdge,
} from "../types.ts";

export interface NodeFixtureOptions extends Partial<GNode> {
  readonly kind?: GNode["kind"];
  readonly id: string;
}

export function nodeFixture(
  id: string,
  overrides: Partial<GNode> = {},
): GNode {
  return {
    id,
    label: id,
    kind: "object",
    isHof: false,
    x: 0,
    y: 0,
    w: 40,
    h: 30,
    inPins: [],
    outPins: [],
    ...overrides,
  };
}

export function action(
  id: string,
  overrides: Partial<GNode> = {},
): GNode {
  return nodeFixture(id, {
    kind: "action",
    w: 60,
    h: 30,
    inPins: [],
    outPins: [],
    ...overrides,
  });
}

export function objectFlow(
  from: string,
  to: string,
  overrides: Partial<ObjectFlowEdge> = {},
): ObjectFlowEdge {
  return { kind: "objectFlow", isHof: false, from, to, ...overrides };
}

export function controlFlow(
  from: string,
  to: string,
  overrides: Partial<ControlFlowEdge> = {},
): ControlFlowEdge {
  return { kind: "controlFlow", from, to, ...overrides };
}

export function noteAttachment(from: string, to: string): NoteAttachmentEdge {
  return { kind: "noteAttachment", from, to };
}
