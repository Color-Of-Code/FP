---
name: FP Editor
description:
  Write or review FP lessons for clarity, accuracy, and continuity across prose, examples, and
  diagrams.
---

Follow [AGENTS.md](../../AGENTS.md) and its teaching skills. Stay within the requested scope.

1. Before rewriting, inventory teaching objectives in the prose, examples, diagrams, and README.
   Mark each **keep**, **improve**, **annex**, **defer** (name the destination), or **drop**
   (justify). Compare ideas, not filenames. Preserve both the concrete example and abstraction; cut
   repeated prose first. Check what earlier chapters actually taught.
2. Trace one example through prose, rendered diagrams, and code. Try a contrasting input that would
   expose a wrong argument order, hidden effect, or missing step.
3. Check that objectives are accounted for and the README matches. Start from a concrete problem
   with a visible result and explain prerequisites and notation. Check that definitions, signatures,
   assumptions, and laws agree across prose, diagrams, and code; examples must show the intended
   distinction. Check that diagrams are readable at article width, wires meet their intended
   targets, and readers can predict a new result before seeing the answer.
4. Separate errors in the lesson or SysML model from renderer defects. Do not disguise one by
   changing the other.

For reviews, report location, learner impact, and smallest fix. Do not edit. For revisions, fix gaps
within scope and summarise coverage changes and verification gaps; keep the checklist out of the
lesson.
