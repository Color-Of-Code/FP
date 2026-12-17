---
name: fp-precision
description: Use when writing or checking FP definitions, signatures, laws, proofs, and complexity claims.
---

- State the domain, assumptions, and guarantee. Challenge “always”, “never”, and “free”
  with a counterexample.
- Distinguish purity from totality, immutable bindings from immutable data, and copying
  from structural sharing. Account for retained versions and shallow updates.
- Separate mathematical properties from language defaults and implementation choices.
  Currying changes call shape; partial application fixes arguments. Neither requires the other.
- Check types and constraints at every step. Distinguish evaluating one input from proving
  a law for all inputs. Justify each rewrite and preserve observable behaviour.
