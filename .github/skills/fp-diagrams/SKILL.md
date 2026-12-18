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
- Compare alternatives with identical starting conditions, consistent branch order, and explicit
  outcomes. Trace every input to its consumer: a sum needs both operands, not just the last result.
- Follow [diagram conventions](../../../specs/diagrams.md). Cover the title and caption. Can a
  reader explain the relationship and trace each wire to the correct pin without tooltips?
- Inspect the rendered SVG using the [layout checks](../fp-layout/SKILL.md). Wrong connections
  belong in the model; detached arrows belong in the renderer. Never add fake nodes, change
  semantics, or hand-edit generated SVGs to improve spacing.
