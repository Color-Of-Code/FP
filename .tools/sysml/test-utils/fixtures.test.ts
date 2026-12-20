import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { findFiles, findSysmlFiles } from "./fixtures.ts";

const fixturesPath = fileURLToPath(new URL("./fixtures.ts", import.meta.url));

describe("shared SysML fixture discovery", () => {
  it("keeps Make, lint, and snapshot paths in parity for nested and generated folders", () => {
    const docsRoot = mkdtempSync(path.join(tmpdir(), "fp-fixture-discovery-"));
    const nestedChapter = path.join(docsRoot, "track", "nested-chapter");
    const generated = path.join(docsRoot, "track", ".next", "rendered");
    const dependency = path.join(docsRoot, "track", "node_modules", "package");
    try {
      mkdirSync(nestedChapter, { recursive: true });
      mkdirSync(generated, { recursive: true });
      mkdirSync(dependency, { recursive: true });
      writeFileSync(path.join(nestedChapter, "diagram.sysml"), "");
      writeFileSync(path.join(generated, "generated.sysml"), "");
      writeFileSync(path.join(dependency, "dependency.sysml"), "");

      const generatedList = execFileSync(
        process.execPath,
        ["--experimental-strip-types", fixturesPath, docsRoot],
        { encoding: "utf8" },
      ).trim().split(/\r?\n/);
      const testList = findSysmlFiles(docsRoot);
      const lintList = [...findFiles(docsRoot, [".sysml"])].sort();
      const relativePaths = (files: string[]) =>
        files.map(file => path.relative(docsRoot, file).split(path.sep).join("/"));

      expect(relativePaths(generatedList)).toEqual(["track/nested-chapter/diagram.sysml"]);
      expect(relativePaths(testList)).toEqual(relativePaths(generatedList));
      expect(relativePaths(lintList)).toEqual(relativePaths(generatedList));
    } finally {
      rmSync(docsRoot, { recursive: true, force: true });
    }
  });
});
