import fs from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { generateBatch, writeSvgAtomically } from "./cli.ts";

const cliPath = fileURLToPath(new URL("./cli.ts", import.meta.url));
const source = `
package Example {
    private import FpDiagram::*;
    action def Calculation {
        item input { out value; }
        item output { in value; }
        flow from input.value to output.value;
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

function captureError(operation: () => void): Error {
  try {
    operation();
  } catch (error) {
    if (error instanceof Error) return error;
    throw new Error(`Expected an Error, received ${String(error)}`);
  }
  throw new Error("Expected operation to fail");
}

describe("SysML CLI", () => {
  it("preserves the existing SVG and removes the temp file on write failure", () => {
    const directory = mkdtempSync(path.join(tmpdir(), "fp-sysml-write-fail-"));
    const output = path.join(directory, "diagram.svg");
    const originalError = new Error("write denied");
    writeFileSync(output, "previous SVG");
    const write = vi.spyOn(fs, "writeFileSync").mockImplementation(() => {
      throw originalError;
    });
    try {
      const error = captureError(() => {
        writeSvgAtomically(output, "replacement SVG");
      });

      expect(error.message).toBe(`Failed to write SVG '${output}': write denied`);
      expect(error.cause).toBe(originalError);
      expect(readFileSync(output, "utf8")).toBe("previous SVG");
      expect(readdirSync(directory)).toEqual(["diagram.svg"]);
    } finally {
      write.mockRestore();
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("preserves the existing SVG and removes the temp file on rename failure", () => {
    const directory = mkdtempSync(path.join(tmpdir(), "fp-sysml-rename-fail-"));
    const output = path.join(directory, "diagram.svg");
    const originalError = new Error("rename denied");
    writeFileSync(output, "previous SVG");
    const rename = vi.spyOn(fs, "renameSync").mockImplementation(() => {
      throw originalError;
    });
    try {
      const error = captureError(() => {
        writeSvgAtomically(output, "replacement SVG");
      });

      expect(error.message).toBe(`Failed to write SVG '${output}': rename denied`);
      expect(error.cause).toBe(originalError);
      expect(readFileSync(output, "utf8")).toBe("previous SVG");
      expect(readdirSync(directory)).toEqual(["diagram.svg"]);
    } finally {
      rename.mockRestore();
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("reports the output path and exits nonzero when the SVG cannot be replaced", () => {
    const directory = mkdtempSync(path.join(tmpdir(), "fp-sysml-output-fail-"));
    const input = path.join(directory, "input.sysml");
    const output = path.join(directory, "blocked.svg");
    try {
      writeFileSync(input, source);
      mkdirSync(output);

      const result = runCli(input, output);

      expect(result.status).not.toBe(0);
      expect(result.stderr).toContain(`Failed to write SVG '${output}'`);
      expect(readdirSync(directory).toSorted()).toEqual(["blocked.svg", "input.sysml"]);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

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

  it("skips equal timestamps without entering the renderer", async () => {
    const directory = mkdtempSync(path.join(tmpdir(), "fp-sysml-batch-current-"));
    try {
      const tools = path.join(directory, "tool.ts");
      const input = path.join(directory, "current.sysml");
      const output = path.join(directory, "current.svg");
      writeFileSync(tools, "");
      writeFileSync(input, source);
      writeFileSync(output, "<svg />");
      setMtime(tools, 2_000_000);
      setMtime(input, 2_000_000);
      setMtime(output, 2_000_000);
      const generateFile = vi.fn(() => Promise.resolve());

      await generateBatch([[input, output]], [tools], generateFile);

      expect(generateFile).not.toHaveBeenCalled();
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("stops inspecting the batch after the second pair fails", async () => {
    const directory = mkdtempSync(path.join(tmpdir(), "fp-sysml-batch-sequential-"));
    try {
      const tools = path.join(directory, "tool.ts");
      const pairs = [
        [path.join(directory, "a.sysml"), path.join(directory, "a.svg")],
        [path.join(directory, "b.sysml"), path.join(directory, "b.svg")],
        [path.join(directory, "c.sysml"), path.join(directory, "c.svg")],
      ] as const;
      writeFileSync(tools, "");
      pairs.forEach(([input], index) => {
        writeFileSync(input, source);
        setMtime(input, (index + 2) * 1_000_000);
      });
      setMtime(tools, 1_000_000);

      const failure = new Error("render failed");
      const generateFile = vi.fn((input: string) =>
        input === pairs[1][0] ? Promise.reject(failure) : Promise.resolve());
      const stat = vi.spyOn(fs, "statSync");
      try {
        await expect(
          generateBatch(pairs, [tools], generateFile),
        ).rejects.toMatchObject({
          message: `Failed to generate '${pairs[1][0]}': render failed`,
          cause: failure,
        });

        expect(generateFile).toHaveBeenCalledTimes(2);
        expect(stat).not.toHaveBeenCalledWith(pairs[2][0]);
      } finally {
        stat.mockRestore();
      }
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
