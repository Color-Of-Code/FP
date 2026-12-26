import { expect, it } from "vitest";
import { checkStructure } from "./check-structure.ts";

const row = "| 1 | [First](docs/01-first.md) |";
const pages = new Map([
  ["README.md", `## Learning track\n${row}`],
  ["docs/01-first.md", "# 1. First\n```\n[example](missing.md)\n```\n[web](https://example.org/a.md)"],
  ["ct/README.md", "## Concept catalog\n| [A](./a.md) |"],
  ["ct/a.md", "# A\n[First](../docs/01-first.md#first)"],
]);

it("checks both catalogues without treating code or remote URLs as local links", () => {
  expect(checkStructure(pages)).toEqual([]);
});

it("reports stale links and uncatalogued pages after a rename", () => {
  const renamed = new Map([...pages].filter(([file]) => file !== "ct/a.md").concat([["ct/b.md", "# B"]]));
  expect(checkStructure(renamed)).toEqual([
    "ct/README.md:2: missing ct/a.md",
    "ct/README.md:1: missing Concept catalog entry for ct/b.md",
  ]);
});

it("rejects duplicate numbers, repeated rows and incorrect chapter order", () => {
  const broken = new Map([
    ...pages,
    ["README.md", `## Learning track\n${row.replace("1 |", "2 |")}\n${row}`],
    ["docs/01-other.md", "# 1. Other"],
    ["docs/02-next.md", "# 3. Next"],
  ]);
  expect(checkStructure(broken)).toEqual(expect.arrayContaining([
    "docs/01-other.md:1: duplicate chapter 1",
    "docs/02-next.md:1: chapter number mismatch",
    "README.md:2: expected chapter 1, found docs/01-first.md",
    "README.md:3: duplicate docs/01-first.md",
  ]));
});
