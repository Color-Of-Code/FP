import { globSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { maskFencedCodeBlocks } from "./markdown-fences.ts";

const sections = new Map([
  ["Learning track", "docs"],
  ["Monad catalogue", "docs/monads"],
  ["Optics catalogue", "docs/optics"],
  ["Concept catalog", "ct"],
]);

export function checkStructure(
  pages: ReadonlyMap<string, string>,
  exists: (file: string) => boolean = file => pages.has(file),
): string[] {
  const files = [...pages.keys()];
  const chapters = files.filter(file => dirname(file) === "docs");
  const numbers = chapters.map(file => Number(/^docs\/(\d\d)-/.exec(file)?.[1]));
  const headings = chapters.flatMap((file, index) => {
    const number = numbers[index];
    const title = /^# (\d+)\. /m.exec(maskFencedCodeBlocks(pages.get(file)!));
    if (!number || Number(title?.[1]) !== number) return [`${file}:1: chapter number mismatch`];
    return numbers.indexOf(number) === index ? [] : [`${file}:1: duplicate chapter ${number}`];
  });

  const links = [...pages].flatMap(([file, content]) => {
    const lines = maskFencedCodeBlocks(content).split("\n");
    return lines.flatMap((line, index) =>
      [...line.replace(/`[^`]*`/g, "").matchAll(/\]\(<?([^)\s?#>]+\.md)(?=[)>?#\s])/g)]
        .filter(match => !/^(?:\w+:|\/\/)/.test(match[1]!))
        .map(match => ({
          file, line, location: `${file}:${index + 1}`,
          target: join(dirname(file), match[1]!),
          section: line.startsWith("|")
            ? lines.slice(0, index).findLast(text => text.startsWith("## "))?.slice(3)
            : undefined,
        })),
    );
  });
  const broken = links.filter(link => !exists(link.target))
    .map(link => `${link.location}: missing ${link.target}`);
  const catalogues = [...sections].flatMap(([section, directory]) => {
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
        numbers[chapters.indexOf(row.target)] !== index + 1)) {
        return [`${row.location}: expected chapter ${index + 1}, found ${row.target}`];
      }
      return [];
    });
    return [...missing, ...errors];
  });
  return [...headings, ...broken, ...catalogues];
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
