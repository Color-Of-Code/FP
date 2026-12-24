---
name: fp-examples
description: Use when creating or reviewing multilingual FP code examples and expected results.
---

- Follow the [language conventions](../../../specs/languages.md). Keep task, inputs, and observable
  result fixed across languages; prefer idiomatic built-ins and explain semantic differences
  (argument order, evaluation, mutation).
- Label fragments and pseudocode; supply imports, dependencies, and entry points for runnable code.
- Show expected results and check that each implementation uses the intended technique (e.g. fixing
  an argument without currying). Choose inputs that expose mistakes (e.g. subtraction to distinguish
  which argument was fixed).
- Run each published runnable block where possible; compare output with the stated result and
  comments with actual behaviour. Report unverified languages; heading lint does not check code.
