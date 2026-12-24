---
name: fp-precision
description:
  Use when writing or checking FP definitions, signatures, laws, proofs, and complexity claims.
---

- State the domain, assumptions, and guarantee. Ground definitions in a concrete case; vary one
  condition to expose the boundary of a claim (e.g. division is total over rationals only with a
  nonzero divisor).
- Separate independent properties (purity vs. totality; immutable binding vs. immutable data;
  currying changes call shape, partial application fixes arguments). Separate guarantees, language
  defaults, and implementation choices (e.g. copying vs. sharing; account for retained versions and
  shallow updates). Label conceptual models; don't imply they prescribe an implementation.
- Keep names, types, argument order, and results consistent across prose, diagrams, and code.
  Explain notation changes and distinguish call shapes (pair, two parameters, successive calls).
- Check types and constraints at each step. Justify rewrites by observable equivalence; an example
  illustrates a law but does not prove it for every input.
