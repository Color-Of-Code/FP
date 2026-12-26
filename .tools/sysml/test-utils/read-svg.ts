import { JSDOM } from "jsdom";
import type { Point } from "../lib/geometry.ts";
import { adjacentPairs, requireAt } from "../lib/fp.ts";

const { DOMParser } = new JSDOM().window;
const svgParser = new DOMParser();
const NUMBER = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;

export function readSvg(source: string): Element {
  const root = svgParser.parseFromString(source, "image/svg+xml").documentElement;
  if (root.localName === "parsererror") throw new Error(`Invalid SVG: ${root.textContent}`);
  if (root.localName !== "svg") throw new Error(`Expected <svg>, found <${root.localName}>`);
  return root;
}

export function childrenOf(parent: Element, selector: string): Element[] {
  return Array.from(parent.children).filter(child => child.matches(selector));
}

export function exactlyOne<T>(values: readonly T[], description: string): T {
  const [value] = values;
  if (value === undefined || values.length !== 1) {
    throw new Error(`Expected one ${description}, found ${values.length}`);
  }
  return value;
}

export function attribute(element: Element, name: string): string {
  const value = element.getAttribute(name);
  if (value === null) throw new Error(`Missing ${name} on <${element.localName}>`);
  return value;
}

function readNumber(value: string, description: string): number {
  const number = Number(value);
  if (!NUMBER.test(value) || !Number.isFinite(number)) {
    throw new Error(`Invalid ${description}: expected a finite number, received ${JSON.stringify(value)}`);
  }
  return number;
}

export function numberAttribute(element: Element, name: string): number {
  return readNumber(attribute(element, name).trim(), `${name} on <${element.localName}>`);
}

export function readRect(element: Element) {
  return {
    x: numberAttribute(element, "x"),
    y: numberAttribute(element, "y"),
    w: numberAttribute(element, "width"),
    h: numberAttribute(element, "height"),
  };
}

export type WireCommand =
  | { readonly kind: "M" | "L"; readonly end: Point }
  | { readonly kind: "Q"; readonly control: Point; readonly end: Point }
  | { readonly kind: "A"; readonly radius: Point; readonly sweep: 0 | 1; readonly end: Point };

type WirePath = readonly [WireCommand, WireCommand, ...WireCommand[]];

const COMMAND_ARITY = { M: 2, L: 2, Q: 4, A: 7 };

function readCommand(command: string): WireCommand {
  const kind = command[0];
  const description = `wire command ${JSON.stringify(command)}`;
  if (kind !== "M" && kind !== "L" && kind !== "Q" && kind !== "A") {
    throw new Error(`Unsupported ${description}`);
  }
  const args = command.slice(1).trim().split(/\s*,\s*|\s+/);
  if (args.length !== COMMAND_ARITY[kind]) throw new Error(`Wrong number of arguments in ${description}`);
  const values = args.map(value => readNumber(value, description));
  const pointAt = (index: number): Point => [requireAt(values, index), requireAt(values, index + 1)];
  if (kind === "M" || kind === "L") return { kind, end: pointAt(0) };
  if (kind === "Q") return { kind, control: pointAt(0), end: pointAt(2) };

  const radius = pointAt(0);
  const [rotation, largeArc] = pointAt(2);
  const sweep = requireAt(values, 4);
  if (radius[0] <= 0 || radius[1] <= 0 || rotation !== 0 || largeArc !== 0 || (sweep !== 0 && sweep !== 1)) {
    throw new Error(`Unsupported arc in ${description}`);
  }
  return { kind, radius, sweep, end: pointAt(5) };
}

/** Read only the absolute commands emitted for wires, not arbitrary SVG paths. */
export function readWirePath(element: Element): WirePath {
  const d = attribute(element, "d").trim();
  // e/E can be part of a coordinate's exponent.
  const commands = d.split(/(?=[a-df-z])/i).map(readCommand);
  const [start, first, ...rest] = commands;
  if (start?.kind !== "M" || !first || first.kind === "M" || rest.some(step => step.kind === "M")) {
    throw new Error(`Invalid wire path ${JSON.stringify(d)}: expected one move followed by drawing commands`);
  }
  return [start, first, ...rest];
}

function jumpApex([sx, sy]: Point, jump: Extract<WireCommand, { kind: "A" }>): Point {
  const [x, y] = jump.end;
  const [rx, ry] = jump.radius;
  const sweep = jump.sweep ? 1 : -1;
  if (sy === y && sx !== x) return [(sx + x) / 2, sy + Math.sign(sx - x) * sweep * ry];
  if (sx === x && sy !== y) return [sx + Math.sign(y - sy) * sweep * rx, (sy + y) / 2];
  throw new Error(`Expected an axis-aligned wire jump from ${sx},${sy} to ${x},${y}`);
}

type WireVertices = readonly [Point, Point, ...Point[]];

/** Include rounded corners and jump apices when inspecting a wire's extent. */
export function wireVertices(path: WirePath): WireVertices {
  const vertices = adjacentPairs(path).flatMap(([previous, command]) => {
    if (command.kind === "Q") return [command.control, command.end];
    if (command.kind === "A") return [jumpApex(previous.end, command), command.end];
    return [command.end];
  });
  return [path[0].end, requireAt(vertices, 0), ...vertices.slice(1)];
}

export type Shape =
  | { readonly kind: "rect"; readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly pin: boolean }
  | { readonly kind: "poly"; readonly pts: readonly Point[] }
  | { readonly kind: "circle"; readonly cx: number; readonly cy: number; readonly r: number };

export interface Wire {
  readonly pts: WireVertices;
  readonly hasArrow: boolean;
}

export interface DiagramGeometry {
  readonly shapes: readonly Shape[];
  readonly wires: readonly Wire[];
}

function readPolygon(element: Element): Shape {
  const points = attribute(element, "points").trim().split(/\s+/);
  if (points.length < 3) throw new Error("Expected at least three points on <polygon>");
  const pts = points.map((point): Point => {
    const [x, y, ...rest] = point.split(",");
    if (x === undefined || y === undefined || rest.length > 0) throw new Error(`Invalid polygon point ${point}`);
    return [readNumber(x, "polygon x"), readNumber(y, "polygon y")];
  });
  return { kind: "poly", pts };
}

/** Read diagram-local geometry; outer frame, lane, and mask elements are decorations. */
export function readDiagramGeometry(source: string): DiagramGeometry {
  const svg = readSvg(source);
  const rects = Array.from(svg.querySelectorAll(".action-node > rect, .object-node > rect, .pin > rect, .port > rect"),
    (element): Shape => ({ kind: "rect", ...readRect(element), pin: element.matches(".pin > rect, .port > rect") }));
  const polygons = Array.from(svg.querySelectorAll(".decision-node > polygon, .merge-node > polygon, .note-node > polygon"),
    readPolygon);
  const circles = Array.from(svg.querySelectorAll(".initial-node > circle, .final-node > circle"),
    (element): Shape => ({
      kind: "circle",
      cx: numberAttribute(element, "cx"),
      cy: numberAttribute(element, "cy"),
      r: numberAttribute(element, "r"),
    }));
  const wires = Array.from(svg.querySelectorAll("g.edge"), (edge, index): Wire => {
    const path = exactlyOne(childrenOf(edge, "path"), `path in edge ${index + 1}`);
    return { pts: wireVertices(readWirePath(path)), hasArrow: path.hasAttribute("marker-end") };
  });
  return { shapes: [...rects, ...polygons, ...circles], wires };
}
