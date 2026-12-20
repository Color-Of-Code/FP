---
name: fp-layout
description:
  Use when inspecting rendered SysML SVGs or changing node sizing, alignment, routing, labels, or
  visual regression tests.
---

Keep [teaching semantics](../fp-diagrams/SKILL.md) fixed. Compare the named SysML connections with
the rendered endpoints before diagnosing a layout defect.

## Visual acceptance

- Inspect the final SVG in light and dark at intrinsic size and in a 760 px column without zoom.
  Report any view or theme not inspected. Diagram lint does not verify geometry.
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
  [routing priorities](../../../specs/diagrams.md#visual-notation-sysml-v2-compliant).
- Add a focused geometry regression for the defect, not just a snapshot. Compare affected views with
  a compact control such as `map-example`. Check `higher-order-functions` for pin contact, `map-ibd`
  for bypasses, `composition-motivation` for symmetry, and `currying-partial-map` for scale.
- Regenerate SVGs, inspect changed snapshots, and run the
  [required checks](../../../specs/tooling.md#verification-workflow). Do not accept a snapshot
  update as proof of visual correctness.
