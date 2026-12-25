import { expect, it, vi } from "vitest";
import { JSDOM } from "jsdom";
import { createSvgRoot, rectAttrs, renderSvgTree } from "../lib/svg.ts";
import { action, objectFlow } from "../test-utils/graph-fixtures.ts";
import * as nodeGeometry from "../layout/node-geometry.ts";
import * as wires from "./wires.ts";
import { diagramElements } from "./diagram.ts";

it("converts a centered box to SVG rectangle attributes", () => {
  expect(rectAttrs({ x: -3, y: 12, w: 5, h: 8 }))
    .toEqual({ x: -5.5, y: 8, width: 5, height: 8 });
});

it("computes each node's geometry once for rendering and edge labels", () => {
  const nodes = [action("a", { inPins: ["in"] }), action("b", { x: 200, outPins: ["out"] })];
  const spy = vi.spyOn(nodeGeometry, "nodeGeometry");
  try {
    diagramElements(nodes, [
      { edge: objectFlow("a", "b", { label: "first" }), path: [[20, 0], [100, 0]] },
      { edge: objectFlow("a", "b", { label: "second" }), path: [[20, 20], [100, 20]] },
    ], [], true);
    expect(spy).toHaveBeenCalledTimes(nodes.length);
  } finally {
    spy.mockRestore();
  }
});

it("moves an edge label away from a visible pin caption", () => {
  const blocker = action("blocker", {
    x: 100, y: 100, w: 80, h: 40, outPins: ["longCaption"],
    pinPlacements: { in: {}, out: { longCaption: { side: "UP", offset: 0 } } },
  });
  const root = createSvgRoot(200, 200);
  renderSvgTree(root.svg, diagramElements([blocker], [{
    edge: objectFlow("source", "target", { label: "edge" }),
    path: [[120, 0], [120, 142]],
  }], []));

  const label = /<text x="124" y="([^"]+)"[^>]*>edge<\/text>/.exec(root.serialize());
  expect(label).not.toBeNull();
  expect(Number(label![1])).not.toBe(71);
});

it("renders pin caption placements on all four sides", () => {
  const node = action("a", {
    x: 100, y: 100, w: 80, h: 40, inPins: ["left", "top"], outPins: ["right", "bottom"],
    pinPlacements: {
      in: { left: { side: "LEFT", offset: 0 }, top: { side: "UP", offset: 0 } },
      out: { right: { side: "RIGHT", offset: 0 }, bottom: { side: "DOWN", offset: 0 } },
    },
  });
  const root = createSvgRoot(200, 200);
  renderSvgTree(root.svg, diagramElements([node], [], []));
  const document = new JSDOM(root.serialize(), { contentType: "image/svg+xml" }).window.document;
  const captions = [...document.querySelectorAll(".pin text")].map(text => [
    text.textContent, text.getAttribute("x"), text.getAttribute("y"),
    text.getAttribute("text-anchor"), text.getAttribute("dominant-baseline"),
  ]);
  expect(captions).toEqual([
    ["left", "66", "100", "start", "middle"],
    ["top", "108", "74", "start", "alphabetic"],
    ["right", "134", "100", "end", "middle"],
    ["bottom", "108", "126", "start", "hanging"],
  ]);
});

it("does not collect node bounds when no drawable edge has a label", () => {
  const original = nodeGeometry.nodeGeometry;
  const visible = vi.fn();
  const spy = vi.spyOn(nodeGeometry, "nodeGeometry").mockImplementation(node => {
    const geometry = original(node);
    return { ...geometry, get visible() { visible(); return geometry.visible; } };
  });
  try {
    const nodes = [action("a", { x: 100, y: 100 })];
    diagramElements(nodes, [
      { edge: objectFlow("a", "b"), path: [[0, 0], [20, 0]] },
      { edge: objectFlow("a", "b", { label: "" }), path: [[0, 10], [20, 10]] },
      { edge: objectFlow("a", "b", { label: "missing route" }), path: [] },
      { edge: { kind: "noteAttachment", from: "n", to: "a" }, path: [[0, 20], [20, 20]] },
    ], [], true);
    expect(visible).not.toHaveBeenCalled();

    diagramElements(nodes, [
      { edge: objectFlow("a", "b", { label: "visible" }), path: [[0, 0], [20, 0]] },
    ], [], true);
    expect(visible).toHaveBeenCalledTimes(1);
  } finally {
    spy.mockRestore();
  }
});

it("collects other wire obstacles only for drawable labels", () => {
  const spy = vi.spyOn(wires, "renderGEdge");
  const flatMap = vi.spyOn(Array.prototype, "flatMap");
  try {
    diagramElements([], [
      { edge: objectFlow("a", "b", { label: "first" }), path: [[0, 100], [200, 100]] },
      { edge: objectFlow("c", "d"), path: [[100, 0], [100, 200]] },
      { edge: { kind: "noteAttachment", from: "n", to: "a" }, path: [[10, 10], [30, 10]] },
      { edge: { kind: "controlFlow", from: "e", to: "f", label: "" }, path: [[300, 0], [300, 100]] },
      { edge: objectFlow("g", "h", { label: "missing route" }), path: [] },
      { edge: objectFlow("i", "j", { label: "second" }), path: [[400, 0], [400, 100]] },
    ], []);
    const segmentCollections = flatMap.mock.instances.filter(items =>
      Array.isArray(items) && items.length === 6 && Array.isArray(items[0]) && Array.isArray(items[1])
      && items[0][0]?.x0 === -1 && items[1][0]?.x0 === 99);
    expect(segmentCollections).toHaveLength(2);
    const obstacles = spy.mock.calls.map(([, decorations]) => decorations?.labelWires);
    expect(obstacles[0]).toEqual([
      { x0: 99, y0: -1, x1: 101, y1: 201 },
      { x0: 9, y0: 9, x1: 31, y1: 11 },
      { x0: 299, y0: -1, x1: 301, y1: 101 },
      { x0: 399, y0: -1, x1: 401, y1: 101 },
    ]);
    expect(obstacles.slice(1, 5)).toEqual([[], [], [], []]);
    expect(obstacles[5]).toEqual([
      { x0: -1, y0: 99, x1: 201, y1: 101 },
      { x0: 99, y0: -1, x1: 101, y1: 201 },
      { x0: 9, y0: 9, x1: 31, y1: 11 },
      { x0: 299, y0: -1, x1: 301, y1: 101 },
    ]);
  } finally {
    flatMap.mockRestore();
    spy.mockRestore();
  }
});

it("keeps an unlabelled wire as an obstacle for a labelled wire", () => {
  const root = createSvgRoot(200, 200);
  renderSvgTree(root.svg, diagramElements([], [
    { edge: objectFlow("a", "b", { label: "edge" }), path: [[0, 100], [200, 100]] },
    { edge: objectFlow("c", "d"), path: [[100, 0], [100, 200]] },
  ], []));
  const label = /<text x="([^"]+)" y="94"[^>]*>edge<\/text>/.exec(root.serialize());
  expect(label).not.toBeNull();
  expect(Number(label![1])).not.toBe(100);
});
