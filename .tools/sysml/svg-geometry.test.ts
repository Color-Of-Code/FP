import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { Point } from "./lib/geometry.ts";
import { ACTION_H, ARROW_DEPTH } from "./types.ts";
import { auditSvg, type Finding } from "./test-utils/svg-geometry.ts";
import {
  attribute, childrenOf, exactlyOne, numberAttribute, readRect, readSvg, readWirePath, type WireCommand,
} from "./test-utils/read-svg.ts";
import { renderFixture } from "./test-utils/render-fixture.ts";
import { repoRoot } from "./source-files.ts";

const fixture = async (file: string): Promise<Element> => readSvg(await renderFixture(join(repoRoot, "docs", file)));
const select = (svg: Element, selector: string): Element[] => Array.from(svg.querySelectorAll(selector));
const labelled = (elements: readonly Element[], label: string): Element[] =>
  elements.filter(element => childrenOf(element, "text").some(text => text.textContent === label));
const groupWithLabel = (svg: Element, selector: string, label: string): Element =>
  exactlyOne(labelled(select(svg, selector), label), `${selector} labelled "${label}"`);
const boundsOf = (group: Element) => readRect(exactlyOne(childrenOf(group, "rect"), "rectangle in SVG group"));
const centreY = ({ y, h }: { y: number; h: number }): number => y + h / 2;
const pathOf = (edge: Element): Element => exactlyOne(childrenOf(edge, "path"), "path in edge group");
const edges = (svg: Element): Element[] => select(svg, "g.edge");
const commandsOf = (edge: Element): WireCommand[] => readWirePath(pathOf(edge));
const verticesOf = (commands: readonly WireCommand[]): Point[] =>
  commands.flatMap(command => command.kind === "Q" ? [command.control, command.end] : [command.end]);

function isStraightOn(commands: readonly WireCommand[], axis: 0 | 1): boolean {
  const [start, end] = commands;
  return commands.length === 2 && start?.kind === "M" && end?.kind === "L" && start.end[axis] === end.end[axis];
}

function horizontalRun(edge: Element): { start: Point; end: Point } {
  const commands = commandsOf(edge);
  const [start, end] = commands;
  if (!start || !end || !isStraightOn(commands, 1)) {
    throw new Error(`Expected one horizontal segment: ${attribute(pathOf(edge), "d")}`);
  }
  return { start: start.end, end: end.end };
}

it("makes the map example taller and centres its result between two straight input wires", async () => {
  const svg = await fixture("05-higher-order-functions/map-example.sysml");
  const action = exactlyOne(select(svg, ".action-node"), "action node");
  const actionBounds = boundsOf(action);
  const centre = centreY(actionBounds);
  const pin = boundsOf(exactlyOne(childrenOf(action, ".pin-out"), "output pin"));
  const result = boundsOf(groupWithLabel(svg, ".object-node", "[1, 4, 9]"));

  expect(actionBounds.h).toBeGreaterThan(ACTION_H);
  const runs = edges(svg).map(horizontalRun);
  expect(runs).toHaveLength(3);
  const inputs = runs.filter(({ end }) => end[0] < pin.x);
  expect(inputs).toHaveLength(2);
  const upper = Math.min(...inputs.map(({ start }) => start[1]));
  const lower = Math.max(...inputs.map(({ start }) => start[1]));
  const output = exactlyOne(runs.filter(({ start }) => start[0] >= pin.x), "output wire");
  expect(upper).toBeLessThan(centre);
  expect(lower).toBeGreaterThan(centre);
  expect((upper + lower) / 2).toBeCloseTo(centre);
  expect([output.start[1], centreY(pin), centreY(result)]).toEqual([centre, centre, centre]);
});

it.each([
  { name: "map IBD", file: "05-higher-order-functions/map-ibd.sysml", labels: ["each element", "shape", "results"] },
  { name: "writer IBD", file: "monads/writer/writer-ibd.sysml", labels: ["value", "log bypasses f", "result + new log"] },
])("keeps the labelled wires straight in the $name", async ({ file, labels }) => {
  const svg = await fixture(file);
  labels.forEach(label => {
    const edge = groupWithLabel(svg, ".edge", label);
    expect(isStraightOn(commandsOf(edge), 1), label).toBe(true);
  });
});

it("gives single-input sibling actions fed by the same object equal widths", async () => {
  const svg = await fixture("30-observable-effects/observable-effects-motivation.sysml");
  const widths = select(svg, ".action-node").map(action => boundsOf(action).w);
  expect(widths).toHaveLength(2);
  expect(new Set(widths).size).toBe(1);
});

it("aligns concurrency's parallel rows into equal-width columns", async () => {
  const svg = await fixture("24-concurrency/concurrency-motivation.sysml");
  const actions = select(svg, ".action-node").map(boundsOf);
  expect(actions).toHaveLength(4);
  expect(new Set(actions.map(({ x }) => x)).size).toBe(1);
  expect(new Set(actions.map(({ w }) => w)).size).toBe(1);
});

it("moves a vertical wire label off lane headers and blocks", async () => {
  const svg = await fixture("monads/maybe/maybe-motivation-with.sysml");
  const label = exactlyOne(select(svg, '.edge > text[text-anchor="start"]')
    .filter(text => text.textContent.trim() === "Maybe String"), "start-aligned Maybe String wire label");
  const x = numberAttribute(label, "x");
  const y = numberAttribute(label, "y");
  const blockers = select(svg, ".action-node > rect, .object-node > rect, .swimlane > rect")
    .map(readRect).filter(box => box.h > 10 && box.h < 60);
  expect(blockers.filter(b => b.x < x + 60 && x < b.x + b.w && b.y < y + 5 && y - 5 < b.y + b.h)).toEqual([]);
});

it("fits both pick blocks to straight wires and centres the results below the lane headers", async () => {
  const svg = await fixture("10-lazy-evaluation/lazy-evaluation.sysml");
  const wires = edges(svg);
  expect(wires).toHaveLength(7);
  wires.map(horizontalRun).forEach(({ start, end }) => {
    expect(end[0]).toBeGreaterThan(start[0]);
  });

  const laneCentre = (id: string) => {
    const lane = exactlyOne(select(svg, `.lane-${id}`), `${id} lane`);
    const [body, header] = childrenOf(lane, "rect").map(readRect);
    if (!body || !header) throw new Error(`Missing body or header in ${id} lane`);
    return centreY(body) + header.h / 2;
  };
  const eagerCentre = laneCentre("eager");
  const lazyCentre = laneCentre("lazy");
  const picks = labelled(select(svg, ".action-node"), "pick").map(boundsOf);
  picks.forEach(pick => { expect(pick.h).toBeGreaterThan(ACTION_H); });
  expect(picks.map(centreY)).toEqual([eagerCentre, lazyCentre]);
  expect(labelled(select(svg, ".object-node"), "2").map(boundsOf).map(centreY)).toEqual([eagerCentre, lazyCentre]);
  expect(centreY(boundsOf(groupWithLabel(svg, ".action-node", "force: 1 + 1")))).toBe(lazyCentre);
});

it("levels a lone action's output with the stacked value it feeds", async () => {
  const svg = await fixture("11-semigroup-monoid/semigroup-associativity.sysml");
  const wires = edges(svg).map(commandsOf);
  expect(wires).toHaveLength(14);
  expect(wires.filter(commands => !isStraightOn(commands, 1))).toHaveLength(1);
});

it.each([
  { name: "property-based-testing", expected: 2 }, // property → check, decision → shrink
  { name: "property-based-testing-motivation", expected: 1 }, // property → generate
])("keeps $expected straight lane drops in $name", async ({ name, expected }) => {
  const svg = await fixture(`12-property-based-testing/${name}.sysml`);
  expect(edges(svg).map(commandsOf).filter(commands => isStraightOn(commands, 0))).toHaveLength(expected);
});

it("centres uncurry's input pin pairs and keeps the bypass label clear of stage1", async () => {
  const svg = await fixture("06-currying/uncurry-ibd.sysml");
  const first = groupWithLabel(svg, ".action-node", "stage1 : g a");
  const second = groupWithLabel(svg, ".action-node", "stage2 : (g a) b");
  [first, second].forEach(stage => {
    const box = boundsOf(stage);
    const ys = childrenOf(stage, ".pin-in").map(boundsOf).map(centreY);
    expect(ys).toHaveLength(2);
    const topGap = Math.min(...ys) - box.y;
    expect(topGap).toBeCloseTo(box.y + box.h - Math.max(...ys));
    expect(topGap).toBeGreaterThanOrEqual(12);
  });
  const { x, w } = boundsOf(first);
  const bypass = groupWithLabel(svg, ".edge", "2nd argument");
  const labelX = numberAttribute(exactlyOne(childrenOf(bypass, "text"), "bypass label"), "x");
  expect(Math.max(x - labelX, labelX - (x + w))).toBeGreaterThanOrEqual(34);
});

it("aligns traversal's parallel actions and keeps the transform wire above the optic wire", async () => {
  const svg = await fixture("optics/traversal/traversal.sysml");
  const collect = boundsOf(groupWithLabel(svg, ".action-node", "collect"));
  const modify = groupWithLabel(svg, ".action-node", "modify");
  const modifyBounds = boundsOf(modify);
  expect([collect.x, collect.w]).toEqual([modifyBounds.x, modifyBounds.w]);

  const wireInto = (label: string, pinName: string): Point[] => {
    const pin = groupWithLabel(modify, ".pin-in", pinName);
    const y = centreY(boundsOf(pin));
    const wires = labelled(edges(svg), label).map(commandsOf).map(verticesOf);
    return exactlyOne(wires.filter(points => points.at(-1)?.[1] === y), `wire "${label}" into ${pinName}`);
  };
  const transform = wireInto("A ⟶ A", "transform");
  const optic = wireInto("Traversal S A", "optic");
  expect(Math.max(...transform.map(([, y]) => y))).toBeLessThan(Math.min(...optic.map(([, y]) => y)));

  const feeds = ["Traversal S A", "A ⟶ A", "S"].flatMap(label => labelled(edges(svg), label))
    .filter(edge => pathOf(edge).hasAttribute("marker-end"));
  expect(feeds.map(edge => commandsOf(edge).filter(command => command.kind === "Q").length).toSorted())
    .toEqual([0, 2, 2, 2, 2]);
  expect(select(svg, ".edge > path.wire-jump")).toHaveLength(1);
  expect(select(svg, '.edge > path[mask^="url(#wire-underpass-"]')).not.toHaveLength(0);
});

it("keeps fold's stop feeds uncrossed even when their source heights suggest the opposite pin order", async () => {
  const svg = await fixture("16-fold/fold-ibd.sysml");
  const split = groupWithLabel(svg, ".action-node", "split : case xs of");
  const stop = groupWithLabel(svg, ".action-node", "stop : return acc");
  const pinLabels = (node: Element, selector: string) => childrenOf(node, selector)
    .flatMap(pin => childrenOf(pin, "text").map(text => text.textContent));
  expect(pinLabels(split, ".pin-out")).toEqual(["x", "rest", "nil"]);
  expect(pinLabels(stop, ".pin-in")).toEqual(["nil", "acc"]);

  const outNil = boundsOf(groupWithLabel(split, ".pin-out", "nil"));
  const inNil = boundsOf(groupWithLabel(stop, ".pin-in", "nil"));
  const inAcc = boundsOf(groupWithLabel(stop, ".pin-in", "acc"));
  const sourceX = outNil.x + outNil.w;
  const nilY = centreY(inNil);
  const empty = groupWithLabel(svg, ".edge", "empty");
  expect(pathOf(empty).hasAttribute("marker-end")).toBe(true);
  expect(horizontalRun(empty)).toEqual({ start: [sourceX, centreY(outNil)], end: [inNil.x - ARROW_DEPTH, nilY] });

  const accumulators = labelled(edges(svg), "accumulator").filter(edge => pathOf(edge).hasAttribute("marker-end"))
    .map(commandsOf).map(verticesOf);
  const accumulator = exactlyOne(accumulators.filter(points => points.at(-1)?.[1] === centreY(inAcc)), "wire into acc");
  expect(accumulator[0]?.[1]).toBeLessThan(nilY);
  const afterSource = accumulator.filter(([x]) => x >= sourceX);
  expect(afterSource.length).toBeGreaterThan(0);
  expect(Math.min(...afterSource.map(([, y]) => y))).toBeGreaterThan(nilY);
});

it("routes fold step 2's accumulator straight into b, to the right of a", async () => {
  const svg = await fixture("16-fold/fold.sysml");
  const step = groupWithLabel(svg, ".action-node", "step2");
  const a = boundsOf(groupWithLabel(step, ".pin-in", "a"));
  const b = boundsOf(groupWithLabel(step, ".pin-in", "b"));
  expect(a.x).toBeLessThan(b.x);
  const x = Number((b.x + b.w / 2).toFixed(1));
  const endY = Number((b.y - ARROW_DEPTH).toFixed(1));
  const feeds = edges(svg).filter(edge => pathOf(edge).getAttribute("marker-end") === "url(#arrowFilled)")
    .map(commandsOf);
  expect(feeds.some(commands => isStraightOn(commands, 0) &&
    commands[0]?.end[0] === x && commands[1]?.end[1] === endY)).toBe(true);
});

const rect = (x: number, y: number, w: number, h: number): string =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="var(--fp-obj-fill)"/>`;
const wire = (d: string): string =>
  `<g class="edge"><path d="${d}" marker-end="url(#arrowFilled)"/></g>`;
const svgOf = (...body: string[]): string =>
  `<svg>${rect(0, 0, 400, 200)}${body.join("")}</svg>`;
const kinds = (findings: readonly Finding[]): string[] => [...new Set(findings.map(f => f.kind))];

// Node A at x 0..60, node B at x 200..260, both y 40..80. A wire from (60,60)
// to B's left border ends its path 12 before the tip at x = 200.
const nodeA = rect(0, 40, 60, 40);
const nodeB = rect(200, 40, 60, 40);

describe("auditSvg", () => {
  it("accepts a wire whose tip lands on the target border", () => {
    expect(auditSvg(svgOf(nodeA, nodeB, wire("M60,60 L188,60")))).toEqual([]);
  });

  it("flags a tip that stops short of the pin or node it should touch", () => {
    expect(kinds(auditSvg(svgOf(nodeA, nodeB, wire("M60,60 L184,60"))))).toEqual(["contact"]);
  });

  it("flags a wire that ends on the target's top-left corner", () => {
    expect(kinds(auditSvg(svgOf(nodeA, nodeB, wire("M60,40 L188,40"))))).toContain("corner");
  });

  it("flags an arrow that runs along the border instead of entering it", () => {
    // Tip lands on the top border of B but travels horizontally.
    const sideways = svgOf(nodeB, wire("M150,40 L188,40"));
    expect(kinds(auditSvg(sideways))).toContain("entry");
  });

  it("flags an arrow that points out of the shape it touches", () => {
    // Tip lands on B's right border while travelling away from B.
    const leaving = svgOf(nodeB, wire("M230,60 L248,60"));
    expect(kinds(auditSvg(leaving))).toContain("entry");
  });

  it("flags a final segment too short to give the arrowhead a direction", () => {
    expect(kinds(auditSvg(svgOf(nodeA, nodeB, wire("M60,60 L60,60"))))).toEqual(["collapsed"]);
  });

  it("flags a wire that passes through a node", () => {
    const blocker = rect(100, 40, 40, 40);
    expect(kinds(auditSvg(svgOf(nodeA, blocker, nodeB, wire("M60,60 L188,60"))))).toContain("through-node");
  });

  it("flags two nodes drawn on top of each other", () => {
    expect(kinds(auditSvg(svgOf(nodeA, rect(10, 50, 60, 40))))).toEqual(["overlap"]);
  });

  it("lets a wire touch the pin square that straddles a node border", () => {
    const pin = rect(196, 56, 8, 8);
    expect(auditSvg(svgOf(nodeA, nodeB, pin, wire("M60,60 L184,60")))).toEqual([]);
  });
});
