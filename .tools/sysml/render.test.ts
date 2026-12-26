/**
 * Snapshot tests for the SysML → SVG rendering pipeline.
 *
 * For every *.sysml source under docs/ this test renders the model and
 * compares the result against the committed *.svg sibling using vitest's
 * `toMatchFileSnapshot`. The geometry audit also checks the serialized
 * wires and shapes independently of the snapshot comparison.
 *
 * Update snapshots after intentional changes with:
 *   npx vitest run -u
 */

import path from "node:path";
import { describe, expect, it } from "vitest";
import { findSysmlFiles, repoRoot } from "./source-files.ts";
import { auditSvg } from "./test-utils/svg-geometry.ts";
import { renderFixture } from "./test-utils/render-fixture.ts";

describe("SysML → SVG snapshots", () => {
  const files = findSysmlFiles();
  if (files.length === 0) {
    it("finds at least one SysML source", () => {
      throw new Error("No .sysml fixtures found under docs/");
    });
    return;
  }

  files.forEach(file => {
    const rel = path.relative(repoRoot, file);
    it(rel, async () => {
      const svg = await renderFixture(file);
      expect(auditSvg(svg).map(finding => `${finding.kind}: ${finding.detail}`)).toEqual([]);
      const snapshotPath = file.replace(/\.sysml$/, ".svg");
      await expect(svg).toMatchFileSnapshot(snapshotPath);
    });
  });
});
