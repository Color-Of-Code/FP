import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { generateBatch } from "./cli.ts";

const cliPath = fileURLToPath(new URL("./cli.ts", import.meta.url));
const source = `
package Example {
    private import FpDiagram::*;
    action def Calculation {
        item input : "1";
        item output : "1";
        flow from input to output;
    }
    view diagram : FpActivityView {
        doc /* Batch test */
        expose Calculation;
        render fpActivityDiagram;
    }
}
`;

function runCli(...args: string[]) {
  return spawnSync(process.execPath, ["--experimental-strip-types", cliPath, ...args], {
    encoding: "utf8",
  });
}

function setMtime(file: string, milliseconds: number): void {
  const date = new Date(milliseconds);
  utimesSync(file, date, date);
}

describe("SysML CLI", () => {
  it("renders only stale pairs in batch mode", () => {
    const directory = mkdtempSync(path.join(tmpdir(), "fp-sysml-batch-"));
    try {
      const tools = path.join(directory, "tool.ts");
      const sourceA = path.join(directory, "a.sysml");
      const sourceB = path.join(directory, "b.sysml");
      const outputA = path.join(directory, "a.svg");
      const outputB = path.join(directory, "b.svg");
      writeFileSync(tools, "");
      writeFileSync(sourceA, source);
      writeFileSync(sourceB, source);
      writeFileSync(outputA, "current A");
      writeFileSync(outputB, "current B");
      setMtime(sourceA, 1_000_000);
      setMtime(sourceB, 1_000_000);
      setMtime(tools, 2_000_000);
      setMtime(outputA, 3_000_000);
      setMtime(outputB, 3_000_000);

      const upToDate = runCli(
        "--batch",
        "--tools",
        tools,
        "--pairs",
        sourceA,
        outputA,
        sourceB,
        outputB,
      );
      expect(upToDate.status).toBe(0);
      expect(upToDate.stdout).not.toContain("generated");

      setMtime(sourceA, 4_000_000);
      const rebuilt = runCli(
        "--batch",
        "--tools",
        tools,
        "--pairs",
        sourceA,
        outputA,
        sourceB,
        outputB,
      );
      expect(rebuilt.status).toBe(0);
      expect(rebuilt.stdout).toContain(`generated ${outputA}`);
      expect(rebuilt.stdout).not.toContain(outputB);
      expect(readFileSync(outputA, "utf8")).toContain("<svg");
      expect(readFileSync(outputB, "utf8")).toBe("current B");

      const noOp = runCli(
        "--batch",
        "--tools",
        tools,
        "--pairs",
        sourceA,
        outputA,
        sourceB,
        outputB,
      );
      expect(noOp.status).toBe(0);
      expect(noOp.stdout).not.toContain("generated");
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("does not enter the renderer when every batch pair is current", async () => {
    const directory = mkdtempSync(path.join(tmpdir(), "fp-sysml-batch-current-"));
    try {
      const tools = path.join(directory, "tool.ts");
      const input = path.join(directory, "current.sysml");
      const output = path.join(directory, "current.svg");
      writeFileSync(tools, "");
      writeFileSync(input, source);
      writeFileSync(output, "<svg />");
      setMtime(tools, 1_000_000);
      setMtime(input, 2_000_000);
      setMtime(output, 3_000_000);
      const generateFile = vi.fn(() => Promise.resolve());

      await generateBatch([[input, output]], [tools], generateFile);

      expect(generateFile).not.toHaveBeenCalled();
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("names the source when a batch generation fails", () => {
    const directory = mkdtempSync(path.join(tmpdir(), "fp-sysml-batch-fail-"));
    try {
      const tools = path.join(directory, "tool.ts");
      const input = path.join(directory, "broken.sysml");
      const output = path.join(directory, "broken.svg");
      writeFileSync(tools, "");
      writeFileSync(input, "package Broken {");

      const result = runCli("--batch", "--tools", tools, "--pairs", input, output);
      expect(result.status).not.toBe(0);
      expect(result.stderr).toContain(`Failed to generate '${input}'`);
      expect(() => readFileSync(output)).toThrow();
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("keeps the single-file invocation", () => {
    const directory = mkdtempSync(path.join(tmpdir(), "fp-sysml-single-"));
    try {
      const input = path.join(directory, "single.sysml");
      const output = path.join(directory, "single.svg");
      writeFileSync(input, source);

      execFileSync(process.execPath, ["--experimental-strip-types", cliPath, input, output]);
      expect(readFileSync(output, "utf8")).toContain("<svg");
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it.each([
    {
      source: source.replace("FpActivityView", "FpActvityView"),
      diagnostic:
        "Unsupported view type 'FpActvityView' for view 'Example::diagram'. Supported types: FpActivityView, FpIbdView",
    },
    {
      source: source.replace("FpActivityView", "FpIbdView"),
      diagnostic:
        "View 'Example::diagram' of type 'FpIbdView' requires rendering 'fpIbdDiagram', received 'fpActivityDiagram'.",
    },
  ])("rejects unsupported view configurations with an actionable diagnostic", ({ source, diagnostic }) => {
    const directory = mkdtempSync(path.join(tmpdir(), "fp-sysml-invalid-view-"));
    try {
      const input = path.join(directory, "invalid.sysml");
      const output = path.join(directory, "invalid.svg");
      writeFileSync(input, source);

      const result = runCli(input, output);

      expect(result.status).not.toBe(0);
      expect(result.stderr).toContain(diagnostic);
      expect(() => readFileSync(output)).toThrow();
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
