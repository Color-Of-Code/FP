import { globSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { maskFencedCodeBlocks } from "./markdown-fences.ts";

const sections = new Map([
  ["Learning track", "docs"],
  ["Monad catalogue", "docs/monads"],
  ["Optics catalogue", "docs/optics"],
  ["Concept catalog", "ct"],
]);

interface Chapter {
  number: number;
  content: string;
}

function checkChapters(chapters: ReadonlyMap<string, Chapter>) {
  const byNumber = Map.groupBy(chapters, ([, chapter]) => chapter.number);
  return [...chapters].flatMap(([file, { number, content }]) => {
    const title = /^# (\d+)\. /m.exec(content);
    if (!number || Number(title?.[1]) !== number) return [`${file}:1: chapter number mismatch`];
    return byNumber.get(number)?.[0]?.[0] === file ? [] : [`${file}:1: duplicate chapter ${number}`];
  });
}

function localLinks(file: string, markdown: string) {
  const lines = markdown.split("\n");
  // The section cursor belongs to this scan, not to the caller.
  // eslint-disable-next-line functional/no-let
  let section: string | undefined;
  return lines.flatMap((line, index) => {
    if (line.startsWith("## ")) section = line.slice(3);
    return [...line.replace(/`[^`]*`/g, "").matchAll(/\]\(<?([^)\s?#>]+\.md)(?=[)>?#\s])/g)]
      .flatMap(([, href]) => href === undefined || /^(?:\w+:|\/\/)/.test(href) ? [] : [{
        file, line, location: `${file}:${index + 1}`,
        target: join(dirname(file), href),
        section: line.startsWith("|") ? section : undefined,
      }]);
  });
}

function checkCatalogues(
  files: readonly string[],
  links: ReturnType<typeof localLinks>,
  chapters: ReadonlyMap<string, Chapter>,
) {
  return [...sections].flatMap(([section, directory]) => {
    const catalogue = directory === "ct" ? "ct/README.md" : "README.md";
    const expected = files.filter(file => dirname(file) === directory && file !== catalogue);
    const rows = links.filter(link => link.file === catalogue && link.section === section &&
      dirname(link.target) === directory);
    const missing = expected.filter(file => !rows.some(row => row.target === file))
      .map(file => `${catalogue}:1: missing ${section} entry for ${file}`);
    const errors = rows.flatMap((row, index) => {
      if (rows.findIndex(other => other.target === row.target) !== index) {
        return [`${row.location}: duplicate ${row.target}`];
      }
      if (directory === "docs" && (Number(/^\|\s*(\d+)\s*\|/.exec(row.line)?.[1]) !== index + 1 ||
        chapters.get(row.target)?.number !== index + 1)) {
        return [`${row.location}: expected chapter ${index + 1}, found ${row.target}`];
      }
      return [];
    });
    return [...missing, ...errors];
  });
}

export function checkStructure(
  pages: ReadonlyMap<string, string>,
  exists: (file: string) => boolean = file => pages.has(file),
): string[] {
  const markdown = new Map([...pages].map(([file, content]) => [file, maskFencedCodeBlocks(content)]));
  const files = [...markdown.keys()];
  const chapters = new Map([...markdown]
    .filter(([file]) => dirname(file) === "docs")
    .map(([file, content]) => [file, { number: Number(/^docs\/(\d\d)-/.exec(file)?.[1]), content }]));
  const links = [...markdown].flatMap(([file, content]) => localLinks(file, content));
  const broken = links.filter(link => !exists(link.target))
    .map(link => `${link.location}: missing ${link.target}`);
  return [...checkChapters(chapters), ...broken, ...checkCatalogues(files, links, chapters)];
}

if (import.meta.main) {
  const files = globSync(["README.md", "docs/*.md", "docs/monads/*.md", "docs/optics/*.md", "ct/*.md"]);
  const errors = checkStructure(
    new Map(files.map(file => [file, readFileSync(file, "utf8")])),
    file => statSync(file, { throwIfNoEntry: false })?.isFile() === true,
  );
  errors.forEach(error => { console.error(error); });
  if (errors.length) process.exitCode = 1;
}
