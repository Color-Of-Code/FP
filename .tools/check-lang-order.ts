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
import { countBy, identity } from "./sysml/lib/fp.ts";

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

interface LanguageAnalysis {
  found: string[];
  counts: ReturnType<typeof countBy>;
}

function analyzeLanguages(content: string): LanguageAnalysis {
  const lines = maskFencedCodeBlocks(content).split("\n");
  const found = lines.map(matchLang).filter((l): l is string => l !== null);
  return { found, counts: countBy(found, identity) };
}

function checkMissing(languages: LanguageAnalysis): string[] {
  return REQUIRED
    .filter(lang => languages.counts[lang] === undefined)
    .map(lang => `missing "### ${lang}" section`);
}

function checkDuplicates(languages: LanguageAnalysis): string[] {
  return REQUIRED
    .filter(lang => (languages.counts[lang] ?? 0) > 1)
    .map(lang =>
      `"### ${lang}" appears ${languages.counts[lang]} times (expected 1)`,
  );
}

function checkOrder(languages: LanguageAnalysis): string[] {
  const missingOrDuplicate = REQUIRED.some(lang =>
    languages.counts[lang] === undefined || (languages.counts[lang] ?? 0) > 1);
  if (missingOrDuplicate || !isOutOfOrder(languages.found, REQUIRED)) return [];

  return [
    `wrong language order — got [${languages.found.join(", ")}]` +
      `, want [${REQUIRED.join(", ")}]`,
  ];
}

function isOutOfOrder(found: readonly string[], required: readonly string[]): boolean {
  return found.some((language, index) => language !== required[index]);
}

/** Check a single file's content for language section errors. Returns error messages. */
export function checkFile(content: string, relPath: string): string[] {
  const languages = analyzeLanguages(content);
  return [
    ...checkMissing(languages),
    ...checkDuplicates(languages),
    ...checkOrder(languages),
  ].map(error => `${relPath}: ${error}`);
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
