/**
 * Snapshot tests for the SysML → AST parser.
 *
 * Captures the parsed Model for every fixture under docs/ so parser changes
 * surface as reviewable JSON diffs independently from the renderer's SVG
 * snapshots.  Update with `npx vitest run -u` after intentional grammar
 * changes.
 */

import fs from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parse } from "./parser.ts";
import { requireAt } from "./lib/fp.ts";
import { findSysmlFiles, repoRoot } from "./test-utils/fixtures.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const snapshotDir = path.join(here, "__ast_snapshots__");

const snapshotName = (file: string): string => `${path.basename(file, ".sysml")}.json`;

const snapshotCollisions = (files: readonly string[]): string[] =>
  Object.entries(
    files.reduce<Record<string, string[]>>((destinations, file) => {
      const destination = snapshotName(file);
      return {
        ...destinations,
        [destination]: [...(destinations[destination] ?? []), file],
      };
    }, {}),
  )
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

function assertNoObsoleteSnapshots(files: readonly string[], directory: string): void {
  const expected = new Set(files.map(snapshotName));
  const obsolete = fs.readdirSync(directory)
    .filter(name => name.endsWith(".json") && !expected.has(name))
    .toSorted();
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

  it("reports obsolete snapshots left by a renamed fixture without deleting files", () => {
    const temporaryRoot = fs.mkdtempSync(path.join(tmpdir(), "fp-obsolete-ast-snapshot-"));
    const docsDirectory = path.join(temporaryRoot, "docs");
    const snapshotDirectory = path.join(temporaryRoot, "snapshots");
    const fixtureDirectory = path.join(docsDirectory, "chapter");
    const oldSnapshot = path.join(snapshotDirectory, "old-name.json");
    const newSnapshot = path.join(snapshotDirectory, "new-name.json");
    try {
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
    } finally {
      fs.rmSync(temporaryRoot, { recursive: true, force: true });
    }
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
    it("adapts a view, rendering, node metadata, and lane order", () => {
      const source = `
  package Example {
    private import FpDiagram::*;

    action def Chain {
      #FpNodePresentation {
        role = "hof";
        tooltip = "Function argument";
        laneId = "plain";
        laneLabel = "Plain values";
        laneOrder = "0";
        laneMemberOrder = "0";
      }
      item f : "a ⟶ b";
      #FpNodePresentation {
        role = "function";
        laneId = "plain";
        laneLabel = "Plain values";
        laneOrder = "0";
        laneMemberOrder = "1";
      }
      action map : Map;
      flow from f to map;
    }

    #FpViewPresentation { name = "example"; direction = "LR"; alignLaneColumns = "true"; }
    view diagram : FpActivityView {
      doc /*Example flow*/
      expose Chain;
      render fpActivityDiagram;
    }
  }
  `;
      const model = parse(source);
      expect(model.diagram).toEqual({
        diagType: "activity",
        title: "Example flow",
        name: "example",
        direction: "LR",
        alignLaneColumns: true,
        render: "Chain",
        shows: { f: "hof", map: "function" },
        tooltips: { f: "Function argument" },
      });
      expect(requireAt(requireAt(model.packages, 0).activityDefs, 0).lanes).toEqual([
        { kind: "lane", id: "plain", label: "Plain values", members: ["f", "map"] },
      ]);
    });

    describe("malformed input diagnostics", () => {
      it("preserves lexer locations and messages", () => {
        expect(() => parse("package Example {\n  @\n}")).toThrow(
          "Lexer error at 2:3: unexpected character: ->@<- at offset: 20, skipped 1 characters.",
        );
      });

      it("preserves unexpected parser tokens", () => {
        expect(() => parse("package Example {\n  nonsense\n}")).toThrow(
          "Parse error: Expecting token of type '}' but found `nonsense`. (token 'nonsense')",
        );
      });
    });
  });
});
