import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { checkDiagrams } from "./check-diagrams.ts";
import { parse } from "./sysml/parser.ts";
import { modelToSvg } from "./sysml/render/index.ts";

const sourceWithTitle = (title?: string): string => `package Example {
    private import FpDiagram::*;

    action def Calculation {
        item input : "1";
        item output : "1";
        flow from input to output;
    }

    view diagram : FpActivityView {
        ${title ? `doc /* ${title} */` : ""}
        expose Calculation;
        render fpActivityDiagram;
    }
}
`;

const duplicateDefinitions = (expose?: string): string => `
package Library::Graphs {
    action def Calculation {
        #FpNodePresentation { tooltip = "Library input"; }
        item input : "Library value";
        ${Array.from({ length: 20 }, (_, i) => `item extra${i} : Int;`).join("\n")}
    }
}
package Example {
    action def Calculation {
        #FpNodePresentation { tooltip = "Local input"; }
        item input : "Local value";
    }
    view diagram : FpActivityView {
        doc /* Expected title */
        ${expose === undefined ? "" : `expose ${expose};`}
        render fpActivityDiagram;
    }
}
`;

function withRepo(source: string, markdown: string, run: (repoRoot: string) => void): void {
  const repoRoot = mkdtempSync(path.join(tmpdir(), "fp-check-diagrams-"));
  const diagramDirectory = path.join(repoRoot, "docs", "example");
  try {
    mkdirSync(diagramDirectory, { recursive: true });
    writeFileSync(path.join(diagramDirectory, "diagram.sysml"), source);
    writeFileSync(path.join(diagramDirectory, "diagram.svg"), "<svg />");
    writeFileSync(path.join(repoRoot, "docs", "page.md"), markdown);
    run(repoRoot);
  } finally {
    rmSync(repoRoot, { recursive: true, force: true });
  }
}

describe("checkDiagrams", () => {
  it.each([
    { target: "Calculation", origin: "Local", overBudget: false },
    { target: "Library::Graphs::Calculation", origin: "Library", overBudget: true },
    { target: undefined, origin: "Library", overBudget: true },
  ])("agrees with parser metadata and rendering for expose $target", async ({ target, origin, overBudget }) => {
    const source = duplicateDefinitions(target);
    const model = parse(source);
    expect(model.diagram.tooltips).toEqual({ input: `${origin} input` });
    const svg = await modelToSvg(model, "diagram");
    expect(svg).toContain(`${origin} value`);
    expect(svg).toContain(`${origin} input`);
    withRepo(source, "![Expected title](./example/diagram.svg)\n", (repoRoot) => {
      expect(checkDiagrams(repoRoot)).toEqual(overBudget
        ? ["docs/example/diagram.sysml: 21 rendered nodes exceeds the budget of 20"]
        : []);
    });
  });

  it("rejects an explicit miss rather than selecting the first definition", async () => {
    const target = "Other::Calculation";
    const source = duplicateDefinitions(target);
    await expect(modelToSvg(parse(source), "diagram")).rejects.toThrow(
      `Exposed definition '${target}' was not found`,
    );
    withRepo(source, "![Expected title](./example/diagram.svg)\n", (repoRoot) => {
      expect(checkDiagrams(repoRoot)).toEqual([
        `docs/example/diagram.sysml: exposed definition '${target}' was not found`,
      ]);
    });
  });

  it("parses each source once for multiple image references", () => {
    withRepo(
      sourceWithTitle("Expected title"),
      "![Expected title](./example/diagram.svg)\n![Wrong title](./example/diagram.svg)\n",
      (repoRoot) => {
        const parseSource = vi.fn(parse);
        const errors = checkDiagrams(repoRoot, parseSource);

        expect(parseSource).toHaveBeenCalledTimes(1);
        expect(errors).toEqual([
          "docs/page.md:2: alt text must match view documentation in docs/example/diagram.sysml",
        ]);
      },
    );
  });

  it("preserves source and reference parse errors without orphaning the SVG", () => {
    withRepo(
      "package Example {",
      "![Diagram](./example/diagram.svg)\n",
      (repoRoot) => {
        const parseSource = vi.fn(parse);
        const errors = checkDiagrams(repoRoot, parseSource);

        expect(parseSource).toHaveBeenCalledTimes(1);
        expect(errors).toEqual(expect.arrayContaining([
          expect.stringMatching(/^docs\/example\/diagram\.sysml: failed to parse SysML source:/),
          expect.stringMatching(/^docs\/page\.md:1: failed to parse source:/),
        ]));
        expect(errors).not.toContain("docs/example/diagram.svg: orphan SVG is not embedded in Markdown");
      },
    );
  });

  it("reports a missing title separately from a parse failure", () => {
    withRepo(
      sourceWithTitle(),
      "![Diagram](./example/diagram.svg)\n",
      (repoRoot) => {
        const parseSource = vi.fn(parse);
        const errors = checkDiagrams(repoRoot, parseSource);

        expect(parseSource).toHaveBeenCalledTimes(1);
        expect(errors).toEqual([
          "docs/example/diagram.sysml: view documentation must provide a title",
        ]);
      },
    );
  });

  it("finds nested sources when the SVG file category is empty", () => {
    const repoRoot = mkdtempSync(path.join(tmpdir(), "fp-check-diagrams-"));
    const diagramDirectory = path.join(repoRoot, "docs", "nested", "deep");
    try {
      mkdirSync(diagramDirectory, { recursive: true });
      mkdirSync(path.join(repoRoot, "docs", "nested"), { recursive: true });
      writeFileSync(path.join(diagramDirectory, "diagram.sysml"), sourceWithTitle("Expected title"));
      writeFileSync(
        path.join(repoRoot, "docs", "nested", "page.md"),
        "![Expected title](./deep/diagram.svg)\n",
      );

      expect(checkDiagrams(repoRoot)).toEqual([
        "docs/nested/deep/diagram.sysml: missing sibling SVG",
        "docs/nested/page.md:1: referenced SVG does not exist: ./deep/diagram.svg",
      ]);
    } finally {
      rmSync(repoRoot, { recursive: true, force: true });
    }
  });
});
