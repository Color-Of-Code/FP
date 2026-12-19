/**
 * SysML diagram frame: outer rounded border + pentagon name tab.
 *
 * The tab is a rectangle with the bottom-right corner cut at 45° — the
 * standard SysML v2 frame label shape per ISO 19514. Used identically for
 * activity and IBD frames.
 */

import { FRAME_TAB_W, FRAME_TAB_H, COL, theme } from "../types.ts";
import { svgElement, svgGroup, svgText, type SvgChild } from "../lib/svg.ts";

export interface TabGeometry {
  width: number;
  height: number;
  path: string;
}

export function tabGeometry(label: string): TabGeometry {
  const width = Math.min(FRAME_TAB_W, label.length * 6.2 + 16);
  const height = FRAME_TAB_H;
  const path = `M0,0 L${width},0 L${width},${height - 10} L${width - 10},${height} L0,${height} Z`;
  return { width, height, path };
}

function frameBorder(width: number, height: number): SvgChild {
  return svgElement("rect", {
    x: 0,
    y: 0,
    width,
    height,
    fill: COL.frameFill,
    stroke: COL.frameStroke,
    "stroke-width": 1.5,
  });
}

function frameTab(stereotype: string, tab: TabGeometry, label: string): SvgChild {
  return svgGroup({ class: `diagram-frame-tab tab-${stereotype}` }, [
    svgElement("path", {
      d: tab.path,
      fill: COL.frameTabFill,
      stroke: COL.frameStroke,
      "stroke-width": 1,
    }),
    svgText(label, {
      x: tab.width / 2,
      y: tab.height / 2 + 1,
      "text-anchor": "middle",
      "font-size": 10,
      "font-family": theme.fontFamily,
      "dominant-baseline": "middle",
      fill: COL.labelFill,
    }),
  ]);
}

/** Describe a frame border and stereotyped name tab for content of size (W × H). */
export function diagramFrame(
  stereotype: string,
  name: string,
  width: number,
  height: number,
): SvgChild {
  const label = `«${stereotype}» ${name}`;
  const tab = tabGeometry(label);

  return [
    frameBorder(width, height),
    frameTab(stereotype, tab, label),
  ];
}
