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
does not resolve imports or validate against an independent SysML implementation. Do not treat it as
a general-purpose SysML v2 parser.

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

| FP concept                              | SysML v2 element                                                             | Diagram  |
| --------------------------------------- | ---------------------------------------------------------------------------- | -------- |
| Type `a`, `Fa`, `Ma`                    | `part <id> : Type` (IBD) / `item <id> : Type` (activity)                     | both     |
| Function type `a → b` as value argument | `part <id> : "a → b"` / `item <id> : "a → b"`, annotated with `role = "hof"` | both     |
| Operation signature `f :: A → B → C`    | `part def FContext` with internal `part` nodes + `connection` wires          | IBD      |
| Operation execution (token flow)        | `action def` + `action` usage + `flow from/to`                               | activity |
| Structural composition                  | `connection connect A to B`                                                  | IBD      |
| Token movement (data flow)              | `flow from A to B [: "label"]`                                               | activity |
| Sequencing (ordering constraint)        | `succession A then B`                                                        | activity |
| Container cardinality (`[0..*]`)        | flow label `"∀ a"` or type annotation `"List a"`                             | activity |
| Input pin of an action                  | `in <id> : <Type>` inside `action def`                                       | activity |
| Output pin of an action                 | `out <id> : <Type>` inside `action def`                                      | activity |
| Pattern match / conditional branch      | `decide <id>` — diamond node with one inflow and guarded outflows            | activity |
| Joining divergent paths                 | `merge <id>` — diamond node that unites branches into a single outflow       | activity |

**Types as quoted strings** — complex math types (`a → Mb`, `F(a → b)`, `List a`) are written as
quoted strings in the SysML source: `item f : "a → Mb"`. The renderer strips the quotes and displays
the math notation verbatim.

### Which diagrams use SysML v2

#### Activity diagrams (behavioral — token flow)

| SysML source                              | SVG output                              | Chapter                   |
| ----------------------------------------- | --------------------------------------- | ------------------------- |
| `docs/16-fold/fold.sysml`                 | `docs/16-fold/fold.svg`                 | ch 16 Fold                |
| `docs/15-applicative/applicative.sysml`   | `docs/15-applicative/applicative.svg`   | ch 15 Applicative         |
| `docs/15-applicative/applicative-2.sysml` | `docs/15-applicative/applicative-2.svg` | ch 15 Applicative (fmap)  |
| `docs/17-traversable/traversable.sysml`   | `docs/17-traversable/traversable.svg`   | ch 17 Traversable         |
| `docs/17-traversable/traversable-2.sysml` | `docs/17-traversable/traversable-2.svg` | ch 17 Traversable (seq)   |
| `docs/19-monad/monad.sysml`               | `docs/19-monad/monad.svg`               | ch 19 Monad (chain)       |
| `docs/19-monad/monad-2.sysml`             | `docs/19-monad/monad-2.svg`             | ch 19 Monad (bind/pure)   |
| `docs/19-monad/monad-3.sysml`             | `docs/19-monad/monad-3.svg`             | ch 19 Monad (Maybe)       |
| `docs/19-monad/monad-4.sysml`             | `docs/19-monad/monad-4.svg`             | ch 19 Monad (List)        |
| `docs/06-currying/function2.sysml`        | `docs/06-currying/function2.svg`        | ch 06 Currying/partial    |
| `docs/06-currying/function2-2.sysml`      | `docs/06-currying/function2-2.svg`      | ch 06 Currying            |
| `docs/monads/maybe/maybe-pure.sysml`      | `docs/monads/maybe/maybe-pure.svg`      | Maybe monad detail (pure) |
| `docs/monads/maybe/maybe-bind.sysml`      | `docs/monads/maybe/maybe-bind.svg`      | Maybe monad detail (bind) |

#### IBD diagrams (structural — type signatures)

| SysML source                                | SVG output                                | Chapter                       |
| ------------------------------------------- | ----------------------------------------- | ----------------------------- |
| `docs/13-functor/functor-ibd.sysml`         | `docs/13-functor/functor-ibd.svg`         | ch 13 Functor                 |
| `docs/04-composition/composition-ibd.sysml` | `docs/04-composition/composition-ibd.svg` | ch 04 Composition             |
| `docs/15-applicative/applicative-ibd.sysml` | `docs/15-applicative/applicative-ibd.svg` | ch 15 Applicative             |
| `docs/17-traversable/traversable-ibd.sysml` | `docs/17-traversable/traversable-ibd.svg` | ch 17 Traversable             |
| `docs/19-monad/monad-ibd.sysml`             | `docs/19-monad/monad-ibd.svg`             | ch 19 Monad                   |
| `docs/16-fold/fold-ibd.sysml`               | `docs/16-fold/fold-ibd.svg`               | ch 16 Fold                    |
| `docs/monads/maybe/maybe-ibd.sysml`         | `docs/monads/maybe/maybe-ibd.svg`         | Maybe monad detail (bind sig) |

### SysML v2 subset and project metadata

The local parser supports a narrow SysML v2 textual subset plus project-defined presentation
metadata. It does not resolve imports or validate sources against an independent SysML
implementation.

#### Activity view syntax

```sysml
package <Name> {

    // ── action type declarations ───────────────────────────────────────────
    action def <ActionName> {
        in  <id> : <Type>;          // input pin
        out <id> : <Type>;          // output pin
    }

    // ── action model selected by one view ──────────────────────────────────
    action def <DiagramName> {
        item <id> : <Type>;         // typed data token
        action <id> : <ActionDef>;  // operation
        flow from <id> to <id> [: "<label>"];
        succession <id> then <id>;
        decide <id>;
        merge <id>;
    }
    #FpViewPresentation { name = "map"; direction = "LR"; }
    view diagram : FpActivityView {
        doc /* fmap applies a function inside the functor. */
        expose <DiagramName>;
        render fpActivityDiagram;
    }
}
```

`FpActivityView` specializes `ActionFlowView`. A function passed to a combinator is an `item`
annotated with `#FpNodePresentation { role = "hof"; }`; it flows into the combinator action as an
argument while the main chain remains on the combinator nodes.

- **Monadic chains:** draw `bind`, `ap`, and `fmap` as actions, not edge labels. For `bind`, the
  continuation has type `a ⟶ m b`, so it is a side input, not a step that consumes `m a`. Label the
  main flows with the types they carry, such as `Maybe User` and `Maybe Address`.
- **Pins:** the type constrains what flows; the pin name identifies the value's role. Put type
  information on the flow label without repeating it in the pin name. Use `_` for an unlabeled
  square when the purpose is clear from the flow, for example `out _ : "Maybe b"`.
- **Monad motivation pairs:** use the same type names in the “without” and “with” diagrams so the
  comparison shows a change in how the steps are handled, not a change in types.

#### IBD syntax (for structural/signature diagrams)

```sysml
package <Name> {
    port def <PortTypeName>;

    part def <BlockName> {
        port in  <id> : <PortType>;          // port on block boundary (in)
        port out <id> : <PortType>;          // port on block boundary (out)
        part <id> : <TypeName>;              // internal node
        part <id> : <TypeName> {             // internal node with typed ports (pins)
            port in  <pid> : <PortType>;
            port out <pid> : <PortType>;
        }
        connection [<id>] connect <a> to <b> [via <ConnType>] [: "<label>"];
        // <a>/<b>: a part id, a boundary port id, or <part>.<pid>
    }
}

view diagram : FpIbdView {
    doc /* Type signature of the operation. */
    expose <PartDefName>;
    render fpIbdDiagram;
}
```

### Presentation metadata

Node and view presentation are declared with the project metadata types in
[`FpDiagram.sysml`](../.tools/sysml/FpDiagram.sysml). They control visual rendering only.

```sysml
#FpNodePresentation { role = "hof"; tooltip = "The combining function"; }
item f : "b ⟶ a ⟶ b";

#FpViewPresentation { name = "fold"; direction = "TB"; }
view diagram : FpActivityView {
    doc /* fold combines a collection into one value. */
    expose FoldProcess;
    render fpActivityDiagram;
}
```

| Metadata field                 | Purpose                                                                                                                                                                    |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `role`                         | Selects node styling: `hof`, `type`, `value`, `function`, `initial`, `final`, `decision`, or `merge`.                                                                      |
| `tooltip`                      | Adds hover text to a node.                                                                                                                                                 |
| `laneId`, `laneLabel`          | Assigns a node to a lane and labels that lane.                                                                                                                             |
| `laneOrder`, `laneMemberOrder` | Explicitly controls lane and within-lane order.                                                                                                                            |
| View `name`                    | Short frame label.                                                                                                                                                         |
| View `direction`               | `LR` or `TB`; layout engine details are renderer-controlled.                                                                                                               |
| View `alignLaneColumns`        | Set to `"true"` for left-to-right comparison grids: equal `laneMemberOrder` values share a column, and each lane starts on a common baseline. Omit for ordinary swimlanes. |

Each source has one `view`. `expose` selects the definition and `render` selects the activity or IBD
renderer. The view's `doc` comment supplies the SVG title. The legacy `#diagram` extension is not
supported.

In monad motivation diagrams, set lane and member order explicitly and keep member order aligned
with the flow order so higher-order function inputs sit above their combinators. Lanes are
decorative: the flows, not the lanes, express direction and semantics.

#### Multiplicity and cardinality

To express "this processes any number of elements" without unrolling N steps, use flow labels and
quoted type annotations:

```sysml
item la  : "List a";          // type annotation communicates the container
item lb  : "List b";
flow from la to bind : "∀ a";  // "for every element"
flow from bind to lb : "[0..*]"; // produces zero or more results
```

This keeps the diagram abstract and avoids the literal enumeration that only works for a fixed N.

#### IBD constructs

| SysML v2 construct           | FP diagram meaning                                        |
| ---------------------------- | --------------------------------------------------------- |
| `part def` + internal `part` | Type-signature block with named components                |
| `part <id> : "a → b"`        | A function type as a structural component (show as `hof`) |
| `connection connect A to B`  | Structural wire — types are related / composed            |
| Boundary `port in/out`       | The block's call interface — what callers supply / get    |
| `part <id> { port … }`       | Component with typed parameter ports (`<id>.<port>`)      |

Boundary ports are real connection endpoints and render on the block frame. Use them to separate
**actual parameters** (supplied at each call, on the boundary) from **fixed values** (captured parts
inside the block), as in the partial-application diagram in
[06-currying.md](../docs/06-currying.md).

**Decompose a combinator that is defined in terms of simpler ones.** Model the combinator as a
`part def` frame whose boundary ports are its whole call interface, and show the simpler operations
as internal parts wired together. Intermediate types that never leave the block (`M (M b)`,
`T (F b)`, `F ((a ⟶ b), a)`) appear only on the internal wire, labelled `(internal only)`.

| Combinator                | Internal decomposition                                           | Diagram                                                 |
| ------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------- |
| `(∘)` compose             | `f x` → `g b`                                                    | `docs/04-composition/composition-ibd.sysml`             |
| `fold`                    | case split → `f acc x` → recursive `fold`                        | `docs/16-fold/fold-ibd.sysml`                           |
| `toCps f`                 | `f x` → `k b`                                                    | `docs/18-cps/cps-ibd.sysml`                             |
| `first` (arrow)           | split pair → `arrow b` ∥ bypass → re-pair                        | `docs/26-arrows/arrows-ibd.sysml`                       |
| `over` (lens)             | `get` → `f` → `set`, `s` bypasses `f`                            | `docs/optics/lens/lens-ibd.sysml`                       |
| `cata alg`                | `unFix` → `fmap (cata alg)` → `alg`                              | `docs/28-recursion-schemes/recursion-schemes-ibd.sysml` |
| `dimap` (functions)       | `f x` → `h a` → `g b`                                            | `docs/25-profunctor/profunctor-ibd.sysml`               |
| `const`                   | `y` wired to a dead end; `x` captured                            | `docs/05-higher-order-functions/const-ibd.sysml`        |
| `map`                     | split elements + shape → `f a_i`; shape bypasses                 | `docs/05-higher-order-functions/map-ibd.sysml`          |
| `curry` / `uncurry`       | pack pair → `f (a, b)` / unpair → `g a` → `(g a) b`              | `docs/06-currying/curry-ibd.sysml`, `uncurry-ibd.sysml` |
| `bind` (a transformer)    | `runExceptT` → inner monad's `>>=` with the layer's continuation | `docs/21-transformer/transformer-ibd.sysml`             |
| a tagless-final program   | every operation, even `>>=`, read from the instance              | `docs/23-tagless-final/tagless-final-ibd.sysml`         |
| `bind` (generic)          | `fmap f` → `join`                                                | `docs/19-monad/monad-ibd.sysml`                         |
| `bind` (a concrete monad) | the instance's own mechanism (see below)                         | `docs/monads/<name>/<name>-ibd.sysml`                   |
| `traverse f`              | `fmap f` → `sequence`                                            | `docs/17-traversable/traversable-ibd.sysml`             |
| `<*>`                     | `pair` → `fmap apply`                                            | `docs/15-applicative/applicative-ibd.sysml`             |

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
| `flow from A to B`             | Object flow — a token moves from node A to node B             |
| `succession A then B`          | Control flow — A completes before B starts (dashed arrow)     |
| `decide <id>`                  | Diamond node — conditional branch (pattern match / guard)     |
| `merge <id>`                   | Diamond node — joins divergent branches into a single outflow |
| `part def` + `port in/out`     | IBD structural block with typed boundary ports                |
| `connection connect A to B`    | IBD wire (structural, not a data flow)                        |

**Decision / merge nodes**: Use a `decide` node when the flow depends on the shape or value of an
incoming token (e.g. a pattern match on `Just a` vs `Nothing`). Outgoing flows from a decision carry
**guard labels** (the `flow … : "label"` syntax). A corresponding `merge` node joins the branches
back into a single output. Both render as yellow diamonds.

#### Visual notation (SysML v2 compliant)

The renderer uses SysML-inspired shapes with a shared light/dark palette from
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
| Pins             | small squares on action boundary   | `pinFill`, `pinStroke`                     | Input pins (left) / output pins (right) from action def    |

**Canvas auto-sizing**: the SVG dimensions are computed from actual node widths and edge gaps —
there is no fixed canvas size. The layout engine uses Sugiyama-style layered placement (left→right)
with barycentric ordering to reduce edge crossings.

**Routing takes priority over fixed sizes and pin positions.** Prefer straight horizontal and
vertical wires with no avoidable crossings. Reorder physical pins if that untangles a route, but
preserve which named pin each wire connects to. Widen or enlarge blocks, or add spacing, only where
it keeps ports aligned, removes bends, or provides necessary clearance. Use symmetry when it
improves routing or makes parallel paths easier to compare. Keep the space below lane headers as
small as the labels, pins, and routes allow. Avoid global padding increases to fix a local problem.
A small semicircular line jump marks a crossing of independent wires, not a junction. At a mixed
crossing the dashed wire jumps over the solid one; for matching styles the renderer prefers the
horizontal wire. Shared starts, endpoints, and overlapping runs are not marked. In left-to-right
views without lanes, parallel actions in the same column match widths when they share at least two
source objects, or every source of the action with fewer inputs (for example, two single-input
actions fed by the same object). Their input pins follow the sources' vertical order without
changing their named connections. The renderer can extend an existing horizontal branch to its
receiving pin and grow the action vertically, eliminating bends near the action without moving the
branch point. In left-to-right IBDs without lanes, outputs that each feed a downstream input can
follow their destinations' vertical order. The renderer tries ordering inputs by source height in
those IBDs and by source column in top-to-bottom views without lanes. It keeps the new order only if
rerouting reduces crossings. It can also align a receiving pin with its source and centre the
receiving block around its inputs. It keeps the original route if the change would crowd
neighbouring pins, wires, or blocks. When a straight connection bypasses a block, its label uses a
clear span of the wire if the midpoint is obstructed. A label beside a vertical wire moves along
that wire to the longest stretch clear of lane headers and blocks. In left-to-right views without
lanes, blocks of the same kind that share a column take the column's widest width, unless that would
make the diagram wider. When such a view consists of several chains of similar depth and no isolated
nodes, the chains share the same columns instead of being packed independently.

An `item` node with role `hof` renders as a rectangle with `«function»` stereotype above the label.
Its fill, label, and flow use the HOF palette tokens in both color schemes.

A `succession` edge (control flow) renders as a dashed arrow with an open arrowhead.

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

```sh
# Single file
node --experimental-strip-types .tools/sysml/cli.ts docs/16-fold/fold.sysml docs/16-fold/fold.svg

# All SysML sources (activity + IBD)
make -C .tools sysml

# Diagram metadata, alt text, source links, and node budget
make -C .tools lint-diagrams

# Verify without rewriting SVGs or snapshots
make -C .tools check
```

---
