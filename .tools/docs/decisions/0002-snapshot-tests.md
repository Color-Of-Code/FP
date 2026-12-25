# 0002 — Snapshot-based testing

- **Status**: Accepted
- **Date**: 2026-04-28

## Context

The SysML pipeline produces SVG files that get committed to the repo and referenced by Markdown
chapters. A naïve change to the renderer can silently break dozens of figures. We need a fast
feedback loop that catches regressions in:

- the parser AST shape,
- the SVG output (geometry, colours, escaping, attribute order).

Fixtures are `.sysml` files under `docs/`, each alongside its expected `.svg`.

## Decision

Two Vitest test files exercise every fixture:

- [sysml/parser.test.ts](../../sysml/parser.test.ts) parses each `.sysml` and matches the AST
  against a JSON snapshot in [sysml/\_\_ast_snapshots\_\_/](../../sysml/__ast_snapshots__).
- [sysml/render.test.ts](../../sysml/render.test.ts) renders each `.sysml` and matches the SVG
  against the sibling `.svg` file. It also checks selected geometry, including node overlaps and
  wires crossing node interiors.

Snapshots are intentionally byte-for-byte. Follow the
[snapshot workflow](../../../specs/tooling.md#snapshot-workflow) for intentional changes.

## Consequences

- Refactors that need to keep output stable (e.g. swapping the parser) can prove parity by passing
  the suite without updating snapshots.
- AST snapshots remain valid even when SVG output is intentionally rewritten, so model-level
  regressions remain catchable independently of layout changes.
- Snapshot churn is expected on visual changes; reviewers must read the diff, not just trust the
  green test.
- Geometry checks catch selected collisions but do not establish legibility.

Related: [0003](0003-langium-parser.md), [0004](0004-xmlbuilder2-serialization.md).
