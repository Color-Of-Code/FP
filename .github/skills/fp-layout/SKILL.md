---
name: fp-layout
description:
  Use when checking rendered SysML geometry or changing node sizing, alignment, routing, label
  placement, or visual regression tests.
---

Geometry-only work does not require a teaching review. Keep the model's meaning fixed and compare
the named SysML connections with the rendered arrow tips before diagnosing a defect. If the model
names the wrong endpoint, fix the model; if the model is right but the SVG misses that endpoint, fix
the renderer. Never add fake nodes, change semantics, or hand-edit generated SVGs to improve
spacing. If the intended connection is unclear, consult
[Teaching diagrams](../fp-diagrams/SKILL.md).

## Visual acceptance

- Inspect the final SVG in light and dark at intrinsic size and in a 760 px column without zoom.
  Report any view or theme not inspected. Diagram lint does not verify geometry.
- SVG colours are CSS variables (`var(--fp-*)`), and a `prefers-color-scheme` block switches them.
  `rsvg-convert` and similar rasterisers ignore them and paint fills black. Treat a black render as
  a tooling artefact, not a defect. Before converting, substitute the `:root` values (light) or the
  media-block values (dark) and remove `<style>`. Alternatively, render in a browser with the colour
  scheme emulated.
- Follow each arrow **tip** to the intended pin boundary. Check approach direction, crossings,
  shared segments, and bends. Reject ambiguous junctions, clipping, and wires through text. At a
  marked crossing, a small line jump shows that the wires do not join. The dashed wire jumps over
  the solid one in mixed crossings. Prefer removing an avoidable crossing over marking it.
- Prefer straight wires over fixed block sizes or pin positions. Align equivalent steps on common
  baselines and blocks in one column on common edges, and use symmetry where it improves routing or
  makes parallel paths easier to compare. Prefer a semantic lane over ad hoc placement when several
  captured inputs feed one row of steps. Keep the space below lane headers to the minimum needed for
  labels, pins, and routes.
- At reading size, flag essential text below 10 px or less than 4 px clearance between unrelated
  labels for review. These are review targets, not existing lint thresholds.

## Renderer work

- Use [shared theme dimensions](../../../.tools/sysml/theme/theme.ts). Budget centre text, side
  captions, pins, and padding separately. Grow multi-pin or multiline nodes selectively. Reserve
  external channels above and below for labels and bypasses; taller boxes alone consume space.
- Use the same final port coordinates for drawing and routing. Leave a straight final segment long
  enough for the arrowhead and bend. Reorder physical pins before adding detours; preserve named
  endpoints. Widen or resize blocks and add local spacing only when that improves alignment, reduces
  bends or crossings, or provides necessary clearance. Follow the
  [routing priorities](../../../specs/diagrams.md#visual-notation-fp-notation).
- Add a focused geometry regression for the defect, not just a snapshot. Compare affected views with
  a compact control such as `map-example`. Check `higher-order-functions` for pin contact, `map-ibd`
  for bypasses, `composition-motivation` for symmetry, and `currying-partial-map` for scale.
- Follow the [snapshot workflow](../../../specs/tooling.md#snapshot-workflow) before regenerating
  SVGs. Do not accept a snapshot update as proof of visual correctness.
