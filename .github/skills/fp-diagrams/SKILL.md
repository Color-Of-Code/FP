---
name: fp-diagrams
description: Use when designing or reviewing what a SysML teaching diagram should teach.
---

- Give each diagram a distinct question; match the adjacent example where that question first
  matters. Show concrete values before, not instead of, abstraction (call vs. signature). Improve
  weak diagrams in place; prose overlap alone is not grounds for removal. Use the
  [editor workflow](../../agents/fp-editor.agent.md) to move or drop objectives.
- Trace inputs to their consumers, intermediate values, results, and invariants. Compare
  alternatives with identical starting conditions, consistent branch order, and explicit outcomes.
- In call traces, put work inside action boxes and pass values unchanged on flows. Draw each call
  separately with all its inputs; distinguish building or returning a callable from running it, and
  captured values from call inputs. Only in value-to-value mappings may arrows name operations.
- Show sharing through the same node and equality with `=`, not a flow.
- Follow [diagram conventions](../../../specs/diagrams.md). Use learner-facing labels; check that
  the relationship and pin-to-pin trace make sense without the title, caption, or tooltips. Use
  [SysML layout](../fp-layout/SKILL.md) for geometry and endpoint diagnosis.
