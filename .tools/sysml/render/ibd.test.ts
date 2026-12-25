import { describe, it, expect } from "vitest";
import { JSDOM } from "jsdom";
import { parse } from "../parser.ts";
import { modelToSvg } from "./index.ts";

const source = (target: string, source = "b"): string => `
package P {
    private import FpDiagram::*;
    item def Int;
    part def add5 {
        port b { in value : Int; }
        port result { out value : Int; }
        part a {
            @FpNodePresentation { :>> typeLabel = "Int = 5"; }
        }
        part add {
            @FpNodePresentation { :>> typeLabel = "(Int, Int) ⟶ Int"; }
            port a { in value : Int; }
            port b { in value : Int; }
            port _ {
                out value : Int;
                @FpNodePresentation { :>> label = ""; }
            }
        }
        connection connect a to add.a;
        connection connect ${source} to ${target};
        connection connect add._ to result;
    }
    view diagram : FpIbdView {
        doc /*t*/
        expose add5;
        render fpIbdDiagram;
    }
}`;

describe("renderIbd ports", () => {
  it("routes boundary ports and part ports as connection endpoints", async () => {
    const svg = await modelToSvg(parse(source("add.b")), "t");
    expect(svg.match(/class="port port-left"/g)).toHaveLength(1);
    expect(svg.match(/class="port port-right"/g)).toHaveLength(1);
    expect(svg.match(/class="edge"/g)).toHaveLength(3);
  });

  it.each([
    ["b", "left", false], ["b", "left", true],
    ["result", "right", false], ["result", "right", true],
  ] as const)("attaches a comment to %s on the %s when connected=%s", async (id, side, connected) => {
    const connection = id === "b" ? "connection connect b to add.b;" : "connection connect add._ to result;";
    const annotated = source("add.b")
      .replace("part def add5 {", `part def add5 { comment note about ${id} /*port note*/`)
      .replace(connection, connected ? connection : "");
    const svg = await modelToSvg(parse(annotated), "t");
    const document = new JSDOM(svg, { contentType: "image/svg+xml" }).window.document;
    const rect = document.querySelector(`.port-${side} rect`)!;
    const path = document.querySelector(".note-attachment path")!.getAttribute("d")!;
    const points = [...path.matchAll(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g)];
    const endpoint = points.at(-1)!;
    const x = Number(rect.getAttribute("x"));
    const y = Number(rect.getAttribute("y"));
    const width = Number(rect.getAttribute("width"));
    const height = Number(rect.getAttribute("height"));
    expect([Number(endpoint[1]), Number(endpoint[2])]).toEqual([
      side === "left" ? x + width : x, y + height / 2,
    ]);
  });

  it("rejects connections to undeclared part ports", async () => {
    await expect(modelToSvg(parse(source("add.c")), "t")).rejects.toThrow("unknown port 'add.c'");
  });

  it("rejects an output-only part port as a connection target", async () => {
    await expect(modelToSvg(parse(source("add._")), "t")).rejects.toThrow(
      "connection 'b' -> 'add._': port 'add._' is not an input port",
    );
  });

  it("rejects an output boundary port as a connection source", async () => {
    await expect(modelToSvg(parse(source("add.b", "result")), "t")).rejects.toThrow(
      "connection 'result' -> 'add.b': boundary port 'result' is not an input port",
    );
  });

  it("links quoted feature-chain segments that contain dots", async () => {
    const quoted = source("add.b")
      .replace("part add {", "part 'add.block' {")
      .replace("            port b {", "            port 'right.value' {")
      .replaceAll(/add\.(?:a|b|_)\b/g, path =>
        `'add.block' . ${path === "add.b" ? "'right.value'" : path.slice(4)}`,
      );
    const svg = await modelToSvg(parse(quoted), "t");
    expect(svg.match(/class="edge"/g)).toHaveLength(3);
    expect(svg).toContain(">right.value</text>");
  });

  it("keeps the first lane clear of the block frame tab", async () => {
    const laned = source("add.b").replaceAll(
      '@FpNodePresentation { :>> typeLabel = "Int = 5"; }',
      '@FpNodePresentation { :>> typeLabel = "Int = 5"; :>> laneId = "captured"; :>> laneLabel = "Captured"; }',
    );
    const svg = await modelToSvg(parse(laned), "t");
    const tabH = Number(/class="diagram-frame-tab[^"]*">\s*<path d="M0,0 L[\d.]+,0 L[\d.]+,[\d.]+ L[\d.]+,([\d.]+)/.exec(svg)?.[1]);
    const laneY = Number(/class="swimlane[^"]*">\s*<rect x="[\d.]+" y="([\d.]+)"/.exec(svg)?.[1]);
    expect(laneY).toBeGreaterThan(tabH);
  });
});
