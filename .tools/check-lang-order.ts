#!/usr/bin/env node --experimental-strip-types
/**
 * check-lang-order.ts
 *
 * Verifies that every docs/*.md and docs/monads/*.md file (except those in
 * SKIP_FILES) contains exactly one section heading for each of the required
 * languages, in the required order:
 *   C#  →  F#  →  Ruby  →  C++  →  JavaScript  →  Python  →  Haskell  →  Rust  →  Go
 *
 * A heading matches a language when it starts with "### <language>" followed
 * by end-of-line or a space (allowing suffixes like "### C# (async CE)").
 */

import fs from "node:fs";
import path from "node:path";
import { maskFencedCodeBlocks } from "./markdown-fences.ts";

// Languages in required order
export const REQUIRED: readonly string[] = [
  "C#",
  "F#",
  "Ruby",
  "C++",
  "JavaScript",
  "Python",
  "Haskell",
  "Rust",
  "Go",
];

const HEADING_PREFIX = /^###\s/;
const LANGUAGE_MATCHERS = REQUIRED.map(language => {
  const escaped = language.replace(/[+#]/g, "\\$&");
  return {
    language,
    pattern: new RegExp(`^###\\s+${escaped}(\\s|$)`),
  };
});

// Files that deliberately have no language-example sections
// (discussion/comparison chapters rather than 9-language tutorials)
export const SKIP_FILES: ReadonlySet<string> = new Set([
  "22-effects.md",
]);

/** Return the language key if the heading line matches one of REQUIRED, else null. */
export function matchLang(line: string): string | null {
  if (!HEADING_PREFIX.test(line)) return null;
  // Normalise markdown-escaped special chars (e.g. "C\#" → "C#", "C\+\+" → "C++")
  const normalised = line.replace(/\\([#+()\[\]{}*!])/g, "$1");
  return LANGUAGE_MATCHERS.find(({ pattern }) => pattern.test(normalised))?.language ?? null;
}

/** Check a single file's content for language section errors. Returns error messages. */
export function checkFile(content: string, relPath: string): string[] {
  const found = maskFencedCodeBlocks(content).split("\n")
    .map(matchLang)
    .filter((language): language is string => language !== null);
  const counts = Map.groupBy(found, language => language);
  const missing = REQUIRED
    .filter(language => !counts.has(language))
    .map(language => `missing "### ${language}" section`);
  const duplicates = REQUIRED
    .filter(language => (counts.get(language)?.length ?? 0) > 1)
    .map(language =>
      `"### ${language}" appears ${counts.get(language)!.length} times (expected 1)`);
  const hasInvalidCount = missing.length > 0 || duplicates.length > 0;
  const wrongOrder = hasInvalidCount
    ? []
    : found.some((language, index) => language !== REQUIRED[index])
      ? [`wrong language order — got [${found.join(", ")}], want [${REQUIRED.join(", ")}]`]
      : [];
  return [...missing, ...duplicates, ...wrongOrder].map(error => `${relPath}: ${error}`);
}

/** Collect all .md files under the given directories (non-recursive). */
function collectFiles(dirs: readonly string[]): string[] {
  return dirs
    .filter(dir => fs.existsSync(dir))
    .flatMap(dir =>
      fs.readdirSync(dir)
        .filter(entry => entry.endsWith(".md"))
        .map(entry => path.join(dir, entry)),
    )
    .toSorted();
}

// ── CLI entry point (only when run directly) ────────────────────────────────

const isCli = process.argv[1]?.endsWith("check-lang-order.ts") ?? false;

if (isCli) {
  const repoRoot: string = path.resolve(import.meta.dirname, "..");
  const docDirs: string[] = [
    path.join(repoRoot, "docs"),
    path.join(repoRoot, "docs", "monads"),
    path.join(repoRoot, "docs", "optics"),
  ];

  const allErrors = collectFiles(docDirs)
    .filter(file => !SKIP_FILES.has(path.basename(file)))
    .flatMap(file => {
      const content = fs.readFileSync(file, "utf8");
      const rel = path.relative(repoRoot, file);
      return checkFile(content, rel);
    });

  allErrors.forEach(err => {
    console.error(err);
  });

  if (allErrors.length === 0) {
    console.log(
      "check-lang-order: all files OK (languages complete and in order)",
    );
    process.exit(0);
  } else {
    console.error(`check-lang-order: ${allErrors.length} error(s) found`);
    process.exit(1);
  }
}
