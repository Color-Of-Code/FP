import { expect, it } from "vitest";
import { createSvgRoot, renderSvgTree } from "../lib/svg.ts";
import { action, objectFlow } from "../test-utils/graph-fixtures.ts";
import { diagramElements } from "./diagram.ts";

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
