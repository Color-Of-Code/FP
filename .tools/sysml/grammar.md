# SysML grammar reference

The local SysML parser implements a deliberately small SysML v2 textual subset plus the FP project's
rendering metadata. The authoritative grammar is [`sysml.langium`](sysml.langium); the project view
and rendering declarations are in [`FpDiagram.sysml`](FpDiagram.sysml). Regenerate parser sources
with `make -C .tools langium-gen`.

Only presentation references are linked against the FP library. The renderer checks that
relationship ends name declared features, but it does not resolve general SysML types. The FP
library and the [interop fixtures](test-utils/interop/) were validated with the OMG SysML v2 Pilot
Implementation release `2026-09.1` and its bundled standard library. This does not establish
portability for the lesson corpus.

## Supported constructs

- Packages and imports.
- `action def` definitions with parameters, actions, items, integer-valued attributes, decisions,
  merges, flows, and successions.
- `part def` definitions with parts, ports, and connections.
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

Use `@FpViewPresentation` the same way inside a view. The local parser does not accept `#`
presentation prefixes; a standard `#` prefix cannot contain a body.

A comment has no metadata body. Annotate a comment by name with
`@FpNodePresentation about hint { :>> tooltip = "…"; }` in the same action or part definition. The
local parser supports `about` presentation targets only for comments.

## Relationships

Relationships name their ends; the renderer draws them but does not infer them from order or
proximity.

- **Object flow:** `flow [name] from a.x to b.y;` connects an `out` feature of `a` to an `in`
  feature of `b`. An action's features are the parameters of its `action def`. An `item`, `decide`,
  or `merge` node owns its features in its body, for example `item input { out value; }`. Reordering
  parameters does not change which pin a flow reaches.
- **Succession:** `first a then b;` orders two nodes and draws a dashed control flow. Write
  `first test if test.ok then toNext;` or `first test if not test.ok then toOther;` to guard a named
  flow that leaves decision `test`. The guard must name a `Boolean` `out` feature of that decision,
  and each flow takes at most one controlling succession.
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
unrestricted names, including keywords used as identifiers. Use `::` for qualification (such as
`ScalarValues::Integer`) and `.` for feature chains (such as `component.output`). Finish a
declaration with `;` when it has no body. Parameter names must be unique within an action
definition, regardless of direction.

The colon introduces a type reference, not a string caption. Use a literal value for data, such as
`attribute input : ScalarValues::Integer = 3;`, or `:>> label = "3 + 3";` in the item's presentation
metadata for display-only text. For parts and boundary ports, `typeLabel` supplies the type-caption
portion of `name : caption` without assigning a model type. `label` overrides the whole caption. On
a pin, `label = ""` hides its caption without changing its identity. `_` is an ordinary identifier.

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

Each source has one `view`. Its `expose` target selects the action or part definition to render. An
unqualified target resolves in the view's package; `Package::Definition` selects a definition in the
named package. An invalid explicit target is an error. If `expose` is omitted, the first definition
of the appropriate kind in source order is used. `FpActivityView` and `FpIbdView` select the
activity and IBD renderers respectively. The view's documentation supplies the SVG title; node
tooltips and visual roles come from `FpNodePresentation`.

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
