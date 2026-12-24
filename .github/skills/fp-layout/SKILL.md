---
name: fp-layout
description:
  Use when checking rendered SysML geometry or changing node sizing, alignment, routing, label
  placement, or visual regression tests.
---

For geometry-only work, preserve semantics: no fake nodes or manual SVG edits. Compare named SysML
endpoints with rendered arrow tips; fix incorrect connections in the model and misplaced tips in the
renderer. Consult [teaching diagrams](../fp-diagrams/SKILL.md) only if the intent is unclear.

## Visual acceptance

- Inspect light and dark at intrinsic size and in a 760 px column without zoom; report gaps. Emulate
  the colour scheme in a browser. If the rasteriser ignores CSS variables (black fills in
  `rsvg-convert`), substitute light `:root` or dark media-block values, then strip `<style>`.
- Trace each tip to its pin boundary. Check approach, bends, crossings and shared runs; reject
  ambiguous junctions, clipping or wires through text. Remove avoidable crossings; mark the rest
  with a line jump (dashed over solid).
- Prioritise straight routes over fixed sizes or pin positions. Align peer baselines and column
  edges; use symmetry to clarify parallel paths. Group captured inputs in semantic lanes; reserve
  only the space needed below headers.
- Flag essential text below 10 px and unrelated labels less than 4 px apart at reading size (review
  targets, not lint rules).

## Renderer work

- Use [theme dimensions](../../../.tools/sysml/theme/theme.ts). Budget text, side captions, pins,
  and padding separately; resize locally for alignment or clearance. Reserve external channels above
  and below for labels and bypasses.
- Share final port coordinates between drawing and routing. Leave a straight approach for arrowheads
  and bends; reorder physical pins before adding detours without changing named endpoints. Follow
  the [routing priorities](../../../specs/diagrams.md#visual-notation-fp-notation).
- Add a focused geometry regression. Compare affected views with a compact control (`map-example`)
  and representative stress cases (pin contact: `higher-order-functions`; bypasses: `map-ibd`;
  symmetry: `composition-motivation`; scale: `currying-partial-map`).
- Follow the [snapshot workflow](../../../specs/tooling.md#snapshot-workflow) before regenerating;
  visual inspection is still required.
