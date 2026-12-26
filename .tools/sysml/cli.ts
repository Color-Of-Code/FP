#!/usr/bin/env node --experimental-strip-types
/**
 * CLI entry point: SysML v2 → SVG transpiler.
 *
 * Usage:
 *   node --experimental-strip-types .tools/sysml/cli.ts <input.sysml> <output.svg>
 *   node --experimental-strip-types .tools/sysml/cli.ts --batch --tools <tool.ts...> --pairs <input.sysml> <output.svg> [...]
 */

import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { errorMessage } from "./build/diagnostics.ts";
import { requireAt } from "./lib/fp.ts";

export function writeSvgAtomically(outFile: string, svg: string): void {
  const tempFile = path.join(path.dirname(outFile), `.svg-${randomUUID()}.tmp`);
  try {
    fs.writeFileSync(tempFile, svg, { encoding: "utf8", flag: "wx" });
    fs.renameSync(tempFile, outFile);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    try {
      fs.rmSync(tempFile, { force: true });
    } catch (cleanupError) {
      const cleanupMessage = cleanupError instanceof Error
        ? cleanupError.message
        : String(cleanupError);
      throw new AggregateError(
        [error, cleanupError],
        `Failed to write SVG '${outFile}': ${message}; failed to remove temporary file '${tempFile}': ${cleanupMessage}`,
        { cause: error },
      );
    }
    throw new Error(`Failed to write SVG '${outFile}': ${message}`, { cause: error });
  }
}

async function generate(inFile: string, outFile: string): Promise<void> {
  const [{ parse }, { modelToSvg }] = await Promise.all([
    import("./parser.ts"),
    import("./render/index.ts"),
  ]);
  const src = fs.readFileSync(inFile, "utf8");
  const model = parse(src);
  const baseName = path.basename(inFile, ".sysml");
  const svg = await modelToSvg(model, baseName);
  writeSvgAtomically(outFile, svg);
  console.log(`  generated ${outFile}`);
}

export async function generateBatch(
  pairs: readonly (readonly [string, string])[],
  tools: readonly string[],
  generateFile: typeof generate = generate,
): Promise<void> {
  const toolsMtime = Math.max(...tools.map(tool => fs.statSync(tool).mtimeMs));
  await pairs.reduce<Promise<void>>(
    (previous, pair) => previous.then(() => renderIfStale(pair, toolsMtime, generateFile)),
    Promise.resolve(),
  );
}

function needsRender(sourceMtime: number, outputMtime: number, toolsMtime: number): boolean {
  return outputMtime < Math.max(sourceMtime, toolsMtime);
}

async function renderIfStale(
  [inFile, outFile]: readonly [string, string],
  toolsMtime: number,
  generateFile: typeof generate,
): Promise<void> {
  try {
    const sourceMtime = fs.statSync(inFile).mtimeMs;
    const outputMtime = fs.existsSync(outFile) ? fs.statSync(outFile).mtimeMs : -1;
    if (needsRender(sourceMtime, outputMtime, toolsMtime)) {
      await generateFile(inFile, outFile);
    }
  } catch (cause) {
    throw new Error(
      `Failed to generate '${inFile}': ${errorMessage(cause)}`,
      { cause },
    );
  }
}

function batchArguments(args: string[]): {
  tools: string[];
  pairs: [string, string][];
} {
  const usage = "Usage: sysml-to-svg --batch --tools <tool.ts...> --pairs <input.sysml> <output.svg> [...]";
  const pairsIndex = args.indexOf("--pairs");
  if (args[0] !== "--batch" || args[1] !== "--tools" || pairsIndex < 3) {
    throw new Error(usage);
  }
  const pairArgs = args.slice(pairsIndex + 1);
  if (pairArgs.length === 0 || pairArgs.length % 2 !== 0) {
    throw new Error(usage);
  }
  const pairs = Array.from({ length: pairArgs.length / 2 }, (_, index): [string, string] => [
    requireAt(pairArgs, index * 2),
    requireAt(pairArgs, index * 2 + 1),
  ]);
  return { tools: args.slice(2, pairsIndex), pairs };
}

const args = process.argv.slice(2);
const isCli = process.argv[1]?.endsWith("cli.ts") ?? false;
if (isCli) {
  if (args[0] === "--batch") {
    const { tools, pairs } = batchArguments(args);
    await generateBatch(pairs, tools);
  } else {
    const [inFile, outFile] = args;
    if (!inFile || !outFile || args.length !== 2) {
      console.error("Usage: sysml-to-svg <input.sysml> <output.svg>");
      process.exit(1);
    }
    await generate(inFile, outFile);
  }
}
