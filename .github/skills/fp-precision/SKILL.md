---
name: fp-precision
description:
  Use when writing or checking FP definitions, signatures, laws, proofs, and complexity claims.
---

- State the domain, assumptions, and guarantee. Challenge “always”, “never”, and “free” with a
  counterexample.
- Pair a definition with a concrete case. For easily confused concepts, change one condition and
  show which conclusion changes (e.g. exclude zero to make division total).
- Distinguish purity from totality, immutable bindings from immutable data, and copying from
  structural sharing. Account for retained versions and shallow updates.
- Separate mathematical properties from language defaults and implementation choices. Currying
  changes call shape; partial application fixes arguments. Neither requires the other.
- Trace the same names, types, argument order, and results through captions, ports, prose, and code.
  Distinguish a pair, two parameters, and successive calls. Explain changes in notation.
- Label conceptual models as such. Preserving list shape does not require a `map` implementation to
  extract and store that shape separately.
- Check types and constraints at every step. Distinguish evaluating one input from proving a law for
  all inputs. Justify each rewrite and preserve observable behaviour.
