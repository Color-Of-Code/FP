# Agent Guidelines — FP Learning Track

This repository teaches functional programming across nine languages. The learning track is in
[`docs/`](docs/), with a separate maths-first [category theory track](ct/README.md). Use
[Chapter 1](docs/01-function.md) as the lesson benchmark, not a fixed template or diagram count.

## Choose the relevant skills

For chapter work, use the [FP Editor workflow](.github/agents/fp-editor.agent.md) and combine the
skills that match the task:

| Task                                           | Skill                                                    |
| ---------------------------------------------- | -------------------------------------------------------- |
| Draft, restructure, or review a lesson         | [Lesson flow](.github/skills/fp-lesson/SKILL.md)         |
| Check definitions, signatures, laws, or proofs | [Concept accuracy](.github/skills/fp-precision/SKILL.md) |
| Write or verify multilingual examples          | [Code examples](.github/skills/fp-examples/SKILL.md)     |
| Design or review what a diagram teaches        | [Teaching diagrams](.github/skills/fp-diagrams/SKILL.md) |
| Change or inspect rendered geometry            | [SysML layout](.github/skills/fp-layout/SKILL.md)        |

For geometry-only work, use SysML layout without a chapter or teaching review.

## Repository contracts

- FP lessons use [nine languages in a fixed order](specs/languages.md). Fix missing or misplaced
  examples rather than exempting a tutorial from the check.
- Keep chapter numbers, cross-links, and [README](README.md) catalogues in sync with the files. See
  the [document structure spec](specs/doc-structure.md).
- Category theory pages follow their
  [own structure and cross-linking rules](specs/ct-doc-structure.md) and do not require language
  examples.
- Author diagrams in SysML, not by editing generated SVGs. Commit each sibling SVG and embed it with
  alt text matching the view title. See the [diagram spec](specs/diagrams.md).

## Verification

Follow the [verification workflow](specs/tooling.md#verification-workflow) for each change. Run its
minimum checks and any generation, snapshot, or visual checks that apply. The
[tooling docs](.tools/docs/README.md) explain implementation, authoring, and design decisions.

In reviews, flag gaps with their location and impact. For chapter changes, account for moved or
dropped teaching objectives. Report what you checked and what remains unverified; passing lint alone
does not establish correctness or legibility.
