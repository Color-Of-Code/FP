# SysML grammar reference

The local SysML parser implements a deliberately small SysML v2 textual subset plus the FP project's
rendering metadata. The authoritative grammar is [`sysml.langium`](sysml.langium); the project view
and rendering declarations are in [`FpDiagram.sysml`](FpDiagram.sysml). Regenerate parser sources
with `make -C .tools langium-gen`.

The parser links definition references before anything is rendered; see
[Name resolution](#name-resolution). The renderer checks that relationship ends name declared
features. The FP library and the [interop fixtures](test-utils/interop/) were validated with the OMG
SysML v2 Pilot Implementation release `2026-09.1` and its bundled standard library. This does not
establish portability for the lesson corpus.

## Supported constructs

- Packages with membership imports such as `private import A::X;` and namespace imports such as
  `public import A::*;`. Every import requires `private` or `public`.
- `action def` definitions with parameters, actions, items, integer-valued attributes, decisions,
  merges, flows, and successions.
- `item def` declarations and `part def` definitions with parts, ports, and connections.
- Comments with an optional `about` target.
- User-defined metadata definitions and annotations.
- View definitions, view usages, documentation comments, `expose`, and `render`.

The parser does not accept the retired `#diagram` extension or the legacy `activity def`, `object`,
and `decision` keywords. Use `action def`, `item`, and `decide`.

## Project library

[`FpDiagram.sysml`](FpDiagram.sysml) declares `FpActivityView` and `FpIbdView`, which specialize the
standard `ActionFlowView` and `InterconnectionView` concepts, plus the project's `fpActivityDiagram`
and `fpIbdDiagram` rendering **usages** typed by `Views::GraphicalRendering`. Import them from
`FpDiagram` or qualify the render reference, for example `render FpDiagram::fpActivityDiagram;`. A
rendering definition is not a valid `render` target. The metadata definitions import
`ScalarValues::String` and provide presentation information consumed by the local renderer:

- `FpNodePresentation`: node captions, role, tooltip, and explicit lane/member ordering.
- `FpViewPresentation`: short diagram name and layout direction.
- `FpEdgePresentation`: the visible label of a flow, succession, or connection.

Supplied view directions must be `LR` or `TB`, and supplied lane-order values must be finite
numbers. Omitted values keep their existing defaults; zero and gaps in lane-member order are
preserved.

Write presentation metadata as an owned `@` usage. Its body redefines declared string attributes
with `:>>` (or `redefines`). For example, inside an activity:

```sysml
action evaluate {
    @FpNodePresentation {
        :>> role = "function";
    }
}
```

Use `@FpViewPresentation` the same way inside a view. Presentation annotations use the linked
definition, so `@Bridge::FpNodePresentation` works when `Bridge` publicly imports `FpDiagram::*`. A
private import does not expose the definition through `Bridge`. The local parser does not accept `#`
presentation prefixes; a standard `#` prefix cannot contain a body.

A comment has no metadata body. Annotate a comment by name with
`@FpNodePresentation about hint { :>> tooltip = "…"; }` in the same action or part definition. The
local parser supports `about` presentation targets only for comments.

## Name resolution

The parser resolves view and rendering types, `expose` and `render` targets, metadata annotations
and their attribute types, and declared usage and feature types. A name resolves in this order:

1. A member of the referring package.
2. A member made visible by that package's imports. A `public` import is re-exported to packages
   that import this one, and a `private` import is not.
3. A package name, as the first segment of a qualified name such as `TypeLibrary::'evaluate value'`.

A sibling package's members are not visible without an import or a qualified name. A package cannot
own two declarations with the same name, even if neither is referenced. Multiple import paths to the
same declaration count as one match; distinct imported declarations with the same name are
ambiguous. Unresolved names or imports and references of the wrong kind (such as a part definition
used as an action type) are parse errors. Besides the source packages and `FpDiagram`, only the
names the project library needs from `ScalarValues`, `Views`, and `StandardViewDefinitions` are
known; other standard-library names are unresolved.

## Relationships

Relationships name their ends; the renderer draws them but does not infer them from order or
proximity.

- **Object flow:** `flow [name] from a.x to b.y;` connects an `out` feature of `a` to an `in`
  feature of `b`. An action's features are the parameters of its `action def`. An `item`, `decide`,
  or `merge` node owns its features in its body, for example `item input { out value; }`. Reordering
  parameters does not change which pin a flow reaches.
- **Succession:** `first a then b;` orders two nodes and draws a dashed control flow. Write
  `first test if test.ok then toNext;` or `first test if not test.ok then toOther;` to guard a named
  flow that leaves decision `test`. The guard must name an `out` or `inout` feature of that decision
  whose type resolves to `ScalarValues::Boolean`, and each flow takes at most one controlling
  succession.
- **Connection:** `connection [name] connect a to b;` wires an IBD boundary port or a `part.port`. A
  source must be able to send and a target to receive: an input boundary port or a part's `out` port
  can be a source.
- **Port:** a port owns exactly one directed feature that gives its direction and type, for example
  `port input { in value : ScalarValues::Integer; }`.
- **Comment:** `comment why about test /* Only valid input reaches check. */` attaches the text to a
  node. Omit `about test` for an unattached comment.
- **Edge label:** put `@FpEdgePresentation { :>> label = "valid"; }` in the relationship body. A
  guarded flow without a label shows its guard.

## Names, types, and captions

A declaration has one name, such as `process` or `'process input'`. Use single quotes for
unrestricted names, including reserved keywords used as identifiers (`item 'via';`, not
`item via;`). Use `::` for qualification (such as `ScalarValues::Integer`) and `.` for feature
chains (such as `component.output`). Finish a declaration with `;` when it has no body. Parameter
names must be unique within an action definition, regardless of direction.

The colon introduces a type reference, not a string caption. In this subset, attributes require data
types, items require item or part definitions, and parts require part definitions. Action parameters
and other directed features (including inline port features) can reference data types, item
definitions, or part definitions. Linking checks declared types even in definitions no view exposes.
The written type reference remains available for display.

Use a literal value for data, such as `attribute input : ScalarValues::Integer = 3;`, or
`:>> label = "3 + 3";` in the item's presentation metadata for display-only text. For parts and
boundary ports, `typeLabel` supplies the type-caption portion of `name : caption` without assigning
a model type. `label` overrides the whole caption. On a pin, `label = ""` hides its caption without
changing its identity. `_` is an ordinary identifier.

## Rendering theme

The renderer's semantic tokens and light/dark palette live in [`theme/theme.ts`](theme/theme.ts).
SVGs keep a transparent canvas and switch CSS variables with `prefers-color-scheme`; they include a
semantic title and description. Do not hard-code renderer colors.
[`theme.test.ts`](theme/theme.test.ts) checks text contrast of at least 4.5:1 and graphical contrast
of at least 3:1 in both schemes.

## Example

```sysml
package Example {
    private import FpDiagram::*;

    action def Map {
        in fn;
        out result {
            @FpNodePresentation { :>> label = ""; }
        }
    }

    action def MapFlow {
        item f {
            out value;
            @FpNodePresentation {
                :>> label = "a ⟶ b";
                :>> role = "hof";
                :>> tooltip = "The function argument";
                :>> laneId = "plain";
                :>> laneLabel = "Plain values & functions";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "0";
            }
        }

        action map : Map {
            @FpNodePresentation {
                :>> role = "function";
                :>> laneId = "monad";
                :>> laneLabel = "Functor";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "0";
            }
        }
        flow from f.value to map.fn;
    }

    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "map";
            :>> direction = "LR";
        }
        doc /* fmap applies a plain function inside the functor. */
        expose MapFlow;
        render fpActivityDiagram;
    }
}
```

A SysML model may declare any number of views and exposures, but the renderer draws one diagram per
source. It renders only when the source has exactly one view, that view is typed `FpActivityView`
with `render fpActivityDiagram` or `FpIbdView` with `render fpIbdDiagram`, and it exposes exactly
one definition: an action definition with a body for an activity diagram, or a part definition for
an IBD. Anything else is a rendering error that names the view; no definition is chosen by source
order. The view's documentation supplies the SVG title; node tooltips and visual roles come from
`FpNodePresentation`.

## Practical constraints

- Graph node IDs and named relationships must be unique within a diagram. Flows, successions,
  connections, and comments must refer to declared endpoints. IBD connections may refer to boundary
  ports by name or to a part port as `part.port`.
- Put math-heavy captions such as `"F(a ⟶ b)"` in presentation metadata, not type positions.
- Metadata field values are string literals; lane orders are numeric strings.
- Lane and lane-member ordering must be explicit to keep the motivation diagrams aligned.
- Use the independent Pilot validator to check standard-library references and SysML semantics.
- Run `make -C .tools lint-diagrams` to check view/alt-text consistency, source/output links, and
  the 20-node budget.
- Extend [`sysml.langium`](sysml.langium) when adding syntax, then regenerate and run
  `make -C .tools check` without refreshing snapshots.
