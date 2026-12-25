/**
 * Typed SVG tree constructors and the single DOM serialization boundary.
 *
 * Renderers describe elements, attributes, and children as data. This module
 * alone turns that description into a DOM for deterministic XML output.
 */

import { JSDOM } from "jsdom";
import { select, type BaseType, type Selection } from "d3";
import { create } from "xmlbuilder2";
import { isNil } from "lodash-es";
import type { CenteredBox } from "./geometry.ts";

export type SvgParent = Selection<BaseType, unknown, BaseType, unknown>;
export type SvgAttrValue = string | number | boolean | null | undefined;
export type SvgAttrs = Record<string, SvgAttrValue>;

export interface SvgElement {
  readonly tag: string;
  readonly attrs: SvgAttrs;
  readonly children: readonly SvgChild[];
  readonly text?: string;
}

export type SvgChild = SvgElement | readonly SvgChild[] | null | undefined | false;

export interface SvgRoot {
  svg: SvgParent;
  serialize(): string;
}

export const rectAttrs = (box: CenteredBox) => ({
  x: box.x - box.w / 2,
  y: box.y - box.h / 2,
  width: box.w,
  height: box.h,
});

function isSvgElement(child: SvgChild): child is SvgElement {
  return typeof child === "object" && child !== null && !Array.isArray(child);
}

export function svgElement(
  tag: string,
  attrs: SvgAttrs = {},
  children: readonly SvgChild[] = [],
): SvgElement {
  return { tag, attrs, children };
}

export function svgText(
  value: string,
  attrs: SvgAttrs = {},
  tag = "text",
): SvgElement {
  return { tag, attrs, children: [], text: value };
}

export function svgGroup(
  attrs: SvgAttrs = {},
  children: readonly SvgChild[] = [],
): SvgElement {
  return svgElement("g", attrs, children);
}

function appendTree(parent: SvgParent, child: SvgChild): void {
  if (isNil(child) || child === false) return;
  if (Array.isArray(child)) {
    child.forEach(nested => {
      appendTree(parent, nested);
    });
    return;
  }

  if (!isSvgElement(child)) return;
  const element = child;
  const selection = parent.append(element.tag);
  Object.entries(element.attrs)
    .filter(([, value]) => !isNil(value))
    .forEach(([name, value]) => {
      selection.attr(name, String(value));
    });
  if (element.text !== undefined) {
    selection.text(element.text);
    return;
  }
  element.children.forEach(nested => {
    appendTree(selection, nested);
  });
}

function serializeSvg(svg: SVGSVGElement): string {
  const raw = new (svg.ownerDocument.defaultView as unknown as { XMLSerializer: new () => XMLSerializer }).XMLSerializer()
    .serializeToString(svg);
  return create(raw).end({ prettyPrint: true, headless: true, indent: "  " });
}

/** Create a standalone SVG root document and serializer. */
export function createSvgRoot(width: number, height: number, attrs: SvgAttrs = {}): SvgRoot {
  const dom = new JSDOM("<!DOCTYPE html><html><body></body></html>");
  const svg: SvgParent = select<BaseType, unknown>(dom.window.document.body)
    .append<BaseType>("svg")
    .attr("xmlns", "http://www.w3.org/2000/svg")
    .attr("viewBox", `0 0 ${width} ${height}`)
    .attr("width", width)
    .attr("height", height);
  Object.entries(attrs)
    .filter(([, value]) => !isNil(value))
    .forEach(([name, value]) => {
      svg.attr(name, String(value));
    });

  return {
    svg,
    serialize: () => `<?xml version="1.0" encoding="UTF-8"?>\n${serializeSvg(svg.node() as SVGSVGElement)}\n`,
  };
}

/** Materialize an SVG description under the provided parent selection. */
export function renderSvgTree(parent: SvgParent, tree: SvgChild): void {
  appendTree(parent, tree);
}
