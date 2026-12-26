/**
 * SysML v2 subset parser AST types.
 *
 * These are the structures produced by the parser and consumed by graph
 * builders. No rendering or layout code belongs here.
 */

import type { Resolved } from "./namespace.ts";

// ── Shared ─────────────────────────────────────────────────────────────────

export type Role       = "hof" | "type" | "value" | "function" | "initial" | "final" | "decision" | "merge" | "note";
export type DiagramType = "ibd" | "activity";
export type LayoutDirection = "LR" | "TB";

/** Presentation metadata read from `@FpNodePresentation`. */
export interface NodePresentation {
  label?: string;
  typeLabel?: string;
  role?: Role;
  tooltip?: string;
  laneId?: string;
  laneLabel?: string;
  laneSlot?: number;
}

/** A diagram element that has an identifier and presentation metadata. */
export interface PresentedNode extends NodePresentation {
  id: string;
}

/** Lookup tables from node id to presentation role and tooltip. */
export interface PresentationMaps {
  shows: Record<string, Role>;
  tooltips: Record<string, string>;
}

/** Source and target ids of a connection, flow, or succession. */
export interface Endpoints {
  from: string;
  to: string;
}

interface TypedFeature {
  /** The type reference as written, used for display. */
  type?: string;
  typeDefinition?: Resolved;
}

// ── IBD AST ────────────────────────────────────────────────────────────────

export interface PortDef {
  kind: "portDef";
  name: string;
}

export interface DirectedFeature extends TypedFeature {
  id: string;
  direction: "in" | "out" | "inout";
  value?: string;
}

export interface PortUsage extends PresentedNode, TypedFeature {
  kind: "port";
  direction?: "in" | "out" | "inout";
}

export interface PartUsage extends PresentedNode, TypedFeature {
  kind: "part";
  ports: PortUsage[];
}

export interface ConnectionUsage extends Endpoints {
  kind: "connection";
  id?: string;
  label?: string;
}

export interface PartDef extends PresentationMaps {
  kind: "partDef";
  name: string;
  parts: PartUsage[];
  ports: PortUsage[];
  connections: ConnectionUsage[];
  notes: NoteUsage[];
  lanes?: LaneBlock[];
}

// ── Action AST ─────────────────────────────────────────────────────────────

/** A directed parameter of an action definition. */
export interface Parameter extends DirectedFeature, NodePresentation {
  kind: "parameter";
}

export interface ActionDef {
  kind: "actionDef";
  name: string;
  parameters: Parameter[];
  /** Owned actions, items, control nodes, and relationships; absent for a signature-only definition. */
  body?: ActionBody;
}

export interface ActionUsage extends PresentedNode {
  kind: "action";
  /** The type reference as written, used for display. */
  type?: string;
  /** Qualified name of the linked action definition. */
  definition?: string;
}

export interface ItemUsage extends PresentedNode, TypedFeature {
  kind: "item";
  features?: DirectedFeature[];
}

export interface AttributeUsage extends PresentedNode, TypedFeature {
  kind: "attribute";
  /** Decimal literal text, preserved without number conversion. */
  value: string;
  features?: DirectedFeature[];
}

/** Decision and merge nodes differ only by `kind`. */
export interface ControlNode<K extends "decision" | "merge"> extends PresentedNode {
  kind: K;
  features?: DirectedFeature[];
}

export type DecisionNode = ControlNode<"decision">;
export type MergeNode = ControlNode<"merge">;

export interface FlowUsage extends Endpoints {
  kind: "flow";
  id?: string;
  label?: string;
}

export interface SuccessionUsage extends Endpoints {
  kind: "succession";
  guard?: { condition: string; negated: boolean };
  label?: string;
}

/**
 * A free-floating annotation pinned to an existing node (UML-style note).
 * Renders as a yellow corner-folded rectangle with a dashed line to the
 * target node.  `text` may contain `\n` for line breaks.
 */
export interface NoteUsage extends PresentedNode {
  kind:   "note";
  target: string;   // id of the node this note is anchored to
  text:   string;
}

/**
 * A swimlane: a labelled horizontal band that visually groups a set of
 * nodes.  Lanes are decoration only — they draw a titled rectangle behind
 * their members but do not themselves participate in flow.  Cross-lane
 * edges (e.g. an HOF in the top lane feeding into a `bind` in the bottom
 * lane) are routed normally by the layout engine.
 */
export interface LaneBlock {
  kind:    "lane";
  id:      string;
  label?:  string;
  members: string[];
  memberSlots?: number[];
}

export interface ActionBody extends PresentationMaps {
  actions: ActionUsage[];
  /** Item and attribute usages, in source order. */
  items: (ItemUsage | AttributeUsage)[];
  decisions: DecisionNode[];
  merges: MergeNode[];
  flows: FlowUsage[];
  successions: SuccessionUsage[];
  notes: NoteUsage[];
  lanes: LaneBlock[];
}

// ── Package / Model ────────────────────────────────────────────────────────

export interface ImportDecl {
  path: string;
  visibility: "public" | "private";
}

export interface PackageDecl {
  name: string;
  imports: ImportDecl[];
  portDefs: PortDef[];
  partDefs: PartDef[];
  actionDefs: ActionDef[];
  views: ViewUsage[];
}

/** A view usage; linked references hold qualified names. */
export interface ViewUsage {
  id: string;
  packageName: string;
  viewType: string;
  exposes: string[];
  rendering?: string;
  title?: string;
  name?: string;
  direction?: LayoutDirection;
  alignLaneColumns?: boolean;
}

/** Renderer input derived from one view; not part of the SysML model. */
export interface DiagramMeta extends PresentationMaps {
  diagType: DiagramType;
  title?: string;
  /** Short operation name for the activity-frame tab label (e.g. "traverse") */
  name?: string;
  /** Layout direction: "LR" (default, left→right) or "TB" (top→bottom) */
  direction?: LayoutDirection;
  alignLaneColumns?: boolean;
}

export interface Model {
  packages: PackageDecl[];
}
