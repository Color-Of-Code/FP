/**
 * SysML v2 subset parser AST types.
 *
 * These are the structures produced by the parser and consumed by graph
 * builders. No rendering or layout code belongs here.
 */

// ── Shared ─────────────────────────────────────────────────────────────────

export type Role       = "hof" | "type" | "value" | "function" | "initial" | "final" | "decision" | "merge" | "note";
export type DiagramType = "ibd" | "activity";

/** Presentation metadata read from `@FpNodePresentation`. */
export interface NodePresentation {
  label?: string;
  typeLabel?: string;
  role?: Role;
  tooltip?: string;
  laneId?: string;
  laneLabel?: string;
  laneOrder?: number;
  laneMemberOrder?: number;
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

// ── IBD AST ────────────────────────────────────────────────────────────────

export interface PortDef {
  kind: "portDef";
  name: string;
}

export interface DirectedFeature {
  id: string;
  direction: "in" | "out" | "inout";
  type?: string;
  value?: string;
}

export interface PortUsage extends PresentedNode {
  kind: "port";
  type?: string;
  direction?: "in" | "out" | "inout";
}

export interface PartUsage extends PresentedNode {
  kind: "part";
  type?: string;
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

// ── Activity AST ───────────────────────────────────────────────────────────

export interface ActionDef {
  kind: "actionDef";
  name: string;
  pins: PortUsage[];
  activity?: ActivityDef;
}

export interface ActionUsage extends PresentedNode {
  kind: "action";
  type?: string;
}

export interface ObjectNode extends PresentedNode {
  kind: "object";
  type?: string;
  /** Decimal literal text, preserved without number conversion. */
  value?: string;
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
  memberOrders?: number[];
}

export interface ActivityDef extends PresentationMaps {
  kind: "activityDef";
  name: string;
  actions: ActionUsage[];
  objects: ObjectNode[];
  decisions: DecisionNode[];
  merges: MergeNode[];
  flows: FlowUsage[];
  successions: SuccessionUsage[];
  notes: NoteUsage[];
  lanes: LaneBlock[];
}

// ── Package / Model ────────────────────────────────────────────────────────

export interface PackageDecl {
  name: string;
  portDefs: PortDef[];
  partDefs: PartDef[];
  actionDefs: ActionDef[];
  activityDefs: ActivityDef[];
  views: ViewUsage[];
}

export interface ViewUsage {
  id: string;
  packageName: string;
  viewType: string;
  expose?: string;
  rendering?: string;
  title?: string;
  name?: string;
  direction?: "LR" | "TB";
  alignLaneColumns?: boolean;
}

export interface DiagramMeta extends PresentationMaps {
  diagType: DiagramType;
  title?: string;
  /** Short operation name for the activity-frame tab label (e.g. "traverse") */
  name?: string;
  /** Layout direction: "LR" (default, left→right) or "TB" (top→bottom) */
  direction?: "LR" | "TB";
  alignLaneColumns?: boolean;
  render?: string;
}

export interface Model {
  packages: PackageDecl[];
  diagram: DiagramMeta;
}
