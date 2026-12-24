# Tooling design principles

**Make each decision easy to check in isolation. Make the whole operation easy to read as a
composition of those decisions.** A reader should be able to explain what a function does without
opening every function it calls.

These principles guide changes and reviews. The [architecture](architecture.md) describes the
current implementation; [decision records](decisions/README.md) explain specific trade-offs.

## 1. Express intent at one level of abstraction

Let the top-level function tell the story. In [layoutGraph](../sysml/layout/index.ts), the reader
can follow preparation, placement, routing and finalization without learning how ELK assigns ports.
Keep the geometry inside the step that owns it.

- Name functions after domain decisions. `checkOrder` says which rule is being applied; `countBy`
  says what an accumulation computes.
- Separate **policy** from **mechanism**. A pure predicate decides whether a placement improves the
  baseline. Running the layout engine to obtain a candidate is a separate operation.
- Extract a helper when its name lets the reader skip a detail. Keep a direct expression when a
  wrapper would only rename an operator or force another file lookup.

## 2. Choose data that makes the algorithm obvious

- **Keep related values together.** A [routed edge](../sysml/layout/types.ts) pairs an edge with its
  path. Sorting or filtering cannot silently break a relationship held only by array indexes.
  Likewise, select a placement together with the nodes and width overrides that produced it.
- **Make invalid combinations unrepresentable.** Use a discriminated union when a field belongs to
  only one variant. The [graph model](../sysml/model/graph.ts) gives object flows pin metadata
  without requiring every consumer to decide whether it applies to a note attachment.
- **Give each stage the facts it needs.** Pass a small, meaningful result to the next stage, not a
  growing argument list or a universal context. Rebuild position-dependent indexes after moving
  nodes. Share topology only while it remains valid.

## 3. Compose by what can happen

Start with an ordinary function. Add a type such as `Option` or `Either` when it explains a decision
the caller would otherwise have to remember. Prefer the existing
[functional toolbox](../sysml/lib/fp.ts) over a second abstraction layer.

| Question                                             | Contract                                      | Composition                                           |
| ---------------------------------------------------- | --------------------------------------------- | ----------------------------------------------------- |
| Does every input produce a value?                    | `A → B`                                       | Function calls, `flow` or `pipe`                      |
| Is absence an expected outcome?                      | `Option<A>`                                   | `map` a value; `flatMap` another optional step        |
| Does failure need an explanation?                    | `Either<Problem, A>`                          | `flatMap` dependent steps; preserve the first failure |
| Can independent checks all report issues?            | `A → readonly Problem[]`                      | Concatenate diagnostics in rule order                 |
| Must every element qualify?                          | `readonly Option<A>[] → Option<readonly A[]>` | `sequence`, or `traverse` while computing each result |
| Should only eligible elements contribute?            | `A → Option<B>`                               | `filterMap` over the collection                       |
| Must fallible asynchronous work run lazily in order? | `TaskEither<Problem, A>`                      | Sequential traversal; stop at the first failure       |

The distinction between `traverse` and `filterMap` is a domain decision. In
[pin ordering](../sysml/layout/placement.ts), one unknown position invalidates the whole reorder. In
[lane alignment](../sysml/layout/lanes.ts), an ineligible edge should not prevent other edges from
contributing.

**Compose intermediate results freely; interpret them once at the appropriate boundary.** The
[diagram checker](../check-diagrams.ts) illustrates two different ways of combining work:

```ts
pipe(
  readSource(source),
  E.flatMap(parseModel(parseSource)),
  E.match(reportLoadFailure, analyzeModel),
);
```

Reading must succeed before parsing can start. Once a model is available, a missing title need not
hide a broken edge. Collect independent diagnostics; gate only the rules that require a resolved
definition. If several outputs depend on the same success or failure, return them together from one
match rather than reopening the result for each field.

## 4. Keep effects and translations at the boundaries

- Read files and invoke external services at the edges. Keep transformations, validation rules and
  selection criteria pure. Run expensive work only after deciding it is needed.
- Translate external representations in adapters. Downstream code should work with domain nodes and
  routes, not Langium internals or ELK identifiers.
- Catch errors around the operation that can fail. Preserve the cause, stage and source location. A
  rule defect is not a parse error. An invalid supplied value is not an omitted value.
- Separate diagram meaning, geometry and SVG presentation. Fix a wrong connection in the model and a
  detached arrow in the renderer. Never change semantics to compensate for spacing.

## 5. Share rules, not just similar-looking code

Start local. Extract a reusable function when callers agree on the meaning of success, absence,
failure and ordering. If only part of the decision is common, share that part and leave the
differences visible. For example, lint and rendering can agree on what makes an action type
ambiguous while lint reports every ambiguity and rendering stops at the first.

Prefer immutable inputs and explicit outputs. A private accumulator can be clearer than copying a
map on every iteration. Do not expose mutable state to callers. Measure repeated work before adding
caches or indexes, and test both full builds and the no-change path.

## 6. Give each instruction one authoritative owner

Apply the same single-responsibility principle to documentation. Link to a rule rather than copying
it into every workflow.

| Owner                                                | Responsibility                                                                |
| ---------------------------------------------------- | ----------------------------------------------------------------------------- |
| [Repository instructions](../../AGENTS.md)           | Route tasks to the relevant guidance                                          |
| [FP Editor](../../.github/agents/fp-editor.agent.md) | Coordinate review across lesson artifacts                                     |
| [Skills](../../.github/skills/)                      | Provide task-specific judgment and acceptance criteria                        |
| [Specifications](../../specs/)                       | State contracts, invariants and verification requirements                     |
| [Tooling documentation](README.md)                   | Explain implementation, worked examples and rationale                         |
| Tests and linters                                    | Enforce observable invariants and preserve regressions as executable examples |

Keep volatile facts in manifests or derive them from the repository. Keep
[current limitations](state.md) separate from historical decisions and from the design principles
here.

## 7. Verify the decision, then the composition

Choose a case that distinguishes correct behavior from a plausible mistake: a crossing-count tie, a
missing feed, a zero lane rank, or a failed read that must not invoke the parser. Then verify that
the pipeline preserves diagnostic order, exit behavior and generated output.

Follow the [verification workflow](../../specs/tooling.md#verification-workflow). Compare against
existing expectations before accepting new ones. A behavior-preserving refactor should not need new
snapshots. Identical bytes establish stability, not legibility; visually inspect the rendered result
only when explicitly requested.

**Stopping rule:** If the proposed abstraction makes a local decision harder to explain or test,
keep the simpler version.
