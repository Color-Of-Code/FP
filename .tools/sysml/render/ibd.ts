/**
 * Internal Block Diagram renderer.
 *
 * Converts a PartDef + DiagramMeta into an SVG inner fragment showing parts
 * as nodes connected by flows, wrapped in a «block» boundary with port squares
 * on the left (in) and right (out) edges.  Connections may target typed part
 * ports (`part.port`) and block-boundary ports.
 */

import {
  type PartDef, type DiagramMeta, type PortUsage, PIN_SZ, COL, theme, FRAME_TAB_H,
} from "../types.ts";
import { layoutGraph, straightenHorizontalInputs } from "../layout/index.ts";
import { shiftCoordinates } from "../layout/coordinates.ts";
import { boundaryPortNodeId, buildIbdGraph, structureLabel } from "../build/ibd.ts";
import { diagramFrame } from "./frame.ts";
import { diagramElements } from "./diagram.ts";
import { displayName } from "../model/names.ts";
import { permits } from "../model/directions.ts";
import { svgElement, svgGroup, svgText, type SvgChild } from "../lib/svg.ts";
import type { RenderPlan } from "./title.ts";

// ── IBD port squares ───────────────────────────────────────────────────────

const PORT_LABEL_CHAR_W = 5.4; // 9pt sans-serif
const PORT_LABEL_GAP    = 3;

/** Horizontal room needed outside the frame for one side's port labels. */
const labelRoom = (ports: readonly PortUsage[]): number =>
  ports.length === 0
    ? 0
    : Math.ceil(Math.max(...ports.map(p => structureLabel(p).length)) * PORT_LABEL_CHAR_W)
      + PIN_SZ / 2 + PORT_LABEL_GAP + 4;

/** Append one boundary-port square straddling the block frame at (cx, cy). */
function portSquare(
  p: PortUsage,
  side: "left" | "right",
  cx: number,
  cy: number,
): SvgChild {
  const label = structureLabel(p);
  return svgGroup({ class: `port port-${side}` }, [
    p.tooltip ? svgText(p.tooltip, {}, "title") : null,
    svgElement("rect", {
      x: cx - PIN_SZ / 2,
      y: cy - PIN_SZ / 2,
      width: PIN_SZ,
      height: PIN_SZ,
      fill: COL.pinFill,
      stroke: COL.pinStroke,
      "stroke-width": 1.5,
    }),
    label ? svgText(label, {
      x: side === "left" ? cx - PIN_SZ / 2 - PORT_LABEL_GAP : cx + PIN_SZ / 2 + PORT_LABEL_GAP,
      y: cy - PIN_SZ / 2 - 2,
      "font-size": 9,
      "font-family": theme.fontFamily,
      "text-anchor": side === "left" ? "end" : "start",
      fill: COL.portLabel,
    }) : null,
  ]);
}

// ── IBD renderer ──────────────────────────────────────────────────────────

/** Outer margin between the block frame and the ELK-laid graph.  The
 *  vertical margin leaves room for the frame tab; ELK internal padding
 *  handles the gap between nodes. */
const MARGIN_X = 40;
const MARGIN_Y = 18;
/** Lanes start at the top of the laid-out graph, so they need clearance below the frame tab. */
const LANE_TAB_GAP = 4;

/**
 * Build the render plan for one IBD.
 *
 * Boundary ports (`port in|out x : T` directly in the part def) are real
 * connection endpoints: they are laid out as tiny nodes in the first / last
 * layer, then snapped onto the block frame.  Ports declared inside a part
 * usage become pins on that part, addressable as `part.port`.
 */
export async function renderIbd(
  partDef: PartDef,
  diagram: DiagramMeta,
): Promise<RenderPlan> {
  const { nodes, edges, lanes: laneSpecs, inPorts, outPorts } = buildIbdGraph(partDef, diagram);

  // ── Layout ─────────────────────────────────────────────────────────────
  const layout = await layoutGraph(nodes, edges, "LR", laneSpecs);
  const { width: innerW, height: innerH, nodes: positioned, routedEdges, lanes } =
    laneSpecs.length === 0 ? straightenHorizontalInputs(layout) : layout;
  const marginTop = lanes.length > 0 ? FRAME_TAB_H + LANE_TAB_GAP : MARGIN_Y;
  const { shiftedNodes, shiftedEdges, shiftedLanes } =
    shiftCoordinates(positioned, routedEdges, lanes, MARGIN_X, marginTop);

  const frameW = innerW + 2 * MARGIN_X;
  const frameH = innerH + marginTop + MARGIN_Y;
  const leftRoom  = labelRoom(inPorts);
  const rightRoom = labelRoom(outPorts);

  // Snap boundary-port nodes onto the frame and stretch their edges to it.
  const portY = new Map(shiftedNodes.filter(n => n.boundaryPort).map(n => [n.id, n.y]));
  const snappedEdges = shiftedEdges.map(({ edge, path }) => ({
    edge,
    path: path.map((p, j) => {
      if (j === 0 && portY.has(edge.from)) return [PIN_SZ / 2, p[1]] as const;
      if (j === path.length - 1 && portY.has(edge.to)) return [frameW - PIN_SZ / 2, p[1]] as const;
      return p;
    }),
  }));
  const edgeYOf = (id: string, end: "first" | "last"): number | undefined => {
    const wire = snappedEdges.find(({ edge }) => (end === "first" ? edge.from : edge.to) === id);
    return (end === "first" ? wire?.path[0] : wire?.path.at(-1))?.[1];
  };
  const portCenter = (p: PortUsage, idx: number, all: readonly PortUsage[]): number => {
    const id = boundaryPortNodeId(p.id);
    return edgeYOf(id, permits(p.direction, "out") ? "last" : "first")
      ?? portY.get(id)
      ?? frameH * (idx + 1) / (all.length + 1);
  };

  return {
    width: leftRoom + frameW + rightRoom,
    height: frameH,
    draw: (): SvgChild => {
      const block = [
        diagramFrame("block", displayName(partDef.name), frameW, frameH),
        diagramElements(
          shiftedNodes.filter(n => !n.boundaryPort),
          snappedEdges,
          shiftedLanes,
          true,
        ),
        inPorts.map((p, i) => portSquare(p, "left", 0, portCenter(p, i, inPorts))),
        outPorts.map((p, i) => portSquare(p, "right", frameW, portCenter(p, i, outPorts))),
      ];
      return leftRoom > 0
        ? svgGroup({ transform: `translate(${leftRoom},0)` }, block)
        : block;
    },
  };
}
