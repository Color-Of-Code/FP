import { describe, expect, it } from "vitest";
import { readDiagramGeometry, type Shape, type Wire } from "./read-svg.ts";
import { auditGeometry, auditSvg } from "./svg-geometry.ts";

const rect = (x: number, y: number, w: number, h: number, pin = false): Shape =>
  ({ kind: "rect", x, y, w, h, pin });
const nodes = [rect(0, 40, 60, 40), rect(200, 40, 60, 40)];
const auditRoute = (pts: Wire["pts"], shapes: readonly Shape[] = nodes) =>
  auditGeometry({ shapes, wires: [{ pts, hasArrow: true }] });

describe("geometry rules", () => {
  it("accepts a wire whose tip lands on the target border", () => {
    expect(auditRoute([[60, 60], [188, 60]])).toEqual([]);
  });

  it("flags a tip that stops short of the node", () => {
    expect(auditRoute([[60, 60], [184, 60]])).toEqual([
      { kind: "contact", detail: "wire end (196.0, 60.0) touches no node or pin" },
    ]);
  });

  it("flags a wire that meets the bottom of each node at a corner", () => {
    expect(auditRoute([[60, 80], [188, 80]])).toContainEqual(expect.objectContaining({ kind: "corner" }));
  });

  it.each([
    { direction: "along", path: [[150, 40], [188, 40]] },
    { direction: "away from", path: [[230, 60], [248, 60]] },
  ] as const)("flags an arrow that points $direction the target border", ({ path }) => {
    expect(auditRoute(path)).toContainEqual(expect.objectContaining({ kind: "entry" }));
  });

  it("flags a final segment too short for the arrowhead", () => {
    expect(auditRoute([[60, 60], [60, 60]]).map(({ kind }) => kind)).toEqual(["collapsed"]);
  });

  it("flags a wire that passes through a node", () => {
    const blocker = rect(100, 40, 40, 40);
    expect(auditRoute([[60, 60], [188, 60]], [...nodes, blocker]))
      .toContainEqual(expect.objectContaining({ kind: "through-node" }));
  });

  it("flags overlapping nodes", () => {
    const shapes = [rect(0, 40, 60, 40), rect(10, 50, 60, 40)];
    expect(auditGeometry({ shapes, wires: [] }).map(({ kind }) => kind)).toEqual(["overlap"]);
  });

  it("accepts contact with a pin square that straddles the target border", () => {
    const pin = rect(196, 56, 8, 8, true);
    expect(auditRoute([[60, 60], [184, 60]], [...nodes, pin])).toEqual([]);
  });
});

describe("geometry decoding", () => {
  it.each([
    { end: 183, expected: [] },
    { end: 184, expected: [{ kind: "contact", detail: "wire end (196.0, 60.0) touches no node or pin" }] },
  ])("audits a masked wire ending at x=$end without treating decorations as nodes", ({ end, expected }) => {
    const svg = `<svg>
      <g class='swimlane'><rect x='65' y='40' width='120' height='40'/></g>
      <g class='object-node'><rect width='60' height='40' x='0' y='40'/></g>
      <g class='edge'><mask id='gap'><rect x='80' y='40' width='100' height='40'/></mask>
        <path mask='url(#gap)' marker-end='url(#arrowFilled)' d='M60 60 L${end} 60'/>
      </g>
      <g class='action-node'><rect height='40' width='60' x='200' y='40'/>
        <g class='pin pin-in'><rect x='195' y='55' width='10' height='10'/></g>
      </g>
    </svg>`;
    expect(auditSvg(svg)).toEqual(expected);
  });

  it("includes the corner control point and the jump apex in the wire's extent", () => {
    const svg = `<svg><g class="edge"><path d="M0,0 L10,0 Q12,0 12,2 L12,10 A3,3 0 0,1 12,16"/></g></svg>`;
    expect(readDiagramGeometry(svg).wires).toEqual([
      { pts: [[0, 0], [10, 0], [12, 0], [12, 2], [12, 10], [15, 13], [12, 16]], hasArrow: false },
    ]);
  });

  it.each([
    { description: "missing path", body: "", message: "Expected one path in edge 1" },
    { description: "move without a segment", body: '<path d="M60,60"/>', message: "expected one move followed by drawing commands" },
    { description: "incomplete coordinate pair", body: '<path d="M60,60 L188"/>', message: "Wrong number of arguments in wire command" },
    { description: "unrecognized command", body: '<path d="M60,60 L188,60 Z"/>', message: 'Unsupported wire command "Z"' },
  ])("reports a $description instead of silently skipping an edge", ({ body, message }) => {
    expect(() => auditSvg(`<svg><g class="edge">${body}</g></svg>`)).toThrow(message);
  });

  it("reports a missing rectangle width instead of returning a non-finite dimension", () => {
    const svg = `<svg><g class="action-node"><rect x="1" y="2" height="40"/></g></svg>`;
    expect(() => auditSvg(svg)).toThrow("Missing width on <rect>");
  });
});
