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
  shared segments, and bends. Reject ambiguous junctions, clipping, and wires through text.
- Align equivalent steps on common baselines. Match sibling heights and branch spacing. Keep
  parallel paths in the same order; centre shared inputs and equality markers.
- At reading size, flag essential text below 10 px or less than 4 px clearance between unrelated
  labels for review. These are review targets, not existing lint thresholds.

## Renderer work

- Use [shared theme dimensions](../../../.tools/sysml/types/theme.ts). Budget centre text, side
  captions, pins, and padding separately. Grow multi-pin or multiline nodes selectively. Reserve
  external channels above and below for labels and bypasses; taller boxes alone consume space.
- Use the same final port coordinates for drawing and routing. Leave a straight final segment long
  enough for the arrowhead and bend. Prefer port ordering over detours; preserve connections.
- Add a focused geometry regression for the defect, not just a snapshot. Compare affected views with
  a compact control such as `map-example`. Check `higher-order-functions` for pin contact, `map-ibd`
  for bypasses, `composition-motivation` for symmetry, and `currying-partial-map` for scale.
- Regenerate SVGs, inspect changed snapshots, and run the
  [required checks](../../../AGENTS.md#build-system). Do not accept a snapshot update as proof of
  visual correctness.
