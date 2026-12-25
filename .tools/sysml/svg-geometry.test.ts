/**
 * Regression net for wire geometry.
 *
 * The first block proves the auditor itself detects each defect class on
 * hand-written SVGs; the second renders every documented diagram and
 * requires a clean audit, so an arrow that misses its pin, points the wrong
 * way, runs through a box, or hides a node fails here.
 */

import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parse } from "./parser.ts";
import { modelToSvg } from "./render/index.ts";
import { ACTION_H, ARROW_DEPTH } from "./types.ts";
import { auditSvg, type Finding } from "./test-utils/svg-geometry.ts";
import { findSysmlFiles, repoRoot } from "./test-utils/fixtures.ts";

const rect = (x: number, y: number, w: number, h: number, extra = ""): string =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="var(--fp-obj-fill)" ${extra}/>`;
const wire = (d: string, arrow = true): string =>
  `<g class="edge"><path d="${d}"${arrow ? ' marker-end="url(#arrowFilled)"' : ""}/></g>`;
const svgOf = (...body: string[]): string =>
  `<svg>${rect(0, 0, 400, 200)}${body.join("")}</svg>`;
const kinds = (findings: readonly Finding[]): string[] => [...new Set(findings.map(f => f.kind))];

it("makes the map example taller and centres its result between two straight input wires", async () => {
  const file = path.join(repoRoot, "docs/05-higher-order-functions/map-example.sysml");
  const svg = await modelToSvg(parse(fs.readFileSync(file, "utf8")), "map-example");
  const middle = (pattern: RegExp) => {
    const [, top, height] = pattern.exec(svg) ?? [];
    return Number(top) + Number(height) / 2;
  };
  const action = /<rect x="[^"]+" y="([^"]+)" width="[^"]+" height="([^"]+)" rx="12"/;
  const centre = middle(action);
  const pin = middle(/class="pin pin-out">\s*<rect x="[^"]+" y="([^"]+)" width="[^"]+" height="([^"]+)"/);
  const result = middle(/<rect x="[^"]+" y="([^"]+)" width="[^"]+" height="([^"]+)"[^>]*\/>\s*<text[^>]+>\[1, 4, 9\]/);
  const wires = [...svg.matchAll(/<g class="edge(?: hof-edge)?">\s*<path d="([^"]+)"/g)]
    .map(([, d]) => Number(/^M[\d.]+,([\d.]+) L[\d.]+,\1$/.exec(d ?? "")?.[1]));

  expect(Number(action.exec(svg)?.[2])).toBeGreaterThan(ACTION_H);
  expect(wires).toHaveLength(3);
  const [upper, lower, output] = wires;
  expect(upper).toBeLessThan(centre);
  expect(lower).toBeGreaterThan(centre);
  expect((upper! + lower!) / 2).toBeCloseTo(centre);
  expect([output, pin, result]).toEqual([centre, centre, centre]);
});

it("straightens the element, shape, and results wires in the map IBD", async () => {
  const file = path.join(repoRoot, "docs/05-higher-order-functions/map-ibd.sysml");
  const svg = await modelToSvg(parse(fs.readFileSync(file, "utf8")), "map-ibd");

  ["each element", "shape", "results"].forEach(label => {
    const wire = new RegExp(`<path d="([^"]+)"[^>]+/>\\s*<text[^>]+>${label}</text>`).exec(svg);
    expect(wire?.[1], label).toMatch(/^M[\d.]+,([\d.]+) L[\d.]+,\1$/);
  });
});

it("gives single-input sibling actions fed by the same object equal widths", async () => {
  const file = path.join(repoRoot, "docs/30-observable-effects/observable-effects-motivation.sysml");
  const svg = await modelToSvg(parse(fs.readFileSync(file, "utf8")), "observable-effects-motivation");
  const widths = svg.split('<g class="action-node">').slice(1)
    .map(block => /<rect [^>]*width="([\d.]+)"[^>]*rx="12"/.exec(block)?.[1]);

  expect(widths).toHaveLength(2);
  expect(widths[0]).toBe(widths[1]);
});

it("aligns concurrency's parallel rows into equal-width columns", async () => {
  const file = path.join(repoRoot, "docs/24-concurrency/concurrency-motivation.sysml");
  const svg = await modelToSvg(parse(fs.readFileSync(file, "utf8")), "concurrency-motivation");
  const actions = svg.split('<g class="action-node">').slice(1)
    .map(block => /<rect x="([\d.]+)" y="[\d.]+" width="([\d.]+)"/.exec(block)?.slice(1, 3).join("/"));

  expect(actions).toHaveLength(4);
  expect(new Set(actions).size).toBe(1);
});

it("moves a vertical wire label off lane headers and blocks", async () => {
  const file = path.join(repoRoot, "docs/monads/maybe/maybe-motivation-with.sysml");
  const svg = await modelToSvg(parse(fs.readFileSync(file, "utf8")), "maybe-motivation-with");
  const label = /<text x="([\d.]+)" y="([\d.]+)" text-anchor="start"[^>]*>\s*Maybe String<\/text>/.exec(svg);
  const boxes = [...svg.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"/g)]
    .map(([, x, y, w, h]) => ({ x: Number(x), y: Number(y), w: Number(w), h: Number(h) }));
  const [x, y] = [Number(label?.[1]), Number(label?.[2])];

  expect(label).not.toBeNull();
  expect(boxes.filter(b => b.h > 10 && b.h < 60 && b.x < x + 60 && x < b.x + b.w && b.y < y + 5 && y - 5 < b.y + b.h))
    .toEqual([]);
});

it("fits both pick blocks to straight wires and centres the results below the lane headers", async () => {
  const file = path.join(repoRoot, "docs/10-lazy-evaluation/lazy-evaluation.sysml");
  const svg = await modelToSvg(parse(fs.readFileSync(file, "utf8")), "lazy-evaluation");

  const wires = [...svg.matchAll(/<g class="edge">\s*<path d="([^"]+)"/g)];
  expect(wires).toHaveLength(7);
  wires.forEach(([, d]) => {
    const [, start, , end] = /^M([\d.]+),([\d.]+) L([\d.]+),\2$/.exec(d ?? "") ?? [];
    expect(Number(end), d).toBeGreaterThan(Number(start));
  });

  const rectBounds = '<rect x="[^"]+" y="([^"]+)" width="[^"]+" height="([^"]+)"';
  const blocks = (label: string) => [...svg.matchAll(new RegExp(
    `${rectBounds}[^>]*\\/>\\s*<text[^>]+>${label}</text>`, "g",
  ))].map(([, top, height]) => ({ y: Number(top) + Number(height) / 2, h: Number(height) }));
  const laneCentres = ["eager", "lazy"].map(lane => {
    const [, top, height, , header] = new RegExp(
      `class="swimlane lane-${lane}">\\s*${rectBounds}[^>]*\\/>\\s*${rectBounds}`,
    ).exec(svg) ?? [];
    return Number(top) + (Number(height) + Number(header)) / 2;
  });

  const picks = blocks("pick");
  picks.forEach(pick => {
    expect(pick.h).toBeGreaterThan(ACTION_H);
  });
  expect(picks.map(pick => pick.y)).toEqual(laneCentres);
  expect(blocks("2").map(result => result.y)).toEqual(laneCentres);
  expect(blocks("force: 1 \\+ 1").map(force => force.y)).toEqual([laneCentres[1]]);
});

it("levels a lone action's output with the stacked value it feeds", async () => {
  const file = path.join(repoRoot, "docs/11-semigroup-monoid/semigroup-associativity.sysml");
  const svg = await modelToSvg(parse(fs.readFileSync(file, "utf8")), "semigroup-associativity");

  const wires = [...svg.matchAll(/<g class="edge">\s*<path d="([^"]+)"/g)].map(([, d]) => d ?? "");
  const bent = wires.filter(d => !/^M[\d.]+,([\d.]+) L[\d.]+,\1$/.test(d));
  expect(wires).toHaveLength(14);
  expect(bent).toHaveLength(1);
});

it("drops the property and the failing branch straight into their lanes", async () => {
  const dir = path.join(repoRoot, "docs/12-property-based-testing");
  const wiresOf = async (name: string) => {
    const svg = await modelToSvg(parse(fs.readFileSync(path.join(dir, `${name}.sysml`), "utf8")), name);
    return [...svg.matchAll(/<g class="edge[^"]*">\s*<path d="([^"]+)"/g)].map(([, d]) => d ?? "");
  };
  const isVertical = (d: string) => /^M([\d.]+),[\d.]+ L\1,[\d.]+$/.test(d);

  // property → check and decision → shrink
  expect((await wiresOf("property-based-testing")).filter(isVertical)).toHaveLength(2);
  // property → generate
  expect((await wiresOf("property-based-testing-motivation")).filter(isVertical)).toHaveLength(1);
});

it("straightens writer's log bypass once the result wire frees its pin slot", async () => {
  const file = path.join(repoRoot, "docs/monads/writer/writer-ibd.sysml");
  const svg = await modelToSvg(parse(fs.readFileSync(file, "utf8")), "writer-ibd");

  ["value", "log bypasses f", "result + new log"].forEach(label => {
    const wire = new RegExp(`<path d="([^"]+)"[^>]+/>\\s*<text[^>]+>${label.replace("+", "\\+")}</text>`).exec(svg);
    expect(wire?.[1], label).toMatch(/^M[\d.]+,([\d.]+) L[\d.]+,\1$/);
  });
});

it("centres uncurry's input pin pairs and keeps the bypass label clear of stage1", async () => {
  const file = path.join(repoRoot, "docs/06-currying/uncurry-ibd.sysml");
  const svg = await modelToSvg(parse(fs.readFileSync(file, "utf8")), "uncurry-ibd");
  const stages = svg.split('<g class="action-node">').slice(2);
  expect(stages).toHaveLength(2);
  stages.forEach(stage => {
    const [, left, top, width, height] = /<rect x="([^"]+)" y="([^"]+)" width="([^"]+)" height="([^"]+)"/
      .exec(stage) ?? [];
    const x = Number(left), y = Number(top), w = Number(width), h = Number(height);
    const inputs = [...stage.matchAll(/class="pin pin-in">\s*<rect x="[^"]+" y="([^"]+)"/g)]
      .map(pin => Number(pin[1]) + 4);
    expect(inputs).toHaveLength(2);
    expect(Math.min(...inputs) - y).toBeCloseTo(y + h - Math.max(...inputs));
    expect(Math.min(...inputs) - y).toBeGreaterThanOrEqual(12);
    if (stage.includes("stage1 : g a")) {
      const labelX = Number(/<text x="([^"]+)"[^>]+>2nd argument<\/text>/.exec(svg)?.[1]);
      expect(Math.max(x - labelX, labelX - (x + w))).toBeGreaterThanOrEqual(34);
    }
  });
});

it("aligns traversal's parallel actions and keeps the transform wire above the optic wire", async () => {
  const file = path.join(repoRoot, "docs/optics/traversal/traversal.sysml");
  const svg = await modelToSvg(parse(fs.readFileSync(file, "utf8")), "traversal");
  const [collect, modify] = svg.split('<g class="action-node">').slice(1);
  const bounds = (block: string | undefined) => /<rect x="([^"]+)" y="[^"]+" width="([^"]+)"/.exec(block ?? "");
  const collectBounds = bounds(collect), modifyBounds = bounds(modify);
  expect(collectBounds?.slice(1)).toEqual(modifyBounds?.slice(1));
  expect(collectBounds).not.toBeNull();

  const pinY = (name: string) => Number(new RegExp(
    `<rect [^>]+/>\\s*<text [^>]* y="([^"]+)"[^>]*>${name}</text>`,
  ).exec(modify ?? "")?.[1]);
  const wireYs = (label: string) => [...svg.matchAll(new RegExp(
    `<path d="([^"]+)"[^>]+/>\\s*<text[^>]+>${label}</text>`, "g",
  ))].map(wire => [...wire[1]!.matchAll(/,([\d.]+)/g)].map(point => Number(point[1])));
  const transform = wireYs("A ⟶ A").find(ys => ys.at(-1) === pinY("transform"));
  const optic = wireYs("Traversal S A").find(ys => ys.at(-1) === pinY("optic"));
  expect(transform).toBeDefined();
  expect(optic).toBeDefined();
  expect(Math.max(...(transform ?? []))).toBeLessThan(Math.min(...(optic ?? [])));

  const feeds = [...svg.matchAll(/<path d="([^"]+)"[^>]+marker-end[^>]+\/>\s*<text[^>]+>(Traversal S A|A ⟶ A|S)<\/text>/g)];
  expect(feeds.map(feed => (feed[1]?.match(/Q/g) ?? []).length).sort()).toEqual([0, 2, 2, 2, 2]);
  expect(svg.match(/class="wire-jump"/g)).toHaveLength(1);
  expect(svg).toMatch(/<path [^>]+ mask="url\(#wire-underpass-\d+\)"/);
});

it("keeps fold's stop feeds uncrossed even when their source heights suggest the opposite pin order", async () => {
  const file = path.join(repoRoot, "docs/16-fold/fold-ibd.sysml");
  const svg = await modelToSvg(parse(fs.readFileSync(file, "utf8")), "fold-ibd");
  const actions = svg.split('<g class="action-node">');
  const split = actions.find(action => action.includes("split : case xs of")) ?? "";
  const stop = actions.find(action => action.includes("stop : return acc")) ?? "";
  const outputs = [...split.matchAll(/class="pin pin-out">\s*<rect x="([^"]+)" y="([^"]+)" width="([^"]+)" height="([^"]+)"[^>]*\/>\s*<text[^>]+>([^<]+)<\/text>/g)];
  expect(outputs.map(pin => pin[5])).toEqual(["x", "rest", "nil"]);
  const [, outX, outY, outW, outH] = outputs.at(-1) ?? [];
  const [, inX] = /class="pin pin-in">\s*<rect x="([^"]+)" y="[^"]+" width="[^"]+" height="[^"]+"[^>]*\/>\s*<text[^>]+>nil<\/text>/.exec(stop) ?? [];

  const stopInputs = [...stop.matchAll(/class="pin pin-in">([\s\S]*?)<\/g>/g)].map(pin => ({
    y: Number(/<text[^>]+ y="([^"]+)"/.exec(pin[1] ?? "")?.[1]),
    name: />([^<>]+)<\/text>/.exec(pin[1] ?? "")?.[1],
  }));
  expect(stopInputs.map(pin => pin.name)).toEqual(["nil", "acc"]);
  const labelledEnds = (label: string) => [...svg.matchAll(new RegExp(
    `<path d="([^"]+)"[^>]+marker-end[^>]+\\/>\\s*<text[^>]+>${label}<\\/text>`, "g",
  ))].map(match => {
    return [...(match[1] ?? "").matchAll(/([\d.]+),([\d.]+)/g)]
      .map(point => ({ x: Number(point[1]), y: Number(point[2]) }));
  });
  const [empty] = labelledEnds("empty");
  const sourceX = Number(outX) + Number(outW), nilY = stopInputs[0]!.y;
  expect(empty).toEqual([{ x: sourceX, y: Number(outY) + Number(outH) / 2 }, { x: Number(inX) - ARROW_DEPTH, y: nilY }]);
  const accumulator = labelledEnds("accumulator").find(points => points.at(-1)?.y === stopInputs[1]!.y);
  expect(accumulator).toBeDefined();
  expect(accumulator?.[0]?.y).toBeLessThan(nilY);
  expect(Math.min(...(accumulator ?? []).filter(point => point.x >= sourceX).map(point => point.y)))
    .toBeGreaterThan(nilY);
});

it("routes fold step 2's accumulator straight into b, to the right of a", async () => {
  const file = path.join(repoRoot, "docs/16-fold/fold.sysml");
  const svg = await modelToSvg(parse(fs.readFileSync(file, "utf8")), "fold");
  const step = svg.split('<g class="action-node">').find(block => block.includes(">step2</text>")) ?? "";
  const input = (pin: string) => new RegExp(
    `<rect x="([^"]+)" y="([^"]+)" width="([^"]+)"[^>]*\\/>\\s*<text[^>]+>${pin}<\\/text>`,
  ).exec(step);
  const a = input("a"), b = input("b");
  expect(Number(a?.[1])).toBeLessThan(Number(b?.[1]));
  const x = (Number(b?.[1]) + Number(b?.[3]) / 2).toFixed(1);
  const endY = (Number(b?.[2]) - ARROW_DEPTH).toFixed(1);
  expect(svg).toMatch(new RegExp(`<path d="M${x},[\\d.]+ L${x},${endY}"[^>]+marker-end="url\\(#arrowFilled\\)"`));
});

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

describe("rendered diagrams", () => {
  const files = findSysmlFiles();

  files.forEach(file => {
    it(`${path.relative(repoRoot, file)} has clean wire geometry`, async () => {
      const model = parse(fs.readFileSync(file, "utf8"));
      const svg = await modelToSvg(model, path.basename(file, ".sysml"));
      expect(auditSvg(svg).map(f => `${f.kind}: ${f.detail}`)).toEqual([]);
    });
  });
});
