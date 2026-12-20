import fs from "node:fs";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { checkDiagrams } from "./check-diagrams.ts";
import { parse } from "./sysml/parser.ts";
import { modelToSvg } from "./sysml/render/index.ts";
import { requireProjection } from "./sysml/model/project.ts";
import { requireAt } from "./sysml/lib/fp.ts";

const sourceWithTitle = (title?: string): string => `package Example {
    private import FpDiagram::*;

    action def Calculation {
        item input { out value; }
        item output { in value; }
        flow from input.value to output.value;
    }

    view diagram : FpActivityView {
        ${title ? `doc /* ${title} */` : ""}
        expose Calculation;
        render fpActivityDiagram;
    }
}
`;

const duplicateDefinitions = (expose?: string): string => `
package GraphLibrary {
    private import FpDiagram::*;
    item def Int;
    action def Calculation {
        item input {
            @FpNodePresentation { :>> label = "Library value"; :>> tooltip = "Library input"; }
        }
        ${Array.from({ length: 20 }, (_, i) => `item extra${i} : Int;`).join("\n")}
    }
}
package Example {
    private import FpDiagram::*;
    action def Calculation {
        item input {
            @FpNodePresentation { :>> label = "Local value"; :>> tooltip = "Local input"; }
        }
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
  it("reports an unresolved view type as a parse failure", () => {
    const source = sourceWithTitle("Expected title").replace("FpActivityView", "FpActvityView");
    const diagnostic = "Unresolved view type 'FpActvityView' in package 'Example'.";
    expect(() => parse(source)).toThrow(diagnostic);
    withRepo(source, "![Expected title](./example/diagram.svg)\n", (repoRoot) => {
      expect(checkDiagrams(repoRoot)).toEqual([
        `docs/example/diagram.sysml: failed to parse SysML source: ${diagnostic}`,
        `docs/page.md:1: failed to parse source: ${diagnostic}`,
      ]);
    });
  });

  it.each([
    {
      source: sourceWithTitle().replace("FpActivityView", "StandardViewDefinitions::GeneralView"),
      diagnostic:
        "Unsupported view type 'StandardViewDefinitions::GeneralView' for view 'Example::diagram'. Supported types: FpDiagram::FpActivityView, FpDiagram::FpIbdView.",
    },
    {
      source: sourceWithTitle().replace("FpActivityView", "FpIbdView"),
      diagnostic:
        "View 'Example::diagram' of type 'FpDiagram::FpIbdView' requires rendering 'FpDiagram::fpIbdDiagram', received 'FpDiagram::fpActivityDiagram'.",
    },
  ])("reports unsupported view configurations from the shared projection", async ({ source, diagnostic }) => {
    await expect(modelToSvg(parse(source), "diagram")).rejects.toThrow(diagnostic);
    withRepo(source, "![Expected title](./example/diagram.svg)\n", (repoRoot) => {
      expect(
        checkDiagrams(repoRoot).some((error) => error.endsWith(diagnostic)),
      ).toBe(true);
    });
  });

  it("reports duplicate nodes, dangling flows and missing comment targets with the source path", async () => {
    const source = sourceWithTitle("Expected title").replace(
      "item output { in value; }",
      'item input { out value; }\n        comment warning about absent /* Warning */',
    );
    const errors = [
      "comment 'warning': unknown target 'absent'",
      "duplicate ID 'input' in activity members",
      "flow 'input.value' -> 'output.value': unknown node 'output'",
    ];
    withRepo(source, "![Expected title](./example/diagram.svg)\n", (repoRoot) => {
      expect(checkDiagrams(repoRoot)).toEqual(errors.map(error => `docs/example/diagram.sysml: ${error}`));
    });
    await expect(modelToSvg(parse(source), "diagram")).rejects.toThrow(errors.join("; "));
  });

  it("reports independent title, node-budget and graph errors in rule order", () => {
    const extraItems = Array.from({ length: 19 }, (_, index) => `item extra${index} : Int;`).join("\n");
    const source = sourceWithTitle()
      .replace("action def Calculation", "item def Int;\n    action def Calculation")
      .replace("item output { in value; }", `item output { in value; }\n        ${extraItems}`)
      .replace("flow from input.value to output.value;", "flow from input.value to absent.value;");

    withRepo(source, "![Diagram](./example/diagram.svg)\n", (repoRoot) => {
      expect(checkDiagrams(repoRoot)).toEqual([
        "docs/example/diagram.sysml: view documentation must provide a title",
        "docs/example/diagram.sysml: 21 rendered nodes exceeds the budget of 20",
        "docs/example/diagram.sysml: flow 'input.value' -> 'absent.value': unknown node 'absent'",
      ]);
    });
  });

  it("allows an unattached note", async () => {
    const source = sourceWithTitle("Expected title").replace(
      "flow from input.value to output.value;",
      'flow from input.value to output.value;\n        comment hint /* Unattached annotation */',
    );
    withRepo(source, "![Expected title](./example/diagram.svg)\n", (repoRoot) => {
      expect(checkDiagrams(repoRoot)).toEqual([]);
    });
    expect(await modelToSvg(parse(source), "diagram")).toContain("Unattached annotation");
  });

  it("reports a missing IBD node without rejecting the boundary port", () => {
    const source = `
package Example {
    private import FpDiagram::*;
    item def Int;
    part def Calculation {
        port input { in value : Int; }
        connection connect input to absent;
    }
    view diagram : FpIbdView {
        doc /* Expected title */
        expose Calculation;
        render fpIbdDiagram;
    }
}`;
    withRepo(source, "![Expected title](./example/diagram.svg)\n", (repoRoot) => {
      expect(checkDiagrams(repoRoot)).toEqual([
        "docs/example/diagram.sysml: connection 'input' -> 'absent': unknown node 'absent'",
      ]);
    });
  });

  it.each([
    { target: "Calculation", origin: "Local", overBudget: false },
    { target: "GraphLibrary::Calculation", origin: "Library", overBudget: true },
  ])("agrees with parser metadata and rendering for expose $target", async ({ target, origin, overBudget }) => {
    const source = duplicateDefinitions(target);
    const model = parse(source);
    expect(requireProjection(model).diagram.tooltips).toEqual({ input: `${origin} input` });
    const svg = await modelToSvg(model, "diagram");
    expect(svg).toContain(`${origin} value`);
    expect(svg).toContain(`${origin} input`);
    withRepo(source, "![Expected title](./example/diagram.svg)\n", (repoRoot) => {
      expect(checkDiagrams(repoRoot)).toEqual(overBudget
        ? ["docs/example/diagram.sysml: 21 rendered nodes exceeds the budget of 20"]
        : []);
    });
  });

  it("rejects an unresolved exposure at parse time", () => {
    const diagnostic = "Unresolved exposed element 'Other::Calculation' in package 'Example'.";
    expect(() => parse(duplicateDefinitions("Other::Calculation"))).toThrow(diagnostic);
  });

  it("rejects a missing exposure rather than selecting the first definition", async () => {
    const source = duplicateDefinitions();
    const diagnostic = "View 'Example::diagram' must expose exactly one definition to render; found none.";
    await expect(modelToSvg(parse(source), "diagram")).rejects.toThrow(diagnostic);
    withRepo(source, "![Expected title](./example/diagram.svg)\n", (repoRoot) => {
      expect(checkDiagrams(repoRoot)).toEqual([`docs/example/diagram.sysml: ${diagnostic}`]);
    });
  });

  it("does not run graph checks when the view cannot be projected", () => {
    const source = sourceWithTitle("Expected title")
      .replace("expose Calculation;", "")
      .replace("flow from input.value to output.value;", "flow from input.value to absent.value;");
    withRepo(source, "![Expected title](./example/diagram.svg)\n", (repoRoot) => {
      expect(checkDiagrams(repoRoot)).toEqual([
        "docs/example/diagram.sysml: View 'Example::diagram' must expose exactly one definition to render; found none.",
      ]);
    });
  });

  it("reports a missing title independently when projection fails", () => {
    const source = sourceWithTitle().replace("expose Calculation;", "");
    withRepo(source, "![Diagram](./example/diagram.svg)\n", (repoRoot) => {
      expect(checkDiagrams(repoRoot)).toEqual([
        "docs/example/diagram.sysml: view documentation must provide a title",
        "docs/example/diagram.sysml: View 'Example::diagram' must expose exactly one definition to render; found none.",
      ]);
    });
  });

  it("rejects an action type imported from two packages once per name", () => {
    const source = `
package Alpha {
    action def Shared {}
}
package Beta {
    action def Shared {}
}
package Example {
    private import FpDiagram::*;
    private import Alpha::*;
    private import Beta::*;
    action def Calculation {
        action 'first' : Shared;
        action second : Shared;
    }
}`;
    expect(() => parse(source)).toThrow(
      /^Ambiguous action type 'Shared' in package 'Example'; candidates: Alpha::Shared, Beta::Shared\.$/,
    );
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

  it("reports a parse failure at the source and every reference without orphaning the SVG", () => {
    withRepo(
      "package Example {",
      "![Diagram](./example/diagram.svg)\n![Diagram again](./example/diagram.svg)\n",
      (repoRoot) => {
        const parseSource = vi.fn(parse);
        const errors = checkDiagrams(repoRoot, parseSource);

        expect(parseSource).toHaveBeenCalledTimes(1);
        expect(errors).toEqual([
          expect.stringMatching(/^docs\/example\/diagram\.sysml: failed to parse SysML source: Parse error:/),
          expect.stringMatching(/^docs\/page\.md:1: failed to parse source: Parse error:/),
          expect.stringMatching(/^docs\/page\.md:2: failed to parse source: Parse error:/),
        ]);
      },
    );
  });

  it("reports an unreadable source without invoking the parser", () => {
    withRepo(
      sourceWithTitle("Expected title"),
      "![Expected title](./example/diagram.svg)\n",
      (repoRoot) => {
        const parseSource = vi.fn(parse);
        const readError = new Error("permission denied");
        const read = vi.spyOn(fs, "readFileSync").mockImplementationOnce(() => {
          throw readError;
        });
        try {
          expect(checkDiagrams(repoRoot, parseSource)).toEqual([
            "docs/example/diagram.sysml: failed to read SysML source: permission denied",
            "docs/page.md:1: failed to read source: permission denied",
          ]);
          expect(parseSource).not.toHaveBeenCalled();
        } finally {
          read.mockRestore();
        }
      },
    );
  });

  it("reports a missing sibling SVG even when parsing fails", () => {
    withRepo("package Example {", "", (repoRoot) => {
      rmSync(path.join(repoRoot, "docs", "example", "diagram.svg"));

      expect(checkDiagrams(repoRoot)).toEqual([
        "docs/example/diagram.sysml: missing sibling SVG",
        expect.stringMatching(/^docs\/example\/diagram\.sysml: failed to parse SysML source: Parse error:/),
      ]);
    });
  });

  it("does not report diagram-rule failures as parse errors", () => {
    withRepo(
      sourceWithTitle("Expected title"),
      "![Expected title](./example/diagram.svg)\n",
      (repoRoot) => {
        const parseSource = (contents: string) => {
          const model = parse(contents);
          Object.defineProperty(requireAt(requireAt(model.packages, 0).views, 0), "title", {
            get: () => {
              throw new Error("diagram rule failed");
            },
          });
          return model;
        };

        expect(() => checkDiagrams(repoRoot, parseSource)).toThrow("diagram rule failed");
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

  it("accepts empty documentation directories", () => {
    const repoRoot = mkdtempSync(path.join(tmpdir(), "fp-check-diagrams-"));
    try {
      mkdirSync(path.join(repoRoot, "docs", "empty"), { recursive: true });

      expect(checkDiagrams(repoRoot)).toEqual([]);
    } finally {
      rmSync(repoRoot, { recursive: true, force: true });
    }
  });

  it("uses the same SVG file for plain, fragment, and query links", () => {
    withRepo(
      sourceWithTitle("Expected title"),
      [
        "![Expected title](./example/diagram.svg)",
        "![Expected title](./example/diagram.svg#part)",
        "![Expected title](./example/diagram.svg?v=2)",
      ].join("\n"),
      (repoRoot) => {
        expect(checkDiagrams(repoRoot)).toEqual([]);
      },
    );
  });

  it("reports the original missing SVG link and Markdown line", () => {
    withRepo(
      sourceWithTitle("Expected title"),
      "![Expected title](./example/diagram.svg)\n![Missing](./example/missing.svg?v=2#part)\n",
      (repoRoot) => {
        expect(checkDiagrams(repoRoot)).toContain(
          "docs/page.md:2: referenced SVG does not exist: ./example/missing.svg?v=2#part",
        );
      },
    );
  });

  it("reports empty alt text independently of a missing SVG", () => {
    withRepo(
      sourceWithTitle("Expected title"),
      "![](./example/missing.svg)\n![Expected title](./example/diagram.svg)\n",
      (repoRoot) => {
        expect(checkDiagrams(repoRoot)).toEqual([
          "docs/page.md:1: SVG image alt text must not be empty",
          "docs/page.md:1: referenced SVG does not exist: ./example/missing.svg",
        ]);
      },
    );
  });

  it("ignores fenced SVG examples and reports the real image's original line", () => {
    const markdown = [
      "~~~markdown",
      "![Missing](./example/missing.svg)",
      "~~~",
      "````markdown",
      "```",
      "![Orphan](./example/orphan.svg)",
      "````",
      "![Wrong title](./example/diagram.svg)",
    ].join("\n");

    withRepo(sourceWithTitle("Expected title"), markdown, (repoRoot) => {
      expect(checkDiagrams(repoRoot)).toEqual([
        "docs/page.md:8: alt text must match view documentation in docs/example/diagram.sysml",
      ]);
    });
  });
});
