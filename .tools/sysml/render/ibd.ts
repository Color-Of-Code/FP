/**
 * Internal Block Diagram renderer.
 *
 * Converts a PartDef + DiagramMeta into an SVG inner fragment showing parts
 * as nodes connected by flows, wrapped in a «block» boundary with port squares
 * on the left (in) and right (out) edges.  Connections may target typed part
 * ports (`part.port`) and block-boundary ports.
 */

import {
  type PartDef, type DiagramMeta, type PortUsage, PIN_SZ, COL, theme,
} from "../types.ts";
import { layoutGraph, straightenHorizontalInputs } from "../layout/index.ts";
import { shiftCoordinates } from "../layout/coordinates.ts";
import { boundaryPortNodeId, buildIbdGraph } from "../build/ibd.ts";
import { appendDiagramFrame } from "./frame.ts";
import { appendDiagramElements } from "./diagram.ts";
import { appendElement, appendGroup, appendText, type SvgParent } from "../lib/svg.ts";
import type { RenderPlan } from "./title.ts";

// ── IBD port squares ───────────────────────────────────────────────────────

const PORT_LABEL_CHAR_W = 5.4; // 9pt sans-serif
const PORT_LABEL_GAP    = 3;

const portLabel = (p: PortUsage): string => `${p.id} : ${p.type}`;

/** Horizontal room needed outside the frame for one side's port labels. */
const labelRoom = (ports: readonly PortUsage[]): number =>
  ports.length === 0
    ? 0
    : Math.ceil(Math.max(...ports.map(p => portLabel(p).length)) * PORT_LABEL_CHAR_W)
      + PIN_SZ / 2 + PORT_LABEL_GAP + 4;

/** Append one boundary-port square straddling the block frame at (cx, cy). */
function appendPortSquare(
  parent: SvgParent,
  p: PortUsage,
  side: "left" | "right",
  cx: number,
  cy: number,
): void {
  const portGroup = appendGroup(parent, { class: `port port-${side}` }, p.tooltip);
  appendElement(portGroup, "rect", {
    x: cx - PIN_SZ / 2,
    y: cy - PIN_SZ / 2,
    width: PIN_SZ,
    height: PIN_SZ,
    fill: COL.pinFill,
    stroke: COL.pinStroke,
    "stroke-width": 1.5,
  });
  appendText(portGroup, portLabel(p), {
    x: side === "left" ? cx - PIN_SZ / 2 - PORT_LABEL_GAP : cx + PIN_SZ / 2 + PORT_LABEL_GAP,
    y: cy - PIN_SZ / 2 - 2,
    "font-size": 9,
    "font-family": theme.fontFamily,
    "text-anchor": side === "left" ? "end" : "start",
    fill: COL.portLabel,
  });
}

// ── IBD renderer ──────────────────────────────────────────────────────────

/** Outer margin between the block frame and the ELK-laid graph.  The
 *  vertical margin leaves room for the frame tab; ELK internal padding
 *  handles the gap between nodes. */
const MARGIN_X = 40;
const MARGIN_Y = 18;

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
  const { nodes, edges: pinnedEdges, lanes: laneSpecs, inPorts, outPorts } = buildIbdGraph(partDef, diagram);

  // ── Layout ─────────────────────────────────────────────────────────────
  const layout = await layoutGraph(nodes, pinnedEdges, "LR", laneSpecs);
  const { width: innerW, height: innerH, nodes: positioned, edgePaths, lanes } =
    laneSpecs.length === 0 ? straightenHorizontalInputs(layout, pinnedEdges) : layout;
  const { shiftedNodes, shiftedPaths, shiftedLanes } =
    shiftCoordinates(positioned, edgePaths, lanes, MARGIN_X, MARGIN_Y);

  const frameW = innerW + 2 * MARGIN_X;
  const frameH = innerH + 2 * MARGIN_Y;
  const leftRoom  = labelRoom(inPorts);
  const rightRoom = labelRoom(outPorts);

  // Snap boundary-port nodes onto the frame and stretch their edges to it.
  const portY = new Map(shiftedNodes.filter(n => n.boundaryPort).map(n => [n.id, n.y]));
  const snappedPaths = pinnedEdges.map((e, i) =>
    (shiftedPaths[i] ?? []).map((p, j, pts) => {
      if (j === 0 && portY.has(e.from)) return [PIN_SZ / 2, p[1]] as const;
      if (j === pts.length - 1 && portY.has(e.to)) return [frameW - PIN_SZ / 2, p[1]] as const;
      return p;
    }));
  const edgeYOf = (id: string, end: "first" | "last"): number | undefined => {
    const i = pinnedEdges.findIndex(e => (end === "first" ? e.from : e.to) === id);
    const pts = snappedPaths[i];
    return (end === "first" ? pts?.[0] : pts?.at(-1))?.[1];
  };
  const portCenter = (p: PortUsage, idx: number, all: readonly PortUsage[]): number => {
    const id = boundaryPortNodeId(p.id);
    return edgeYOf(id, p.direction === "out" ? "last" : "first")
      ?? portY.get(id)
      ?? frameH * (idx + 1) / (all.length + 1);
  };

  return {
    width: leftRoom + frameW + rightRoom,
    height: frameH,
    draw(parent) {
      const block = leftRoom > 0
        ? appendGroup(parent, { transform: `translate(${leftRoom},0)` })
        : parent;
      appendDiagramFrame(block, "block", partDef.name, frameW, frameH);
      appendDiagramElements(
        block,
        shiftedNodes.filter(n => !n.boundaryPort),
        pinnedEdges,
        snappedPaths,
        shiftedLanes,
        true,
      );
      inPorts.forEach((p, i) => {
        appendPortSquare(block, p, "left", 0, portCenter(p, i, inPorts));
      });
      outPorts.forEach((p, i) => {
        appendPortSquare(block, p, "right", frameW, portCenter(p, i, outPorts));
      });
    },
  };
}
