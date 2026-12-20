---
name: fp-diagrams
description: Use when designing or reviewing what a SysML teaching diagram should teach.
---

- Identify the question each diagram answers. Improve weak diagrams in place; prose overlap alone
  does not make a diagram redundant. For decisions about moving or dropping a lesson objective,
  follow the [FP Editor workflow](../../agents/fp-editor.agent.md).
- Show concrete values **before**, not **instead of**, the abstraction. A call such as
  `double 3 = 6` and a signature such as `double :: Integer ⟶ Integer` answer different questions.
- Match the adjacent example. Place each visual where its idea first matters.
- Show inputs, intermediate values, results, and what stays unchanged. Use learner-facing labels.
- In a call trace, put operations in action boxes and values on data flows. Keep internal work
  inside the action: `3` enters `double`, `3 + 3` happens inside, and `6` leaves. If a later call
  consumes the result, draw that call separately with its own inputs. A returned function or
  computation is a value; returning it is not running it.
- Show sharing with references to the same node. Show equality with `=`, not a flow arrow.
  Distinguish building a function from calling it and captured values from call inputs.
- Compare alternatives with identical starting conditions, consistent branch order, and explicit
  outcomes. Trace every input to its consumer: a sum needs both operands, not just the last result.
- Hide each data-flow label in turn. Can the source output feed the destination input unchanged? If
  the label does work (runs a computation, extracts a field, builds a pair), show where that work
  happens. In a value-to-value mapping, the arrow may name the function being illustrated.
- Follow [diagram conventions](../../../specs/diagrams.md). Cover the title and caption. Can a
  reader explain the relationship and trace each wire to the correct pin without tooltips?

Hand off rendered geometry and endpoint diagnosis to [SysML layout](../fp-layout/SKILL.md).
