import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { findFiles, findSysmlFiles } from "./source-files.ts";
import { tempDirectory } from "./test-utils/temp-directory.ts";

const sourceFilesPath = fileURLToPath(new URL("./source-files.ts", import.meta.url));

describe("shared SysML fixture discovery", () => {
  it("does not print paths when imported by a script with the same filename suffix", () => {
    const script = path.join(tempDirectory("fp-source-files-import-"), "other-source-files.ts");
    const sourceFilesUrl = new URL("./source-files.ts", import.meta.url).href;
    writeFileSync(script, `import ${JSON.stringify(sourceFilesUrl)};\n`);

    const output = execFileSync(process.execPath, ["--experimental-strip-types", script], {
      encoding: "utf8",
    });
    expect(output).toBe("");
  });

  it("keeps Make, lint, and snapshot paths in parity for nested and generated folders", () => {
    const docsRoot = tempDirectory("fp-fixture-discovery-");
    const nestedChapter = path.join(docsRoot, "track", "nested-chapter");
    const generated = path.join(docsRoot, "track", ".next", "rendered");
    const dependency = path.join(docsRoot, "track", "node_modules", "package");
    mkdirSync(nestedChapter, { recursive: true });
    mkdirSync(generated, { recursive: true });
    mkdirSync(dependency, { recursive: true });
    writeFileSync(path.join(nestedChapter, "diagram.sysml"), "");
    writeFileSync(path.join(generated, "generated.sysml"), "");
    writeFileSync(path.join(dependency, "dependency.sysml"), "");

    const generatedList = execFileSync(
      process.execPath,
      ["--experimental-strip-types", sourceFilesPath, docsRoot],
      { encoding: "utf8" },
    ).trim().split(/\r?\n/);
    const testList = findSysmlFiles(docsRoot);
    const lintList = [...findFiles(docsRoot, [".sysml"])].sort();
    const relativePaths = (files: string[]) =>
      files.map(file => path.relative(docsRoot, file).split(path.sep).join("/"));

    expect(relativePaths(generatedList)).toEqual(["track/nested-chapter/diagram.sysml"]);
    expect(relativePaths(testList)).toEqual(relativePaths(generatedList));
    expect(relativePaths(lintList)).toEqual(relativePaths(generatedList));
  });
});
