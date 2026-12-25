# Agent Guidelines — FP Learning Track

## Commit messages

Do not add any commit trailers, unless the user explicitly requests one. Commit titles must contain
only the Conventional Commit title.

Use [Chapter 1](docs/01-function.md) as the FP lesson benchmark, not a template or diagram quota.

## Choose the relevant skills

For chapter work, follow the [FP Editor workflow](.github/agents/fp-editor.agent.md) and combine
relevant skills:

| Task                                           | Skill                                                    |
| ---------------------------------------------- | -------------------------------------------------------- |
| Draft, restructure, or review a lesson         | [Lesson flow](.github/skills/fp-lesson/SKILL.md)         |
| Check definitions, signatures, laws, or proofs | [Concept accuracy](.github/skills/fp-precision/SKILL.md) |
| Write or verify multilingual examples          | [Code examples](.github/skills/fp-examples/SKILL.md)     |
| Design or review what a diagram teaches        | [Teaching diagrams](.github/skills/fp-diagrams/SKILL.md) |
| Change or inspect rendered geometry            | [SysML layout](.github/skills/fp-layout/SKILL.md)        |

For geometry-only work, start with SysML layout; no chapter review is needed.

## Repository contracts

- FP lessons use [nine languages in a fixed order](specs/languages.md). Fix missing or misplaced
  examples rather than exempting a tutorial from the check.
- Follow the [FP structure spec](specs/doc-structure.md); keep numbers, links, and
  [README](README.md) catalogues in sync. Use the [category theory spec](specs/ct-doc-structure.md)
  for the separate [maths-first track](ct/README.md), which has no language-example requirement.
- Author diagrams in SysML, not by editing generated SVGs. Commit each sibling SVG and embed it with
  alt text matching the view title. See the [diagram spec](specs/diagrams.md).

## Verification

Before committing, run `make -C .tools lint` and `make -C .tools test`. Check their output and exit
status, and report any warnings or failures.

Run the minimum and change-specific checks in the
[verification workflow](specs/tooling.md#verification-workflow). Visually inspect rendered output
only when explicitly requested. Report checks and gaps; lint alone does not establish correctness or
legibility. See the [tooling docs](.tools/docs/README.md) for authoring and implementation details.
