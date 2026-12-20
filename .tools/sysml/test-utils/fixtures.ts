/** Shared recursive fixture discovery for Make, diagram lint, and tests. */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "..", "..", "..");
const docsRoot = path.join(repoRoot, "docs");

export { repoRoot, docsRoot };

export function findFiles(directory: string, extensions: readonly string[]): string[] {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    if (entry.isDirectory() && ["node_modules", ".next"].includes(entry.name)) return [];
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) return findFiles(fullPath, extensions);
    return entry.isFile() && extensions.some(extension => entry.name.endsWith(extension))
      ? [fullPath]
      : [];
  });
}

/** Enumerate the sorted SysML fixture list shared by generation and tests. */
export const findSysmlFiles = (directory = docsRoot): string[] =>
  [...findFiles(directory, [".sysml"])].sort();

if (process.argv[1]?.endsWith("fixtures.ts")) {
  const directory = process.argv[2] ? path.resolve(process.argv[2]) : docsRoot;
  console.log(findSysmlFiles(directory).join("\n"));
}
