---
name: fp-lesson
description:
  Use for FP lessons, definitions, signatures, laws, proofs, complexity claims and multilingual code
  examples.
---

## Lesson flow

- Use [Chapter 1](../../../docs/01-function.md) as a benchmark, not a template or diagram quota.
  Before rewriting, inventory objectives across prose, diagrams, examples and the README. Keep,
  improve, move to an annex, defer to a named destination or justify dropping each. Cut repetition
  before concrete examples or abstractions. Recheck coverage and the README afterwards.
- Open with one plain-language idea; link only prerequisites already taught.
- Start with a concrete problem and trace familiar values before generalising (e.g.
  `double ∘ add1`). Hold inputs and goals fixed in comparisons; keep the technique out of the
  baseline. Proofs need not follow this format.
- Explain notation at first use. Keep paragraphs short; pose the question a diagram answers instead
  of narrating or tabulating it.
- Ask readers to predict the effect of one change without revealing the answer. Use an open problem
  to lead into the next lesson.
- Keep essential reasoning in the lesson. Put optional answers or distinct advanced examples in
  “Going further” after the exercise, or link ahead. Do not duplicate language sections or add a
  stock annex.

## Precision

- State domain, assumptions and guarantee. Vary one condition to expose a boundary. Distinguish
  purity from totality, immutable bindings from immutable data, currying from partial application.
- Separate guarantees, defaults and implementation choices. Label conceptual models; account for
  copying, sharing, shallow updates and retained versions in cost claims.
- Trace types, constraints and argument order across prose, diagrams and code. Explain notation
  changes. Justify rewrites by observable equivalence; examples alone do not prove laws.

## Examples

- Follow the [language conventions](../../../specs/languages.md). Trace one case across prose,
  diagrams and code. Hold inputs and observable results fixed; choose a case exposing mistakes (e.g.
  subtraction for argument order). Check the intended technique and explain differences in
  evaluation, mutation or call shape.
- Label fragments and pseudocode. Include imports, dependencies, entry points and expected results
  for runnable blocks. Run each where possible, compare outputs and comments, and report unverified
  languages. Heading lint cannot verify behavior.
