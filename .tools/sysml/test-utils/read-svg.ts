import { JSDOM } from "jsdom";
import type { Point } from "../lib/geometry.ts";
import { requireAt } from "../lib/fp.ts";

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

export function readNumber(value: string, description: string): number {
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
export function readWirePath(element: Element): WireCommand[] {
  const d = attribute(element, "d").trim();
  const commands = d.split(/(?=[MLQA])/).map(readCommand);
  const [start, ...steps] = commands;
  if (start?.kind !== "M" || steps.length === 0 || steps.some(step => step.kind === "M")) {
    throw new Error(`Invalid wire path ${JSON.stringify(d)}: expected one move followed by drawing commands`);
  }
  return commands;
}
