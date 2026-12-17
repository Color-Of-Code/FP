---
name: fp-examples
description: Use when creating or reviewing multilingual FP code examples and expected results.
---

- Follow [language conventions](../../../specs/languages.md). Use the same task, inputs,
  and observable result across languages.
- Prefer idiomatic built-ins. Explain differences in argument order, evaluation, or mutation.
- Label fragments and pseudocode. For runnable examples, include imports, dependencies,
  and required entry points. Keep comments consistent with actual behaviour.
- Show the result. Pick inputs that expose mistakes: `double (add1 3) = 8`, but `add1 (double 3) = 7`.
- When validating, compile or run affected examples where possible. Identify unverified ones.
