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
import { E, pipe, TE } from "./lib/fp.ts";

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
  const result = await pipe(
    pairs,
    TE.traverseSeqArray(pair => renderIfStale(pair, toolsMtime, generateFile)),
  )();
  pipe(
    result,
    E.match(
      error => {
        throw error;
      },
      () => undefined,
    ),
  );
}

function needsRender(sourceMtime: number, outputMtime: number, toolsMtime: number): boolean {
  return outputMtime < Math.max(sourceMtime, toolsMtime);
}

function renderIfStale(
  [inFile, outFile]: readonly [string, string],
  toolsMtime: number,
  generateFile: typeof generate,
): TE.TaskEither<Error, void> {
  return TE.tryCatch(
    async () => {
      const sourceMtime = fs.statSync(inFile).mtimeMs;
      const outputMtime = fs.existsSync(outFile) ? fs.statSync(outFile).mtimeMs : -1;
      if (needsRender(sourceMtime, outputMtime, toolsMtime)) await generateFile(inFile, outFile);
    },
    cause => {
      const message = cause instanceof Error ? cause.message : String(cause);
      return new Error(`Failed to generate '${inFile}': ${message}`, { cause });
    },
  );
}

function batchArguments(args: string[]): {
  tools: string[];
  pairs: [string, string][];
} {
  const pairsIndex = args.indexOf("--pairs");
  const pairArgs = args.slice(pairsIndex + 1);
  if (
    args[0] !== "--batch" ||
    args[1] !== "--tools" ||
    pairsIndex < 3 ||
    pairArgs.length === 0 ||
    pairArgs.length % 2 !== 0
  ) {
    throw new Error(
      "Usage: sysml-to-svg --batch --tools <tool.ts...> --pairs <input.sysml> <output.svg> [...]",
    );
  }
  const pairs = Array.from({ length: pairArgs.length / 2 }, (_, index) => [
    pairArgs[index * 2] ?? "",
    pairArgs[index * 2 + 1] ?? "",
  ] as [string, string]);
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
