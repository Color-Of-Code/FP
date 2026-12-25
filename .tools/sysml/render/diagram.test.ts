import { expect, it, vi } from "vitest";
import { createSvgRoot, rectAttrs, renderSvgTree } from "../lib/svg.ts";
import { action, objectFlow } from "../test-utils/graph-fixtures.ts";
import * as nodeGeometry from "../layout/node-geometry.ts";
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
