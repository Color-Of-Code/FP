# Diagram Conventions

Diagrams in `docs/` use the SysML-based renderer:

| Format    | Source ext | Toolchain             | Used for                                       |
| --------- | ---------- | --------------------- | ---------------------------------------------- |
| SysML v2* | `.sysml`   | `.tools/sysml/cli.ts` | All diagrams in `docs/`; use `view` / `render` |

The renderer produces `.svg` files embedded in Markdown docs. *The local parser supports a narrow
SysML v2 textual subset and project-specific presentation metadata; see
[the grammar reference](../.tools/sysml/grammar.md).

## File locations

Diagram sources and the generated SVGs live in a per-chapter folder named after the chapter filename
stem, sitting next to the Markdown page itself:

| Doc type              | Diagram source location            | SVG output location              |
| --------------------- | ---------------------------------- | -------------------------------- |
| `docs/NN-name.md`     | `docs/NN-name/<diagram>.sysml`     | `docs/NN-name/<diagram>.svg`     |
| `docs/monads/name.md` | `docs/monads/name/<diagram>.sysml` | `docs/monads/name/<diagram>.svg` |
| `docs/optics/name.md` | `docs/optics/name/<diagram>.sysml` | `docs/optics/name/<diagram>.svg` |

Each SVG is committed alongside its source. Adding a new chapter is self-contained: drop the
`<chapter>.md` and a sibling `<chapter>/` folder with the diagrams in it; the build picks them up
automatically.

Use a concept diagram and a motivation diagram when they each explain a distinct part of the idea:

- `name.sysml` / `name.svg` — the concept itself (types, operations, flow)
- `name-motivation.sysml` / `name-motivation.svg` — before/after showing why the concept exists

This is a guide, not a diagram quota. Preserve distinct visual explanations, even when they share an
example. [Application](../docs/01-function/application.svg) shows what happens to `3`;
[declaration](../docs/01-function/declaration.svg) shows what types the function accepts and
returns. Shorten repetitive captions rather than dropping either perspective.

Monad detail pages may also use SysML for the two monad operations and their shared type signature:

- `name-pure.sysml` / `name-pure.svg` — activity: `pure :: a ⟶ Maybe a` (wrap in context)
- `name-bind.sysml` / `name-bind.svg` — activity: `bind` (pattern match, apply, short-circuit)
- `name-ibd.sysml` / `name-ibd.svg` — IBD: the `bind` block — boundary ports plus the instance's own
  internal mechanism (the generic `fmap` → `join` lives in `docs/19-monad/`)

---

## SysML-based source format

The SysML sources use a small SysML v2 textual subset plus project metadata and rendering
definitions in [`.tools/sysml/FpDiagram.sysml`](../.tools/sysml/FpDiagram.sysml). The local parser
links definition references through package imports and qualified names, but it does not validate
against an independent SysML implementation. Do not treat it as a general-purpose SysML v2 parser.

### Diagram-type selection rationale

SysML v2 draws a hard line between **structure** and **behavior**. The same line exists in FP: a
function's _type signature_ is structural; its _execution_ is behavioral.

| Diagram type                     | SysML v2 keyword | Answers                          | Use for                                                      |
| -------------------------------- | ---------------- | -------------------------------- | ------------------------------------------------------------ |
| **IBD** (Internal Block Diagram) | `part def`       | "what is wired to what at rest?" | Type signatures; how types compose structurally              |
| **Activity diagram**             | `action def`     | "how do values flow and when?"   | HOF inputs as tokens; chaining; accumulation; effectful maps |

**Rule:** every FP combinator with a polymorphic HOF signature gets **both** diagrams:

- An **IBD** (`-ibd.sysml`) showing the _type signature_ — parts connected by typed wires.
- An **Activity** (`.sysml`) showing the _execution_ — tokens flowing through action nodes.

A function-type value passed as an argument is an **item** (a data token) in the activity diagram —
it is data, not a structural wire. In the IBD it is a `part` node; use `FpNodePresentation` metadata
with `role = "hof"` so it renders as a function argument.

### FP → SysML v2 element mapping

This table is the canonical guide for choosing which SysML v2 construct to use for each FP concept.
Follow it when writing new `.sysml` files.

| FP concept                              | SysML v2 element                                                       | Diagram  |
| --------------------------------------- | ---------------------------------------------------------------------- | -------- |
| Type `a`, `Fa`, `Ma`                    | `part <id> : Type` (IBD) / `item <id> : Type` (activity)               | both     |
| Function type `a → b` as value argument | `part` / `item` with a signature caption and `role = "hof"`            | both     |
| Operation signature `f :: A → B → C`    | `part def FContext` with internal `part` nodes + `connection` wires    | IBD      |
| Operation execution (token flow)        | `action def` + `action` usage + `flow from/to`                         | activity |
| Structural composition                  | `connection connect A.p to B.q`                                        | IBD      |
| Token movement (data flow)              | `flow from A.out to B.in`                                              | activity |
| Sequencing (ordering constraint)        | `first A then B`                                                       | activity |
| Container cardinality (`[0..*]`)        | flow label `"∀ a"` or an item caption such as `"List a"`               | activity |
| Input pin of an action                  | `in <id> : <Type>` inside `action def`                                 | activity |
| Output pin of an action                 | `out <id> : <Type>` inside `action def`                                | activity |
| Pattern match / conditional branch      | `decide <id>` — diamond node with one inflow and guarded outflows      | activity |
| Joining divergent paths                 | `merge <id>` — diamond node that unites branches into a single outflow | activity |

**Types and captions** — after `:`, use a type name, optionally qualified as `Package::Type`. Put
math notation such as `a → Mb` in presentation metadata instead of inventing a model type. Use
`attribute argument : ScalarValues::Integer = 3;` for actual integer data.

### Representative examples

- **Activity:** [squaring a list with `map`](../docs/05-higher-order-functions/map-example.sysml).
- **IBD:** [`map`'s type signature](../docs/05-higher-order-functions/map-ibd.sysml).
- **Concrete monad activity:** [`Maybe` bind](../docs/monads/maybe/maybe-bind.sysml).

The [authoring guide](../.tools/docs/authoring-sysml.md#4-worked-examples-map-and-bind) walks
through what to look for in these diagrams.

### SysML v2 subset and project metadata

The local parser supports a narrow SysML v2 textual subset plus project-defined presentation
metadata. It resolves definition references and declared types with namespace visibility, imports,
and qualification. See [name resolution](../.tools/sysml/grammar.md#name-resolution). Relationships
name their ends explicitly, and those ends must name declared features; see
[relationships](../.tools/sysml/grammar.md#relationships).

#### Activity view syntax

```sysml
package <Name> {
    private import FpDiagram::*;

    // ── action type declarations ───────────────────────────────────────────
    action def <ActionName> {
        in  <id> : <Type>;          // input pin
        out <id> : <Type>;          // output pin
    }

    // ── action model selected by one view ──────────────────────────────────
    action def <DiagramName> {
        item <id> { out value; }    // data token; owns its flow ends
        action <id> : <ActionDef>;  // operation; its parameters are the flow ends
        flow [<flowId>] from <id>.<out> to <id>.<in> [{ @FpEdgePresentation { :>> label = "…"; } }];
        first <id> then <id>;       // control flow
        decide <id> { in value; out <branch>; out <cond> : ScalarValues::Boolean; }
        first <id> if [not] <id>.<cond> then <flowId>;  // guards a flow leaving the decision
        merge <id> { in <a>; in <b>; out value; }
        comment <id> [about <id>] /* text */
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "map";
            :>> direction = "LR";
        }
        doc /* fmap applies a function inside the functor. */
        expose <DiagramName>;
        render fpActivityDiagram;
    }
}
```

`FpActivityView` specializes `ActionFlowView`. A function passed to a combinator is an `item` with
`@FpNodePresentation { :>> role = "hof"; }` in its body. It flows into the combinator action as an
argument while the main chain remains on the combinator nodes.

- **Monadic chains:** draw `bind`, `ap`, and `fmap` as actions, not edge labels. For `bind`, the
  continuation has type `a ⟶ m b`, so it is a side input, not a step that consumes `m a`. Label the
  main flows with the types they carry, such as `Maybe User` and `Maybe Address`.
- **Pins:** the type constrains what flows; the pin name identifies the value's role. Put type
  information on the flow label without repeating it in the pin name. For an unlabeled pin, give the
  parameter a unique name and set `:>> label = "";` in its presentation metadata.
- **Monad motivation pairs:** use the same type names in the “without” and “with” diagrams so the
  comparison shows a change in how the steps are handled, not a change in types.

#### IBD syntax (for structural/signature diagrams)

```sysml
package <Name> {
    private import FpDiagram::*;

    port def <PortTypeName>;

    part def <BlockName> {
        port <id> { in value : <Type>; }     // boundary port (in)
        port <id> { out value : <Type>; }    // boundary port (out)
        part <id> : <TypeName>;              // internal node
        part <id> : <TypeName> {             // internal node with typed ports (pins)
            port <pid> { in value : <Type>; }
            port <pid> { out value : <Type>; }
        }
        connection [<id>] connect <a> to <b> [{ @FpEdgePresentation { :>> label = "…"; } }];
        // <a>/<b>: a boundary port id, <part>.<pid>, or a part id without ports
    }
    view diagram : FpIbdView {
        doc /* Type signature of the operation. */
        expose <BlockName>;
        render fpIbdDiagram;
    }
}
```

### Presentation metadata

Node and view presentation are declared with the project metadata types in
[`FpDiagram.sysml`](../.tools/sysml/FpDiagram.sysml). They control visual rendering only. Use
[owned metadata usages](../.tools/sysml/grammar.md#project-library) inside node and view bodies.

```sysml
item f {
    @FpNodePresentation {
        :>> label = "b ⟶ a ⟶ b";
        :>> role = "hof";
        :>> tooltip = "The combining function";
    }
}

view diagram : FpActivityView {
    @FpViewPresentation {
        :>> name = "fold";
        :>> direction = "TB";
    }
    doc /* fold combines a collection into one value. */
    expose FoldProcess;
    render fpActivityDiagram;
}
```

| Metadata field          | Purpose                                                                                                       |
| ----------------------- | ------------------------------------------------------------------------------------------------------------- |
| `label`                 | Overrides the visible caption. An empty pin label hides its caption without changing its name.                |
| `typeLabel`             | Text to display in place of the type in a part or boundary port caption, without changing the model type.     |
| `role`                  | Selects node styling: `hof`, `type`, `value`, `function`, `initial`, `final`, `decision`, or `merge`.         |
| `tooltip`               | Adds hover text to a node.                                                                                    |
| `laneId`, `laneLabel`   | Give every member the lane ID. Set the label once per lane.                                                   |
| `laneSlot`              | Member slots default to declaration order within each lane, starting at `0`. Members sharing a slot stack.    |
| View `name`             | Short frame label.                                                                                            |
| View `direction`        | `LR` runs left to right in horizontal lanes. `TB` runs top to bottom in vertical lanes.                       |
| View `alignLaneColumns` | Set to `"true"` to align equal `laneSlot` values across lanes: a shared column in `LR`, a shared row in `TB`. |

Each source has exactly one `view` that exposes exactly one definition. `expose` selects what is
visible and `render` selects how it is presented: `fpActivityDiagram` for an `FpActivityView`,
`fpIbdDiagram` for an `FpIbdView`. Missing or extra views or exposures are reported rather than
guessed. The view's `doc` comment supplies the SVG title. The legacy `#diagram` extension is not
supported.

For an activity showing a type-class operation, use its canonical name in the frame tab (such as
`bind`, not `>>=` or `flatMap`). Put operator and language aliases in the view's `doc` text.

Within one definition, lanes follow the first appearance of their `laneId` in source order. Set
`laneLabel` on the first member only. Use `laneSlot` to override an individual slot. For example, in
[the doubling diagram](../docs/01-function/function.sysml), the inputs occupy rows `0`, `2` and `4`
while the five outputs use declaration order.

In monad motivation diagrams, declare lanes in flow order and align member slots so higher-order
function inputs sit above their combinators. Lanes are decorative: the flows, not the lanes, express
direction and semantics.

With `alignLaneColumns`, give a value that crosses lanes the `laneSlot` of its producer or consumer.
The wire then leaves or enters the action through the facing pin and runs straight across the lane
boundary. For example, in [`pure`](../docs/19-monad/monad-pure.sysml), `Ma` shares the slot of
`lift`, so its wire drops from the bottom pin of `lift`.

In a vertical activity grid, assign every node to a lane and give each member a distinct slot within
that lane. Order lanes from left to right and members from top to bottom. For example, the
[List Cartesian product](../docs/monads/list/list-motivation-with.sysml) gives each definition
(`xs >>= f`, `f x`, and `pairWith x y`) its own lane. Each `bind` sends elements to its function and
receives the returned lists, so the inner `bind` connects to the outer one through the call and its
result, `f x`.

#### Multiplicity and cardinality

To express "this processes any number of elements" without unrolling N steps, use flow labels and
item captions:

```sysml
item la {
    @FpNodePresentation { :>> label = "List a"; }
}
item lb {
    @FpNodePresentation { :>> label = "List b"; }
}
flow from la.value to 'bind'.elements {
    @FpEdgePresentation { :>> label = "∀ a"; }      // "for every element"
}
flow from 'bind'.results to lb.value {
    @FpEdgePresentation { :>> label = "[0..*]"; }   // produces zero or more results
}
```

This keeps the diagram abstract and avoids the literal enumeration that only works for a fixed N.

#### IBD constructs

| SysML v2 construct           | FP diagram meaning                                             |
| ---------------------------- | -------------------------------------------------------------- |
| `part def` + internal `part` | Type-signature block with named components                     |
| `part` with `typeLabel`      | A function signature as a structural component (show as `hof`) |
| `connection connect A to B`  | Structural wire — types are related / composed                 |
| Boundary `port p { in … }`   | The block's call interface — what callers supply / get         |
| `part <id> { port … }`       | Component with typed parameter ports (`<id>.<port>`)           |

Boundary ports are real connection endpoints and render on the block frame. Use them to separate
**actual parameters** (supplied at each call, on the boundary) from **fixed values** (captured parts
inside the block), as in the partial-application diagram in
[06-currying.md](../docs/06-currying.md).

**Decompose a combinator that is defined in terms of simpler ones.** Model the combinator as a
`part def` frame whose boundary ports are its whole call interface, and show the simpler operations
as internal parts wired together. Intermediate types that never leave the block (`M (M b)`,
`T (F b)`, `F ((a ⟶ b), a)`) appear only on the internal wire, labelled `(internal only)`.

- **Generic vs. concrete.** A generic combinator shows the shared decomposition. A concrete instance
  must NOT repeat it: fuse `fmap` and `join` into the instance's real mechanism so the diagrams
  differ in _wiring_, not just in labels — Maybe/Either a case split with a skipped `f`, List a
  fan-out/`concat`, Writer a bypassing log, State/Parser a threaded state, Reader a shared
  environment, Cont a wrapped continuation, IO/STM sequenced execution.
- **A combinator that returns a function is drawn as that function.** The frame IS the returned
  function (`composed`, `curried`, `updater`, `reducer`, `bound`, …): its boundary ports are the
  arguments of the later call, and what the combinator was applied to is captured inside as
  `role = "hof"` / `"value"` parts labelled `— captured`. This is the convention of
  `06-currying/function2.sysml` (`add5`). No `wrap` part is needed: a `λ` is the frame itself.
- **Monads follow the same rule.** For a data-shaped monad (Maybe, Either, List, Writer, Prob) the
  returned value is plain data, so the frame is `bind` with boundary ports `ma`, `f`, `mb`. For a
  function- or recipe-shaped monad (Reader, State, Parser, Cont, IO, STM) the frame is the returned
  computation (`bound`): its ports are what running it takes and gives (`r`, `s`/`s''`, text, `k`, a
  result `b`), and `ma` and `f` are captured parts.
- Never describe the generic step as "unwrapping" `M a` — there is no general `M a ⟶ a`. A concrete
  instance may pattern-match on its own constructors.
- **Recursion is a part that names the block itself** (`fold f acc' rest`, `fmap (cata alg)`); say
  so in its tooltip. **Bypass wires** (`d` in `first`, `s` in `over`, `w1` in Writer) show a value
  that a function never sees.
- Do not decompose atomic operations such as `fmap`; a flat signature diagram is enough there.

#### Activity constructs

| SysML v2 construct             | FP diagram meaning                                            |
| ------------------------------ | ------------------------------------------------------------- |
| `action def` + `in`/`out` pins | Type signature of an operation                                |
| `item <id> : <Type>`           | A typed data token (value, type, or HOF function)             |
| `action <id> : <ActionDef>`    | An operation that transforms tokens                           |
| `flow from A.x to B.y`         | Object flow — a token moves from node A to node B             |
| `first A then B`               | Control flow — A completes before B starts (dashed arrow)     |
| `decide <id>`                  | Diamond node — conditional branch (pattern match / guard)     |
| `merge <id>`                   | Diamond node — joins divergent branches into a single outflow |
| `part def` + `port`            | IBD structural block with typed boundary ports                |
| `connection connect A to B`    | IBD wire (structural, not a data flow)                        |

### Flow labels distinguish calls from value mappings

An arrow's label depends on what its endpoints represent. In a **call trace**, endpoints are
operation pins, so a flow carries a value unchanged; its label may identify the value, type, or
multiplicity, but must not name work to perform. In a **value mapping**, endpoints are values, so
the arrow may name the mapping between them.

Compare [the application example](../docs/01-function/application.sysml) with
[the value mapping](../docs/01-function/function.sysml): in the call trace, `3` flows into the
`double` action, `3 + 3` appears inside that action, and `6` flows out. Neither flow is labelled
`double`; the action performs it. In the value mapping, the `double` arrow connects domain value `0`
to codomain value `0`, naming the relationship between those values rather than a call.

In call traces, distinguish three cases:

- **Inside a call:** put computations inside the action. Use a separate detail view for a longer
  calculation, not a downstream instruction to evaluate it.
- **Between calls:** `bind` can produce a `State s a` computation. To show its execution, draw a
  `runState` action with that computation and the initial state as inputs. The pair `(a, s)` comes
  from `runState`, not from `bind` via an arrow labelled `runState`.
- **At a branch:** a guard selects a path. Show which value travels on that path. If a match
  extracts a payload, connect the payload output to its consumer. A restart is control flow, not a
  result value.

Check both ends of each wire against the example. A pair cannot feed a pin expecting just its first
component. Trace both components to their consumers when both are needed, even if their types match.

**Decision / merge nodes**: Use a `decide` node when the flow depends on the shape or value of an
incoming token (e.g. a pattern match on `Just a` vs `Nothing`). Name each outgoing flow and guard it
with `first d if [not] d.cond then flowName;`, where `cond` is a `Boolean` output of the decision.
The flow shows its `FpEdgePresentation` label, or the guard if it has none. A corresponding `merge`
node joins the branches back into a single output. Both render as yellow diamonds.

#### Visual notation (FP notation)

The output is the project's FP notation, not a conformant SysML v2 graphical rendering. The renderer
uses SysML-inspired shapes with a shared light/dark palette from
[`.tools/sysml/theme/theme.ts`](../.tools/sysml/theme/theme.ts). Do not add literal colors to
renderer code; semantic tokens keep diagrams consistent and allow contrast to be tested.

| Element          | Shape                              | Theme tokens                               | When to use                                                |
| ---------------- | ---------------------------------- | ------------------------------------------ | ---------------------------------------------------------- |
| Action node      | rounded rectangle (`rx=12`)        | `actionFill`, `actionStroke`               | An **action** — an operation that executes                 |
| Object node      | plain rectangle                    | `objFill`, `objStroke`                     | A data type or concrete value                              |
| HOF object node  | rectangle with `«function»` stereo | `hofFill`, `hofStroke`                     | A **function type flowing in as a data token** (HOF arg)   |
| Decision node    | diamond (rotated square)           | `decisionFill`, `decisionStroke`           | Pattern match / conditional branch (one in, N guarded out) |
| Merge node       | diamond (rotated square)           | `decisionFill`, `decisionStroke`           | Joins N branches back into a single flow                   |
| Object flow edge | solid arrow, filled arrowhead      | `edgeStroke`; `hofEdge` for HOF            | Token moves from node A to node B                          |
| Control flow     | dashed arrow, open arrowhead       | `edgeStroke`; `controlFlow` dash pattern   | Ordering only — A completes before B starts                |
| Initial node     | filled circle                      | `initFill`                                 | Start pseudo-node                                          |
| Final node       | bull's-eye (outer + inner circle)  | `finalStroke`, `finalFill`                 | End pseudo-node                                            |
| Activity frame   | rounded rect + pentagon name tab   | `frameFill`, `frameStroke`, `frameTabFill` | Encloses the activity, tab shows `«activity» Name`         |
| Pins             | small squares on action boundary   | `pinFill`, `pinStroke`                     | Input and output parameters from action def                |

**Routing takes priority over fixed sizes and pin positions.** Prefer straight horizontal and
vertical wires with no avoidable crossings. Reorder physical pins if that untangles a route, but
preserve which named pin each wire connects to. Widen or enlarge blocks, or add spacing, only where
it keeps ports aligned, removes bends, or provides necessary clearance. Use symmetry when it
improves routing or makes parallel paths easier to compare. Keep the space below lane headers as
small as the labels, pins, and routes allow. Avoid global padding increases to fix a local problem.
A small semicircular line jump marks a crossing of independent wires, not a junction. At a mixed
crossing the dashed wire jumps over the solid one. For how the renderer computes sizes, pin order,
and routes, see [layout architecture](../.tools/docs/architecture.md#layout).

An `item` node with role `hof` renders as a rectangle with `«function»` stereotype above the label.
Its fill, label, and flow use the HOF palette tokens in both color schemes.

A `first … then` succession (control flow) renders as a dashed arrow with an open arrowhead. A
control-flow wire leaves and enters on the flow-facing sides when that end carries no object flow in
the same direction. Otherwise it uses the top side (the right side in `TB` views) to stay clear of
the pins.

The SVG canvas is transparent. `prefers-color-scheme` in the embedded SVG selects the light or dark
token set; this follows the browser or operating-system preference, not a site's independent theme
toggle. SVGs include a semantic `<title>` and `<desc>`, and are labelled as images. The view's `doc`
text must exactly match the Markdown image alt text. `lint-diagrams` enforces this, verifies
source/output/embed consistency, and caps each rendered graph at 20 nodes. Contrast tests require at
least 4.5:1 for text and 3:1 for graphical elements in both schemes.

**Law diagrams:** draw the two expressions as separate paths and join their endpoints with a visible
`=` marker. Keep each path's operations explicit; the shared result alone does not communicate the
equivalence.

### Compilation

For compilation, snapshot updates, and checks, follow the
[snapshot workflow](tooling.md#snapshot-workflow). The tooling reference documents the available
[Make targets](tooling.md#make-targets).

---
