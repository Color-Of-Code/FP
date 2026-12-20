import type { GEdge, GNode } from "../types.ts";

/** A routed polyline with start and end points, or empty when the edge was skipped. */
export type EdgePolyline = readonly (readonly [number, number])[];

export interface RoutedEdge {
  readonly edge: GEdge;
  readonly path: EdgePolyline;
}

/** A placement attempt translated back from ELK into domain graph data. */
export interface PlacementCandidate {
  width?: number;
  height?: number;
  positioned: GNode[];
  routedEdges: RoutedEdge[];
}

/** Definition of a swimlane for the layout engine. */
export interface LaneSpec {
  id:      string;
  label?:  string;
  members: string[];
  /** Shared columns (LR) or rows (TB) for aligned views; otherwise members are only ordered. */
  memberOrders?: number[];
}

/** Geometry of one rendered lane band (absolute SVG coordinates). */
export interface LaneGeom {
  id:     string;
  label?: string;
  x:      number;
  y:      number;
  w:      number;
  h:      number;
}

export interface LayoutResult {
  width:  number;
  height: number;
  /** Positioned nodes with updated x/y centre coordinates. */
  nodes:    GNode[];
  /** Edges in input order, including skipped edges with empty paths. */
  routedEdges: RoutedEdge[];
  /** Geometry for each lane band, in lane-declaration order. Empty when no lanes. */
  lanes:    LaneGeom[];
}
