/**
 * Snapshot tests for the SysML → AST parser.
 *
 * Captures the parsed Model for every fixture under docs/ so parser changes
 * surface as reviewable JSON diffs independently from the renderer's SVG
 * snapshots.  Update with `npx vitest run -u` after intentional grammar
 * changes.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parse } from "./parser.ts";
import { modelToSvg } from "./render/index.ts";
import { buildActivityGraph } from "./build/activity.ts";
import { requireAt } from "./lib/fp.ts";
import type { ActionBody, ActionDef, Model } from "./model/ast.ts";
import { requireProjection } from "./model/project.ts";
import { findSysmlFiles, repoRoot } from "./test-utils/fixtures.ts";
import { tempDirectory } from "./test-utils/temp-directory.ts";

const diagramOf = (model: Model) => requireProjection(model).diagram;

const activityOf = (model: Model): ActionDef & { body: ActionBody } => {
  const projection = requireProjection(model);
  if (projection.type !== "activity") throw new Error("expected an activity projection");
  return projection.definition;
};

const here = path.dirname(fileURLToPath(import.meta.url));
const snapshotDir = path.join(here, "__ast_snapshots__");

const snapshotName = (file: string): string => `${path.basename(file, ".sysml")}.json`;

const snapshotCollisions = (files: readonly string[]): string[] =>
  [...Map.groupBy(files, file => snapshotName(file)).entries()]
    .filter(([, sources]) => sources.length > 1)
    .map(([destination, sources]) =>
      [
        `  ${destination}`,
        ...sources.map((source) => `    ${path.relative(repoRoot, source)}`),
      ].join("\n"),
    );

const assertUniqueSnapshotDestinations = (files: readonly string[]): void => {
  const collisions = snapshotCollisions(files);
  if (collisions.length > 0) {
    throw new Error(`AST snapshot destination collisions:\n${collisions.join("\n")}`);
  }
};

export const obsoleteSnapshots = (
  expectedNames: readonly string[],
  existingNames: readonly string[],
): string[] => {
  const expected = new Set(expectedNames);
  return existingNames
    .filter(name => name.endsWith(".json") && !expected.has(name))
    .toSorted();
};

function assertNoObsoleteSnapshots(files: readonly string[], directory: string): void {
  const obsolete = obsoleteSnapshots(
    files.map(snapshotName),
    fs.readdirSync(directory),
  );
  if (obsolete.length > 0) {
    throw new Error(`Obsolete AST snapshots:\n${obsolete.map(name => `  ${name}`).join("\n")}`);
  }
}

describe("SysML → AST snapshots", () => {
  const files = findSysmlFiles();
  if (files.length === 0) {
    it("finds at least one SysML source", () => {
      throw new Error("No .sysml fixtures found under docs/");
    });
    return;
  }

  it("rejects duplicate AST snapshot destinations and lists their sources", () => {
    const firstSource = path.join(repoRoot, "docs", "chapter-a", "example.sysml");
    const secondSource = path.join(repoRoot, "docs", "chapter-b", "example.sysml");
    expect(() => {
      assertUniqueSnapshotDestinations([firstSource, secondSource]);
    }).toThrow(
      [
        "AST snapshot destination collisions:",
        "  example.json",
        `    ${path.relative(repoRoot, firstSource)}`,
        `    ${path.relative(repoRoot, secondSource)}`,
      ].join("\n"),
    );
  });

  it("calculates obsolete snapshots from names", () => {
    expect(obsoleteSnapshots(
      ["keep.json", "new-name.json"],
      ["old-name.json", "keep.json", "new-name.json", "notes.txt"],
    )).toEqual(["old-name.json"]);
  });

  it("reports obsolete snapshots left by a renamed fixture without deleting files", () => {
    const temporaryRoot = tempDirectory("fp-obsolete-ast-snapshot-");
    const docsDirectory = path.join(temporaryRoot, "docs");
    const snapshotDirectory = path.join(temporaryRoot, "snapshots");
    const fixtureDirectory = path.join(docsDirectory, "chapter");
    const oldSnapshot = path.join(snapshotDirectory, "old-name.json");
    const newSnapshot = path.join(snapshotDirectory, "new-name.json");
    fs.mkdirSync(fixtureDirectory, { recursive: true });
    fs.mkdirSync(snapshotDirectory, { recursive: true });
    fs.writeFileSync(path.join(fixtureDirectory, "new-name.sysml"), "");
    fs.writeFileSync(oldSnapshot, '{"old":true}');
    fs.writeFileSync(newSnapshot, '{"new":true}');

    expect(() => {
      assertNoObsoleteSnapshots(findSysmlFiles(docsDirectory), snapshotDirectory);
    })
      .toThrow("Obsolete AST snapshots:\n  old-name.json");
    expect(fs.existsSync(oldSnapshot)).toBe(true);
    expect(fs.existsSync(newSnapshot)).toBe(true);
  });

  it("accepts the current snapshot corpus without modifying its files", () => {
    const before = fs.readdirSync(snapshotDir)
      .filter(name => name.endsWith(".json"))
      .toSorted()
      .map(name => [name, fs.statSync(path.join(snapshotDir, name)).mtimeMs]);

    expect(() => {
      assertNoObsoleteSnapshots(files, snapshotDir);
    }).not.toThrow();

    const after = fs.readdirSync(snapshotDir)
      .filter(name => name.endsWith(".json"))
      .toSorted()
      .map(name => [name, fs.statSync(path.join(snapshotDir, name)).mtimeMs]);
    expect(after).toEqual(before);
  });

  assertUniqueSnapshotDestinations(files);
  files.forEach((file) => {
    const rel = path.relative(repoRoot, file);
    it(rel, async () => {
      const src = fs.readFileSync(file, "utf8");
      const model = parse(src);
      const json = JSON.stringify(model, null, 2) + "\n";
      await expect(json).toMatchFileSnapshot(path.join(snapshotDir, snapshotName(file)));
    });
  });

  describe("standard SysML views", () => {
    const library = fs.readFileSync(new URL("./FpDiagram.sysml", import.meta.url), "utf8");
    const activity = fs.readFileSync(new URL("./test-utils/interop/activity.sysml", import.meta.url), "utf8");
    const ibd = fs.readFileSync(new URL("./test-utils/interop/ibd.sysml", import.meta.url), "utf8");

    it("uses the bundled library without adding it to the projected model", () => {
      const model = parse(activity);
      expect(model.packages.map(pkg => pkg.name)).toEqual(["PortableActivity"]);
      expect(diagramOf(model)).toMatchObject({
        diagType: "activity",
        direction: "LR",
        shows: { evaluate: "function" },
        tooltips: { evaluate: "Evaluate the example" },
      });
    });

    it("links the qualified structural rendering and decodes part metadata", () => {
      expect(diagramOf(parse(ibd))).toMatchObject({
        diagType: "ibd",
        tooltips: { component: "A component of the board" },
      });
    });

    it("rejects rendering definitions even when their names match the expected usage", () => {
      const wrongKind = library.replace(
        "rendering fpActivityDiagram : GraphicalRendering;",
        "rendering def fpActivityDiagram specializes GraphicalRendering;",
      );
      expect(() => parse(`${wrongKind}\n${activity}`)).toThrow(
        "Render reference 'fpActivityDiagram' in package 'PortableActivity' resolves to rendering definition 'FpDiagram::fpActivityDiagram'; expected rendering usage.",
      );
    });

    it("does not resolve unqualified rendering usages without an import", () => {
      const unimported = activity
        .replace("private import FpDiagram::*;", "")
        .replaceAll("@Fp", "@FpDiagram::Fp");
      expect(() => parse(unimported)).toThrow(
        "Unresolved render reference 'fpActivityDiagram' in package 'PortableActivity'.",
      );
    });

    it("leaves a missing rendering to the projection", () => {
      const model = parse(activity.replace("render fpActivityDiagram;", ""));
      expect(() => requireProjection(model)).toThrow(
        "requires rendering 'FpDiagram::fpActivityDiagram', received '<missing>'",
      );
    });

    it("rejects an unknown presentation field", () => {
      expect(() => parse(activity.replace(":>> role", ":>> unknown"))).toThrow(
        "Unknown presentation field 'FpNodePresentation.unknown'",
      );
    });

    it("requires a string literal in a portable presentation field", () => {
      expect(() => parse(activity.replace('"LR"', "LR"))).toThrow("Expecting token of type 'STRING'");
    });

    it.each([
      ["action evaluate {", '#FpNodePresentation { role = "function"; }'],
      ["view diagram :", '#FpViewPresentation { direction = "LR"; }'],
    ])("rejects legacy presentation prefixes before %s", (declaration, annotation) => {
      expect(() => parse(activity.replace(declaration, `${annotation}\n${declaration}`))).toThrow(
        /Lexer error .*unexpected character: ->#<-/,
      );
    });

    it("attaches presentation metadata to a comment by name without decoding the tooltip twice", () => {
      const source = activity.replace("action evaluate {", String.raw`
        @FpNodePresentation about hint { :>> tooltip = "\"input; output\""; }
        comment hint about evaluate /* Example note */
        action evaluate {
      `);
      expect(diagramOf(parse(source)).tooltips).toEqual({
        hint: '"input; output"',
        evaluate: "Evaluate the example",
      });
    });

    it.each(["missing", "evaluate"])("rejects presentation about a missing or non-comment target: %s", target => {
      const source = activity.replace(
        "action evaluate {",
        `@FpNodePresentation about ${target};\n        action evaluate {`,
      );
      expect(() => parse(source)).toThrow(
        `Presentation metadata target '${target}' must resolve to exactly one comment in 'Compute'.`,
      );
    });

    it("rejects an unresolved type on a declared metadata attribute", () => {
      const missingType = library.replace("attribute role : String;", "attribute role : Missing;");
      expect(() => parse(`${missingType}\n${activity}`)).toThrow(
        "Unresolved attribute type 'Missing' in package 'FpDiagram'.",
      );
    });

    it("adapts a view, rendering, node metadata, and lane order", () => {
      const source = `
  package Example {
    private import FpDiagram::*;

    action def Map { in fn; }

    action def Chain {
      item f {
        out value;
        @FpNodePresentation {
          :>> label = "a ⟶ b";
          :>> role = "hof";
          :>> tooltip = "Function argument";
          :>> laneId = "plain";
          :>> laneLabel = "Plain values";
        }
      }
      action map : Map {
        @FpNodePresentation {
          :>> role = "function";
          :>> laneId = "plain";
        }
      }
      flow from f.value to map.fn;
    }

    view diagram : FpActivityView {
      @FpViewPresentation {
        :>> name = "example";
        :>> direction = "LR";
        :>> alignLaneColumns = "true";
      }
      doc /*Example flow*/
      expose Chain;
      render fpActivityDiagram;
    }
  }
  `;
      const model = parse(source);
      expect(diagramOf(model)).toEqual({
        diagType: "activity",
        title: "Example flow",
        name: "example",
        direction: "LR",
        alignLaneColumns: true,
        shows: { f: "hof", map: "function" },
        tooltips: { f: "Function argument" },
      });
      expect(activityOf(model).body.lanes).toEqual([
        { kind: "lane", id: "plain", label: "Plain values", members: ["f", "map"] },
      ]);
    });

    it("rejects conflicting lane labels", () => {
      const source = `
        package Example {
          private import FpDiagram::*;
          action def Work {
            item a { @FpNodePresentation { :>> laneId = "lane"; :>> laneLabel = "One"; } }
            item b { @FpNodePresentation { :>> laneId = "lane"; :>> laneLabel = "Two"; } }
          }
        }`;
      expect(() => parse(source)).toThrow("Conflicting laneLabel for lane 'lane'.");
    });

    it("rejects invalid presentation directions and numeric lane slots", () => {
      const invalidDirection = `
        package Example {
          private import FpDiagram::*;
          action def Work {}
          view diagram : FpActivityView {
            @FpViewPresentation { :>> direction = "DIAGONAL"; }
            expose Work;
            render fpActivityDiagram;
          }
        }`;
      expect(() => parse(invalidDirection)).toThrow(
        'Invalid FpViewPresentation.direction value "DIAGONAL": expected "LR" or "TB".',
      );

      const invalidSlot = `
        package Example {
          private import FpDiagram::*;
          action def Work {
            item a { @FpNodePresentation { :>> laneId = "lane"; :>> laneLabel = "Lane"; :>> laneSlot = "many"; } }
          }
        }`;
      expect(() => parse(invalidSlot)).toThrow(
        'Invalid FpNodePresentation.laneSlot value "many": expected a finite number.',
      );
    });

    it("uses the first matching field across presentation blocks", () => {
      const source = `
        package Example {
          private import FpDiagram::*;
          action def Work {
            item a {
              @FpNodePresentation { :>> label = "First"; }
              @FpNodePresentation { :>> label = "Second"; }
            }
          }
        }`;
      const model = parse(source);
        expect(model.packages[0]?.actionDefs[0]?.body?.items[0]?.label).toBe("First");
    });

    it("preserves numeric lane identifiers and declaration slot ordering", () => {
      const source = `
        package Example {
          private import FpDiagram::*;
          action def Work {
            item secondItem { @FpNodePresentation { :>> laneId = "10"; :>> laneLabel = "Numeric"; :>> laneSlot = "2"; } }
            item firstItem { @FpNodePresentation { :>> laneId = "10"; :>> laneLabel = "Numeric"; :>> laneSlot = "1"; } }
          }
        }`;
      const model = parse(source);
        expect(model.packages[0]?.actionDefs[0]?.body?.lanes).toEqual([
        { kind: "lane", id: "10", label: "Numeric", members: ["firstItem", "secondItem"], memberSlots: [1, 2] },
      ]);
    });

    describe("explicit relationships", () => {
      const relationships = fs.readFileSync(
        new URL("./test-utils/interop/relationships.sysml", import.meta.url),
        "utf8",
      );
      const build = (source: string) => {
        const model = parse(source);
        return buildActivityGraph(activityOf(model), diagramOf(model), model.packages);
      };

      it("links named flows, guarded successions, and comment targets", () => {
        const def = activityOf(parse(relationships)).body;
        expect(def.successions).toEqual([
          { kind: "succession", from: "test", to: "toCheck", guard: { condition: "test.isValid", negated: false } },
          { kind: "succession", from: "test", to: "toReport", guard: { condition: "test.isValid", negated: true } },
          { kind: "succession", from: "check", to: "log" },
        ]);
        expect(def.notes).toEqual([
          { kind: "note", id: "why", target: "test", text: "Only valid input reaches check." },
        ]);
        expect(build(relationships).edges).toEqual([
          { kind: "objectFlow", from: "input", to: "test", isHof: false },
          { kind: "objectFlow", from: "test", to: "check", label: "valid", isHof: false, dstPin: "candidate" },
          { kind: "objectFlow", from: "test", to: "report", label: "not test.isValid", isHof: false, dstPin: "reason" },
          { kind: "controlFlow", from: "check", to: "log" },
          { kind: "noteAttachment", from: "why", to: "test" },
        ]);
      });

      it("keeps node and view metadata through a public re-export", () => {
        const model = parse(relationships);
        expect(activityOf(model).body.actions.find(action => action.id === "check")?.label).toBe("Check input");
        expect(diagramOf(model).direction).toBe("LR");
      });

      it("rejects presentation references through a private import", () => {
        const source = relationships.replace("public import FpDiagram::*;", "private import FpDiagram::*;");
        expect(() => parse(source)).toThrow(
          "Unresolved metadata 'Bridge::FpEdgePresentation' in package 'PortableRelationships'.",
        );
      });

      it.each([
        ["ScalarValues::Boolean", ""],
        ["Boolean", "private import ScalarValues::Boolean;"],
      ])("validates a guard using the linked type of %s", (type, imports) => {
        const source = relationships
          .replace("package PortableRelationships {", `package PortableRelationships { ${imports}`)
          .replace("out isValid : ScalarValues::Boolean;", `out isValid : ${type};`);
        const condition = activityOf(parse(source)).body.decisions[0]?.features?.find(f => f.id === "isValid");
        expect(condition).toMatchObject({
          type,
          typeDefinition: { qualifiedName: "ScalarValues::Boolean", kind: "dataType" },
        });
        expect(build(source).edges).toContainEqual(expect.objectContaining({ to: "check", label: "valid" }));
      });

      it("rejects a same-named item as a guard type even when the scalar is imported", () => {
        const source = relationships
          .replace("package PortableRelationships {", `
            package PortableRelationships { private import ScalarValues::Boolean; item def Boolean;`)
          .replace("out isValid : ScalarValues::Boolean;", "out isValid : Boolean;");
        expect(() => build(source)).toThrow("guard 'test.isValid' must name a Boolean output");
      });

      it("rejects an unimported Boolean before building the graph", () => {
        const source = relationships.replace("out isValid : ScalarValues::Boolean;", "out isValid : Boolean;");
        expect(() => parse(source)).toThrow("Unresolved directed feature type 'Boolean'");
      });

      it("links flow ends by feature name, not parameter order", () => {
        const extra = "in extra : ScalarValues::Integer;";
        const before = relationships.replace("in candidate", `${extra}\n        in candidate`);
        const after = relationships.replace("out accepted", `${extra}\n        out accepted`);
        const pins = [before, after].map(source => build(source).edges.find(edge => edge.to === "check"));
        expect(pins).toEqual([before, after].map(() => expect.objectContaining({ dstPin: "candidate" })));
      });

      it.each([
        ["to check.candidate", "to check.missing", "unknown feature 'check.missing'"],
        ["from test.passed", "from test.value", "feature 'test.value' is not directed 'out'"],
        ["if test.isValid then toCheck", "if test.passed then toCheck",
          "guard 'test.passed' must name a Boolean output of decision 'test'"],
      ])("rejects %s replaced by %s", (original, replacement, error) => {
        expect(() => build(relationships.replace(original, replacement))).toThrow(error);
      });
    });

    describe("namespace linking", () => {
      const definitionOf = (source: string, packageName = "B") => {
        const pkg = parse(source).packages.find(candidate => candidate.name === packageName);
        return pkg?.actionDefs.find(def => def.name === "Use")?.body?.actions[0]?.definition;
      };
      const user = (members: string, reference = "X") =>
        `package B { ${members} action def Use { action x : ${reference}; } }`;

      it.each([
        ["action def X; action def X;", ""],
        ["action def X; part def 'X';", user("", "A::X")],
      ])("rejects duplicate owned names across declarations: %s", (declarations, reference) => {
        expect(() => parse(`package A { ${declarations} } ${reference}`)).toThrow(
          "Duplicate member 'X' in package 'A'.",
        );
      });

      it("does not resolve a definition from an unimported sibling package", () => {
        expect(() => parse(`package A { action def X; } ${user("")}`)).toThrow(
          "Unresolved action type 'X' in package 'B'.",
        );
      });

      it.each([
        ["a membership import", user("private import A::X;")],
        ["a wildcard import", user("private import A::*;")],
        ["a qualified reference", user("", "A::X")],
      ])("resolves a sibling definition through %s", (_description, source) => {
        expect(definitionOf(`package A { action def X; } ${source}`)).toBe("A::X");
      });

      it("prefers a local definition over an imported one", () => {
        expect(definitionOf(`package A { action def X; } ${user("private import A::*; action def X;")}`))
          .toBe("B::X");
      });

      const reexported = `
        package A { action def X; }
        package Left { public import A::*; }
        package Right { public import A::X; }
        package Bridge { public import Left::*; public import Right::*; }
      `;

      it.each([
        user("private import Left::*; private import Right::*;"),
        user("", "Bridge::X"),
      ])("resolves two public import paths to the same definition", source => {
        expect(definitionOf(`${reexported} ${source}`)).toBe("A::X");
      });

      it("reports distinct same-named definitions as ambiguous even with repeated imports", () => {
        const source = `${reexported} package C { action def X; } ${user("private import Bridge::*; private import C::*;")}`;
        expect(() => parse(source)).toThrow(
          "Ambiguous action type 'X' in package 'B'; candidates: A::X, C::X.",
        );
      });

      it("rejects a reference to the wrong kind of element", () => {
        expect(() => parse(`package A { part def X; } ${user("", "A::X")}`)).toThrow(
          "Action type 'A::X' in package 'B' resolves to part definition 'A::X'; expected action definition.",
        );
      });

      it("rejects an import of a missing package or member", () => {
        expect(() => parse(`package A { action def X; } ${user("private import Missing::*; private import A::Y;", "A::X")}`))
          .toThrow("Unresolved import 'Missing::*' in package 'B'. Unresolved import 'A::Y' in package 'B'.");
      });

      it.each(["A::X", "A::*"])("requires explicit visibility on import %s", path => {
        const library = "package A { action def X; }";
        expect(() => parse(`${library} ${user(`import ${path};`)}`)).toThrow(/^Parse error:/);
        expect(definitionOf(`${library} ${user(`private import ${path};`)}`)).toBe("A::X");
        expect(definitionOf(`${library} ${user(`public import ${path};`)}`)).toBe("A::X");
      });

      it("re-exports public imports but not private ones", () => {
        const library = "package A { action def X; } package Public { public import A::*; } package Private { private import A::*; }";
        expect(definitionOf(`${library} ${user("private import Public::*;")}`)).toBe("A::X");
        expect(() => parse(`${library} ${user("private import Private::*;")}`)).toThrow(
          "Unresolved action type 'X' in package 'B'.",
        );
      });
    });

    describe("malformed input diagnostics", () => {
      it("preserves lexer locations and messages", () => {
        expect(() => parse("package Example {\n  $\n}")).toThrow(
          "Lexer error at 2:3: unexpected character: ->$<- at offset: 20, skipped 1 characters.",
        );
      });

      it("preserves unexpected parser tokens", () => {
        expect(() => parse("package Example {\n  nonsense\n}")).toThrow(
          "Parse error: Expecting token of type '}' but found `nonsense`. (token 'nonsense')",
        );
      });
    });
  });

  describe("model names, types, and display text", () => {
    const typing = fs.readFileSync(new URL("./test-utils/interop/typing.sysml", import.meta.url), "utf8");

    it("links a qualified action type and renders literals and captions independently of identity", async () => {
      const model = parse(typing);
      const values = requireAt(model.packages, 1);
      const calculation = requireAt(values.actionDefs, 0).body;
      expect(calculation?.actions).toMatchObject([{
        id: "evaluate",
        type: "TypeLibrary::'evaluate value'",
        definition: "TypeLibrary::'evaluate value'",
      }]);
      expect(calculation?.items).toMatchObject([
        {
          kind: "attribute", id: "'starting value'", type: "ScalarValues::Integer", value: "-3",
          typeDefinition: { qualifiedName: "ScalarValues::Integer", kind: "dataType" },
        },
        { kind: "item", id: "expression", type: undefined, label: "3 + 3" },
      ]);

      const svg = await modelToSvg(model, "typed values");
      expect(svg).toContain(">_</text>");
      expect(svg).not.toContain(">result</text>");
      expect(svg).toContain('class="pin pin-out"');
      expect(svg).toContain(">-3</text>");
      expect(svg).toContain(">3 + 3</text>");
    });

    it.each([
      ["action def Hidden { item x : Missing; }", "Unresolved item type 'Missing'"],
      ["part def Hidden { part x : Missing; }", "Unresolved part type 'Missing'"],
      ["action def Hidden { in x : Wrong; }", "Parameter type 'Wrong' in package 'Other' resolves to action definition"],
      ["action def Hidden { item x : Wrong; }", "Item type 'Wrong' in package 'Other' resolves to action definition"],
      ["action def Hidden { attribute x : Payload = 1; }",
        "Attribute type 'Payload' in package 'Other' resolves to item definition"],
      ["part def Hidden { part x : Payload; }", "Part type 'Payload' in package 'Other' resolves to item definition"],
    ])("rejects invalid types outside the exposed root: %s", (definition, diagnostic) => {
      expect(() => parse(`${typing} package Other { action def Wrong; item def Payload; ${definition} }`))
        .toThrow(diagnostic);
    });

    it("resolves quoted and unquoted spellings of the same identifier", () => {
      const model = parse(typing.replace("expose Compute;", "expose 'Compute';"));
      expect(requireAt(requireAt(model.packages, 1).views, 0).exposes).toEqual(["PortableValues::Compute"]);
    });

    it("reserves bare via but accepts it quoted and within a longer identifier", () => {
      expect(() => parse("package P { action def Work { item via; } }")).toThrow(/^Lexer error at /);
      const model = parse("package P { action def Work { item 'via'; item viaValue; } }");
      expect(model.packages[0]?.actionDefs[0]?.body?.items.map(item => item.id)).toEqual(["via", "viaValue"]);
    });

    it.each([
      ["in _ : Integer; out _ : Integer;", "_"],
      ["in arg : Integer; out 'arg' : Integer;", "arg"],
    ])("rejects duplicate parameter names across directions: %s", (parameters, name) => {
      expect(() => parse(`package P { private import ScalarValues::Integer; action def Double { ${parameters} } }`)).toThrow(
        `Duplicate parameter name '${name}' in action definition 'Double'`,
      );
    });

    it.each([
      ["quoted string type", 'package P { action def Work { item x : "Display"; } }'],
      ["generic-like type", "package P { action def Work { item x : T<A>; } }"],
      ["unclosed generic-like type", "package P { action def Work { item x : T<A; } }"],
      ["feature chain in a type", "package P { action def Work { item x : P.A; } }"],
      ["qualified declaration", "package P { action def P::Work; }"],
      ["reserved keyword as an identifier", "package P { action def Work { item state; } }"],
      ["missing parameter terminator", "package P { action def Work { in x : Int } }"],
      ["missing value terminator", "package P { action def Work { attribute x : Int = 3 } }"],
      ["missing usage terminator", "package P { part def Board { part component } }"],
    ])("rejects %s", (_description, source) => {
      expect(() => parse(source)).toThrow(/^(Parse|Lexer) error/);
    });
  });
});
