---
name: fp-diagrams
description: Use when designing or reviewing SysML teaching diagrams and their rendered SVGs.
---

- Give each diagram one question to answer. Remove diagrams that merely repeat prose.
- Start with values, then types, then abstractions. Match the adjacent example exactly.
- Show inputs, intermediate values, results, and what stays unchanged. Use learner-facing labels.
- Show sharing with references to the same node. Show equality with `=`, not a flow arrow.
  Distinguish building a function from calling it and captured values from call inputs.
- Compare alternatives with identical starting conditions and explicit outcomes.
- Follow [diagram conventions](../../../specs/diagrams.md). Inspect the rendered SVG at reading
  width: essential information must be visible without tooltips or source access.
