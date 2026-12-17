---
name: fp-diagrams
description: Use when designing or reviewing SysML teaching diagrams and their rendered SVGs.
---

- Identify the question each existing diagram answers. Improve weak diagrams in place. Merge or
  remove only when no distinct teaching point is lost; prose overlap alone is not enough.
- Show concrete values **before**, not **instead of**, the abstraction. A call such as
  `double 3 = 6` and a signature such as `double :: Integer ⟶ Integer` answer different questions.
- Match the adjacent example. Place each visual where its idea first matters.
- Show inputs, intermediate values, results, and what stays unchanged. Use learner-facing labels.
- Show sharing with references to the same node. Show equality with `=`, not a flow arrow.
  Distinguish building a function from calling it and captured values from call inputs.
- Compare alternatives with identical starting conditions and explicit outcomes.
- Follow [diagram conventions](../../../specs/diagrams.md). Inspect the rendered SVG at reading
  width. Check for clipped or overlapping labels, missing results, and ambiguous arrows. Essential
  information must be visible without tooltips or source access.
