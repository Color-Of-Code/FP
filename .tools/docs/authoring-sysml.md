# Authoring SysML diagrams — what to care about

Use this guide for worked examples and troubleshooting. The [diagram spec](../../specs/diagrams.md)
owns notation, file locations, and required conventions. The
[grammar reference](../sysml/grammar.md) documents accepted syntax.

---

## 1. Tell the truth about the runtime

A diagram of a function's body is a **specification of its runtime behaviour**. If the rendered
picture shows something the code does not actually do (or hides something it does), the diagram is
wrong, even if it parses, lints, and looks pretty.

Concretely:

- **One output node per output of the type signature.** A function `f :: A → B → C` has exactly one
  result; the activity must end at exactly one terminal `item`. Two parallel "result A / result B"
  outputs in the same diagram are almost always a lie — pick the one the type signature promises.
- **Make every decision visible.** Pattern matches, guards, error short-circuits, retry / orElse
  fallbacks, alternative parsers, monoid empty checks — anything that the runtime branches on must
  be a `decide` node with labelled guard edges, not a black-box `action`.
- **Make every join visible.** Whenever two or more branches must converge into a single result, use
  a `merge` node. The merge documents the invariant "exactly one inflow fires per invocation; both
  produce values of the same type".
- **Make type-changing-without-value-changing steps visible.** Re-tagging a constructor (e.g. the
  static type widens from `Left e` to `Either e b` while the runtime value is bit-identical) is a
  real semantic step. Give it its own `action` node so readers see _where_ the type changes.
- **Do not invent steps the runtime does not perform.** A separate "unwrap" action after a pattern
  match is a lie when the language's pattern syntax destructures in the same step.

If a diagram looks like a black box with a couple of input arrows and a couple of output arrows, it
is almost certainly wrong. Open the box.

## 1a. Reserve object nodes for things that earn their pixels

Every object node (`item`) costs a layer of horizontal space and a box's worth of attention. Use one
**only** when the value it represents is one of:

- An **anchor** — initial input, terminal output, or HOF argument — that the diagram is named after
  or that surrounding prose references by name.
- A **value with a non-trivial shape** that the picture exists to clarify (`(a, w)`, `[(b, p)]`,
  `Maybe a`, `Cont r a`).
- A **junction point** that two or more downstream nodes consume (an object node fans out cleanly;
  an unnamed edge label cannot).

Do **not** create an object node merely to label the type of a transient value as it passes between
two nodes. In those cases the same information rides cleanly on the **flow edge** as `name : Type`
(or just `Type`):

```sysml
// ✗ Cluttered — two boxes carry no information beyond their type.
action findUser : FindUser;
item userOrNull {
    inout value;
    @FpNodePresentation { :>> label = "User | null"; }
}
decide checkUser { in value; out user; out isPresent : ScalarValues::Boolean; }
item user { inout value; }
action findAddress : FindAddress;
flow from findUser._ to userOrNull.value;
flow from userOrNull.value to checkUser.value;
flow toUser from checkUser.user to user.value;
first checkUser if checkUser.isPresent then toUser;
flow from user.value to findAddress.user;

// ✓ Clean — the decision IS the pattern-match; the next action consumes
// the unwrapped value directly.  Edge labels carry the types.
action findUser : FindUser;
decide checkUser { in value; out user; out isPresent : ScalarValues::Boolean; }
action findAddress : FindAddress;
flow from findUser._ to checkUser.value {
    @FpEdgePresentation { :>> label = "User | null"; }
}
flow toAddress from checkUser.user to findAddress.user {
    @FpEdgePresentation { :>> label = "user : User"; }   // confirmed non-null
}
first checkUser if checkUser.isPresent then toAddress;
```

The general rule: if the only reason the box exists is to write `: Type` on it, delete it and put
`: Type` on the inbound or outbound edge instead. The reader's eye then follows one continuous line
per logical thread, which is what activity diagrams do best.

This is SysML v2 compliant — UML/SysML activity diagrams treat object nodes and `name : Type` edge
labels as equivalent ways to show the object-flow token. The choice is editorial.

## 2. Name operations, not operators

Follow the [frame naming convention](../../specs/diagrams.md#presentation-metadata). The
[`Maybe` bind source](../../docs/monads/maybe/maybe-bind.sysml) uses `bind` in the frame tab and
puts aliases such as `flatMap`, `SelectMany`, and `>>=` in the view's `doc` text.

Rationale: the tab is read first and seen at a glance. Operators are noisy at small sizes, are not
universal across languages, and do not survive translation to other notations. Names do.

## 3. Identifiers must not collide with reserved keywords

The Langium grammar reserves the lowercase keywords used for SysML constructs. Common collisions:

- `in`, `out`, `inout` — direction modifiers
- `flow`, `from`, `to`, `connect` — flow / connection syntax
- `first`, `if`, `not`, `then` — succession syntax
- `comment`, `about` — comment syntax
- `package`, `part`, `port`, `action`, `item`, `connection`, `def`
- `view`, `expose`

If a node's conceptual name is a keyword, use an unrestricted name such as `'out'` or choose a
distinct identifier such as `outResult`. Use `::` to qualify a type reference and `.` to connect to
a part's port. Both permit unrestricted name segments. Double-quoted strings belong in captions, not
after a typing colon. See
[names, types, and captions](../sysml/grammar.md#names-types-and-captions).

## 4. Worked examples: `map` and `bind`

Start with the [diagram-type rules](../../specs/diagrams.md#diagram-type-selection-rationale), then
compare what each view explains:

- For flow labels, follow the
  [call-versus-mapping rule](../../specs/diagrams.md#flow-labels-distinguish-calls-from-value-mappings).
  In the [`double` application](../../docs/01-function/application.sysml), `3` enters the `double`
  action, the calculation `3 + 3` is inside it, and `6` leaves; the flows carry values unchanged. In
  the [value mapping](../../docs/01-function/function.sysml), the arrow from domain `0` to codomain
  `0` is labelled `double` because it names the mapping between values, not an action call.
- In the [`map` activity](../../docs/05-higher-order-functions/map-example.sysml), trace `square`
  and `[1, 2, 3]` into `map`, then follow its output to `[1, 4, 9]`.
- In the [`map` IBD](../../docs/05-higher-order-functions/map-ibd.sysml), trace `f` and each element
  into `f a_i`. The list's shape bypasses that call and rejoins the results, showing why order and
  length stay the same. This is a model of the contract, not a required implementation.
- The [generic `bind` IBD](../../docs/19-monad/monad-ibd.sysml) shows `fmap f` followed by `join`.
  In the [`Maybe` bind activity](../../docs/monads/maybe/maybe-bind.sysml), only `Just` reaches `f`;
  `Nothing` takes a separate route to the merge. The concrete diagram adds a branch that would be
  misleading in the generic one.

## 5. Tooltips explain semantics, not syntax

Put tooltips in an `@FpNodePresentation` usage inside the node's body, with `:>> tooltip = "…";`
inside the metadata body. See the [grammar guide](../sysml/grammar.md#project-library) for the
syntax and comment targets.

Tooltips are the place to put the things the picture cannot show:

- **What this node represents at runtime** ("the unwrapped success payload, only exists on the Right
  branch").
- **What the law/invariant is** ("exactly one branch fires per invocation; the merge is a
  control-flow join, not a runtime choice").
- **What is _not_ happening** ("f does not see the error; widening allocates nothing").
- **Per-monad / per-language realisation** when the diagram is generic (`pure` → `Just a`,
  `Right a`, `[a]`, `\s -> (a, s)`, …).

Do not use a tooltip to restate the visible node label.

Tooltips are invisible at first glance. For the **most important** clarification — the one you want
every reader to see without hovering — use a `comment` instead (see §6). Use both: a short comment
pinned to the diagram, and a richer tooltip on the same node for readers who hover.

## 6. Comments pin commentary to the right spot

When a clarification is too important to live only in a tooltip, but too long to fit in the title or
in a node label, use a `comment … about`:

```sysml
comment shortCircuit about matchEa /* Pattern match short-circuits:\nLeft skips f entirely. */
comment errorIdentity about widen /* Type widens, value preserved.\nThe error is not rewrapped. */
```

Comments render as **yellow corner-folded notes** (UML convention) connected to their target by a
dashed grey line. The layout engine treats them as real nodes, so they reserve space and do not
overlap. `\n` in the text produces a line break.

When to reach for a comment vs. another mechanism:

| Need                                                       | Use                              |
| ---------------------------------------------------------- | -------------------------------- |
| One-line operation signature read at a glance              | the view's `doc` text            |
| Per-language alias list                                    | `doc` suffix `— also called: …`  |
| Hover-only deep explanation                                | `tooltip`                        |
| Visible callout pinned to a specific node, 1–4 short lines | `comment … about`                |
| Long discursive prose                                      | the surrounding Markdown chapter |

Anti-patterns:

- A comment on every node — clutter equal to the original black box.
- A comment that says something the picture already shows (don't pin "this is the input" on the
  input).
- A title so long it gets clipped, when the body of the title belongs in comments anyway.

## 7. Edge labels are part of the contract

Use [guard labels](../../specs/diagrams.md#activity-constructs) to name each case. For example, an
Either short-circuit edge can say what happens to the value and which work is skipped:

```sysml
flow toRight from matchEa.right to a0.value {
    @FpEdgePresentation { :>> label = "Right a0"; }
}
flow toLeft from matchEa.left to e0.value {
    @FpEdgePresentation { :>> label = "Left e0  (f skipped)"; }
}
flow from widen._ to ec.value {
    @FpEdgePresentation { :>> label = "Left e0 : Either e b"; }
}
```

Guard each branch that leaves a decision with a succession such as
`first matchEa if matchEa.isRight then toRight;`.

Three good reasons to label an edge:

1. **It carries a value with a non-obvious shape** (e.g. `"f(a0) — Right b' or Left e'"`).
2. **It carries a guard** (e.g. `"Right a0"`, `"Nothing"`, `"on retry"`).
3. **It documents the type at this point** (e.g. `"\\s -> (a0, s)"`, `"[(a0, 1.0)]"`,
   `"User | null"`, `"user : User"`). This is the preferred form whenever you might otherwise be
   tempted to insert a one-purpose `item` — see §1a.

Unlabelled edges are fine when the source and target are unambiguous; do not add labels just to fill
space.

## 8. Variables and types — use the language of the chapter

Match the variable names used in the prose of the chapter / monad page:

- `ma`, `mb` for monadic values
- `a0`, `b0`, `b1`, `b2` for plain payloads
- `s`, `s'`, `s''` (or `s0`/`s1`/`s2`) for state threads
- `wa` for Writer pairs `(a, w)`
- `e0` for an Either error payload
- `r` for a Reader environment
- `k` for a continuation

Diagrams that invent fresh names (`x`, `y`, `tmp`) detach from the prose and slow the reader down.

## 9. Troubleshoot layout

If a wire appears to reach the wrong pin, compare its rendered endpoint with the named endpoint in
the source. Fix wrong connections in the source; if the source is right, investigate the renderer.
Do not add fake nodes or use a `first … then` succession to force placement: it changes control
flow. See [layout architecture](architecture.md#layout) for placement and routing internals.

## 10. Verify while authoring

For read-only checks, intentional snapshot updates, and final verification, follow the
[snapshot workflow](../../specs/tooling.md#snapshot-workflow). Do not refresh snapshots just to make
a test pass; first determine whether the output change is expected.

After generation, open the rendered SVG and trace the example node by node. Ask whether each visible
element matches runtime behavior, whether any runtime step is missing, and whether every wire ends
at its intended value or pin. This semantic review complements—not replaces—the snapshot and lint
checks.

For grammar changes, regenerate the parser using the `langium-gen` target in the
[tooling reference](../../specs/tooling.md#make-targets).

---

## Anti-patterns (look here when something feels off)

| Smell                                                                        | Likely fix                                                                     |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Diagram has two output nodes but the function returns one value              | Add a `merge` node; the second output was a control-flow branch                |
| Tab labelled `>>=` / `<\|>` / `>=>`                                          | Rename the tab to the operation's name, move operator into title suffix        |
| Pattern match collapsed into a single `bind` action                          | Replace with `decide` node + guard-labelled outflows + `merge` join            |
| `Expecting one of these possible Token sequences` parse error                | An identifier collides with a reserved keyword (e.g. `out`, `in`)              |
| Diagram says `Just a → f(a)` for a generic monad                             | Keep the generic diagram abstract; show this branch on the `Maybe` detail page |
| Tooltip restates the node label                                              | Replace with semantics: invariants, what-doesn't-happen, per-instance          |
| HOF argument (`f : a → Mb`) drawn as an `action` node                        | It is data — use `item` with `@FpNodePresentation { :>> role = "hof"; }`       |
| Type-widening / re-tagging step (`Left e ⟶ Either e b`) absent from activity | Add a small `action` node for it; tooltip explains "value identical"           |
| Object node sandwiched between two nodes only to label its type              | Delete the box; put `: Type` (or `name : Type`) on the through-edge — see §1a  |
