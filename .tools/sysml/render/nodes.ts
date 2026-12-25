/**
 * SVG descriptions for all graph node types.
 *
 *   action    — rounded rectangle with in/out pin squares
 *   object    — plain rectangle, optional «stereotype» line
 *   initial   — filled black circle
 *   final     — bull's-eye (outer circle + inner filled circle)
 *   decision  — yellow diamond (decision node)
 *   merge     — yellow diamond (merge node)
 */

import {
  type GNode, pinLabel,
  ACTION_RX, PIN_SZ,
  INIT_R, FINAL_R, FINAL_R_INNER,
  COL, theme,
} from "../types.ts";
import {
  pinBox, pinLabelAttrs, pinPlacementForNode, type PinDirection,
} from "../layout/pin-geometry.ts";
import { svgElement, svgGroup, svgText, type SvgElement } from "../lib/svg.ts";
import { ACTION_LINE_HEIGHT, NOTE_LINE_HEIGHT, PIN_LABEL_FONT_SIZE } from "../model/measurement.ts";

export { pinPlacementForSlot } from "../layout/pin-geometry.ts";

const centeredLabel = (fontSize: number, fill: string) => ({
  "text-anchor": "middle",
  "font-size": fontSize,
  "font-family": theme.fontFamily,
  "dominant-baseline": "middle",
  fill,
});

function pinGroup(n: GNode, pin: string, direction: PinDirection, showLabel: boolean): SvgElement {
  const placement = pinPlacementForNode(n, direction, pin);
  if (!placement) return svgGroup();
  const box = pinBox(n, placement);
  const px = box.x - box.w / 2;
  const py = box.y - box.h / 2;
  const label = pinLabel(n, direction, pin);
  return svgGroup({ class: `pin pin-${direction}` }, [
    svgElement("rect", {
      x: px,
      y: py,
      width: PIN_SZ,
      height: PIN_SZ,
      fill: COL.pinFill,
      stroke: COL.pinStroke,
      "stroke-width": 1,
    }),
    showLabel && label
      ? svgText(label, {
          ...pinLabelAttrs(n, placement),
          "font-size": PIN_LABEL_FONT_SIZE,
          "font-family": theme.fontFamily,
          fill: COL.pinLabel,
        })
      : null,
  ]);
}

function actionNode(n: GNode): SvgElement {
  const nameLines = n.label.split("\n");
  return svgGroup({ class: "action-node" }, [
    n.tooltip ? svgText(n.tooltip, {}, "title") : null,
    svgElement("rect", {
      x: n.x - n.w / 2,
      y: n.y - n.h / 2,
      width: n.w,
      height: n.h,
      rx: ACTION_RX,
      fill: COL.actionFill,
      stroke: COL.actionStroke,
      "stroke-width": 1.5,
    }),
    nameLines.map((line, i) => svgText(line, {
      class: "action-label",
      x: n.x,
      y: n.y + (i - (nameLines.length - 1) / 2) * ACTION_LINE_HEIGHT,
      ...centeredLabel(11, COL.labelFill),
    })),
    n.inPins.map(pin => pinGroup(n, pin, "in", !n.hideInPinLabels)),
    n.outPins.map(pin => pinGroup(n, pin, "out", true)),
  ]);
}

function objectNode(n: GNode): SvgElement {
  const isHof = n.isHof;
  const groupClass = isHof ? "object-node hof" : "object-node";
  return svgGroup({ class: groupClass }, [
    n.tooltip ? svgText(n.tooltip, {}, "title") : null,
    svgElement("rect", {
      x: n.x - n.w / 2,
      y: n.y - n.h / 2,
      width: n.w,
      height: n.h,
      fill: isHof ? COL.hofFill : COL.objFill,
      stroke: isHof ? COL.hofStroke : COL.objStroke,
      "stroke-width": 1.5,
    }),
    isHof
      ? svgText("«function»", {
          x: n.x,
          y: n.y - 7,
          "text-anchor": "middle",
          "font-size": 9,
          "font-style": "italic",
          "font-family": theme.fontFamily,
          "dominant-baseline": "middle",
          fill: COL.hofStroke,
        })
      : null,
    svgText(n.label, {
      x: n.x,
      y: isHof ? n.y + 7 : n.y,
      ...centeredLabel(11, COL.labelFill),
    }),
  ]);
}

function diamondNode(n: GNode): SvgElement {
  const hw = n.w / 2;
  const hh = n.h / 2;
  const points = `${n.x},${n.y - hh} ${n.x + hw},${n.y} ${n.x},${n.y + hh} ${n.x - hw},${n.y}`;
  return svgGroup({ class: `${n.kind}-node` }, [
    n.tooltip ? svgText(n.tooltip, {}, "title") : null,
    svgElement("polygon", {
      points,
      fill: COL.decisionFill,
      stroke: COL.decisionStroke,
      "stroke-width": 1.5,
    }),
    n.label ? svgText(n.label, {
      x: n.x,
      y: n.y,
      ...centeredLabel(9, COL.decisionLabel),
    }) : null,
  ]);
}

function noteNode(n: GNode): SvgElement {
  const fold = 10;
  const x0 = n.x - n.w / 2;
  const y0 = n.y - n.h / 2;
  const x1 = n.x + n.w / 2;
  const y1 = n.y + n.h / 2;
  const bodyPoints = `${x0},${y0} ${x1 - fold},${y0} ${x1},${y0 + fold} ${x1},${y1} ${x0},${y1}`;
  const foldPoints = `${x1 - fold},${y0} ${x1 - fold},${y0 + fold} ${x1},${y0 + fold}`;
  const lines = n.noteLines ?? [n.label];
  const lineHeight = NOTE_LINE_HEIGHT;
  const startY = n.y - lines.length * lineHeight / 2 + lineHeight * 0.7;
  return svgGroup({ class: "note-node" }, [
    n.tooltip ? svgText(n.tooltip, {}, "title") : null,
    svgElement("polygon", {
      points: bodyPoints,
      fill: COL.noteFill,
      stroke: COL.noteStroke,
      "stroke-width": 1.25,
    }),
    svgElement("polygon", {
      points: foldPoints,
      fill: COL.noteFoldFill,
      stroke: COL.noteStroke,
      "stroke-width": 1.25,
    }),
    lines.map((line, i) => svgText(line, {
      x: n.x,
      y: startY + i * lineHeight,
      ...centeredLabel(10, COL.noteLabel),
    })),
  ]);
}

/** Describe any graph node as an SVG `<g>` element. */
export function renderGNode(n: GNode): SvgElement {
  switch (n.kind) {
    case "action": return actionNode(n);
    case "object": return objectNode(n);
    case "initial": return svgGroup({ class: "initial-node" }, [
      svgElement("circle", { cx: n.x, cy: n.y, r: INIT_R, fill: COL.initFill }),
    ]);
    case "final": return svgGroup({ class: "final-node" }, [
      svgElement("circle", {
        cx: n.x,
        cy: n.y,
        r: FINAL_R,
        fill: "none",
        stroke: COL.finalStroke,
        "stroke-width": 2,
      }),
      svgElement("circle", {
        cx: n.x,
        cy: n.y,
        r: FINAL_R_INNER,
        fill: COL.finalFill,
      }),
    ]);
    case "decision":
    case "merge": return diamondNode(n);
    case "note": return noteNode(n);
  }
}
