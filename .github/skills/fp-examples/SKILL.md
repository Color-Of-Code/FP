---
name: fp-examples
description: Use when creating or reviewing multilingual FP code examples and expected results.
---

- Follow [language conventions](../../../specs/languages.md). Use the same task, inputs, and
  observable result across languages.
- Prefer idiomatic built-ins. Explain differences in argument order, evaluation, or mutation.
- Label fragments and pseudocode. For runnable examples, include imports, dependencies, and required
  entry points. Keep comments consistent with actual behaviour.
- Show the result. Pick inputs that expose mistakes: `double (add1 3) = 8`, but
  `add1 (double 3) = 7`.
- Check the technique in each implementation. If two routes both print `8`, verify that one actually
  fixes an argument without currying when that is the contrast. Use subtraction to distinguish
  fixing the first argument from fixing the second.
- For each runnable example, run the published block where possible and compare its output with the
  stated result. Report unverified languages. Language-order lint checks headings, not code.
