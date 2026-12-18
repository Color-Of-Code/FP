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
import { auditSvg, type Finding } from "./test-utils/svg-geometry.ts";
import { findSysmlFiles, repoRoot } from "./test-utils/fixtures.ts";

const rect = (x: number, y: number, w: number, h: number, extra = ""): string =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="var(--fp-obj-fill)" ${extra}/>`;
const wire = (d: string, arrow = true): string =>
  `<g class="edge"><path d="${d}"${arrow ? ' marker-end="url(#arrowFilled)"' : ""}/></g>`;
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
