# Architecture

This document describes how the `.tools/` pipeline is structured. For the _why_ behind individual
choices, see [decisions/](decisions/README.md).

## High-level pipeline

```text
.sysml source
     │
     ▼
┌──────────────────────────────┐
│ Langium-generated parser     │  sysml/sysml.langium
│ (sysml/generated/*.ts)       │  → langium-cli generate
└──────────────────────────────┘
     │  AST (Langium union types)
     ▼
┌──────────────────────────────┐
│ Linker: parser/link.ts       │  imports, qualified names,
│ namespaces (model/namespace) │  ambiguity and kind checks
└──────────────────────────────┘
     │  resolved references
     ▼
┌──────────────────────────────┐
│ Adapter: parser.ts           │  custom SysmlValueConverter
│ → repo AST (model/ast.ts)    │  partitions members into
└──────────────────────────────┘  parts/ports/connections/...
     │  Model (packages, views)
     ▼
┌──────────────────────────────┐
│ Projection: model/project.ts │  one view, its rendering,
│ → render/index.ts            │  one exposed definition
└──────────────────────────────┘
     │
     ▼
┌──────────────────────────────┐
│ Graph construction           │  build/{activity,ibd}.ts
│ nodes + edges + lanes        │
└──────────────────────────────┘
     │  GNode[] + GEdge[]
     ▼
┌──────────────────────────────┐
│ Layout + orthogonal routing  │  layout/index.ts
│ elkjs                        │
└──────────────────────────────┘
     │  positioned nodes + edge polylines
     ▼
┌──────────────────────────────┐
│ SVG synthesis                │  d3 selections + jsdom,
│ render/{nodes,wires,…}.ts    │  serialised by xmlbuilder2
└──────────────────────────────┘
     │
     ▼
   *.svg  (committed alongside the .sysml source)
```

## Source tree

| Path                          | Role                                                        |
| ----------------------------- | ----------------------------------------------------------- |
| `Makefile`                    | One entry point per task; orchestrates everything           |
| `package.json`                | Root of the pnpm workspace (`fp-tools`)                     |
| `pnpm-workspace.yaml`         | Declares `vscode-sysml/` as a workspace member              |
| `tsconfig.json`               | Node 24 / NodeNext type stripping, strict indexed access    |
| `eslint.config.ts`            | Strict type-aware ESLint + functional and lodash rules      |
| `vitest.config.ts`            | Snapshot test runner config                                 |
| `check-lang-order.ts`         | Lints 9-language sections in `docs/*.md`                    |
| `check-structure.ts`          | Checks chapter numbering, catalogues and local page links   |
| `langium-config.json`         | Drives `langium-cli generate`                               |
| `sysml/sysml.langium`         | Authoritative grammar (source of truth)                     |
| `sysml/generated/`            | langium-cli output: `ast.ts`, `grammar.ts`, `module.ts`     |
| `sysml/sysml.tmLanguage.json` | TextMate grammar (also generated)                           |
| `sysml/parser.ts`             | Langium-services bootstrap + adapter to the repo AST        |
| `sysml/model/`                | Repo AST and graph contracts                                |
| `sysml/theme/`                | Shared dimensions, palette, and SVG defaults                |
| `sysml/types.ts`              | Barrel re-exporting model and theme modules                 |
| `sysml/build/`                | AST-to-graph builders and pin assignment                    |
| `sysml/cli.ts`                | CLI wrapper used by Makefile rules                          |
| `sysml/source-files.ts`       | Shared recursive source discovery for Make, lint, and tests |
| `sysml/layout/`               | ELK layered layout + orthogonal edge routing                |
| `sysml/render/`               | Per-diagram renderers + shared edge/arrow/frame helpers     |
| `sysml/lib/svg.ts`            | jsdom + d3 + xmlbuilder2 plumbing                           |
| `sysml/parser.test.ts`        | AST snapshot tests for all SysML sources                    |
| `sysml/render.test.ts`        | SVG snapshot tests for all renderable SysML sources         |
| `sysml/__ast_snapshots__/`    | Committed AST JSON snapshots                                |
| `vscode-sysml/`               | Local VS Code extension (highlighting + LSP)                |

See also [decisions/0001-build-orchestration.md](decisions/0001-build-orchestration.md) for why we
picked this exact split.

## Coordinate conventions

Nodes use center coordinates, while ELK positions and SVG rectangles use top-left coordinates. Pins
are stored by side and center-relative offset. See [layouting.md](layouting.md) for geometry,
anchors, conversions, and examples.

## Build orchestration

Everything goes through `make -C .tools`. The Makefile targets fall into four groups:

- **Generation**: `svgs`, `sysml`, `langium-gen`, `vscode-ext`.
- **Quality**: `check`, `lint-diagrams`, `test`, `typecheck`, `lint`, `lint-md`, `lint-langs`,
  `lint-structure`, `check-md`. Follow the
  [snapshot workflow](../../specs/tooling.md#snapshot-workflow) for updates.
- **Formatting**: `fmt-md`, `fmt`.
- **Setup**: `install`, `install-hook`, `uninstall-hook`, `vscode-ext-link`.

`make -C .tools check` verifies the current files without regenerating SVGs or updating snapshots.
`make -C .tools all` generates SVGs and formats Markdown before running `check`. The grouped SVG
targets invoke one CLI batch; it checks each source/output pair against its source and shared
generator inputs, so changing one diagram only rerenders its sibling SVG.

Detailed table in [tooling spec](../../specs/tooling.md).

## SysML pipeline in detail

### Grammar and parser

- The grammar is defined in [sysml.langium](../sysml/sysml.langium). It is the only hand-written
  grammar artefact.
- `langium-cli generate` produces `sysml/generated/{ast,grammar,module}.ts` and
  `sysml/sysml.tmLanguage.json`.
- [parser.ts](../sysml/parser.ts) wires Langium services with a custom `SysmlValueConverter` that
  preserves the previous STRING semantics (`\"` is unescaped; `\n` etc. stay literal). This keeps
  SVG and AST snapshots byte-stable across the parser swap. See
  [decisions/0003-langium-parser.md](decisions/0003-langium-parser.md).
- [parser/link.ts](../sysml/parser/link.ts) resolves definition references through the namespace
  rules in [model/namespace.ts](../sysml/model/namespace.ts): local members, then imports, then
  package names. Unresolved, ambiguous, and wrong-kind references fail the parse.
- The Langium AST uses union-typed `members[]` arrays; the adapter partitions these into the repo
  AST, which keeps SysML terms (action definitions, parameters, item and attribute usages) and the
  resolved qualified names of views, exposures, and action types.

### Renderer registry

- [model/project.ts](../sysml/model/project.ts) applies the renderer's limits: exactly one view of a
  supported type, its matching rendering, and exactly one exposed definition. Anything else is an
  error that names the view, rather than a guess.
- [render/index.ts](../sysml/render/index.ts) dispatches on the projection's type.
- Currently registered: `ibd`, `activity`. (`initial` / `final` activity nodes are latent in the
  type system but not yet emitted.)
- Each renderer returns a `Plan` consumed by the SVG synthesis layer. See
  [decisions/0005-diagram-registry.md](decisions/0005-diagram-registry.md).

### Graph construction

- The pipeline flows from parsing to graph construction, layout, and SVG rendering.
- [build/activity.ts](../sysml/build/activity.ts) and [build/ibd.ts](../sysml/build/ibd.ts) convert
  diagram ASTs into layout-ready nodes, edges, and lane specifications.
- [model/graph.ts](../sysml/model/graph.ts) models object flows, control flows, and note attachments
  as a discriminated `GEdge` union; flow-specific pins and HOF metadata are only available on
  object-flow edges.
- [build/graph.ts](../sysml/build/graph.ts) provides shared graph and note helpers. Flow ends name
  their pins explicitly (`node.feature`); [build/validate.ts](../sysml/build/validate.ts) checks
  that each end names a declared feature with the right direction.
- The renderers handle layout orchestration and diagram-specific SVG framing and drawing.

### Layout

- [layout/index.ts](../sysml/layout/index.ts) orchestrates placement and routing. The shared
  [context](../sysml/layout/context.ts) indexes the graph and lane membership, and
  [types.ts](../sysml/layout/types.ts) defines the layout inputs and results.
- Layout prepares and sizes nodes, obtains an ELK placement and routes, adjusts lane positions and
  paths, and returns a `LayoutResult`.
- [coordinates.ts](../sysml/layout/coordinates.ts) translates final layout geometry into the diagram
  frame.
- [elk.ts](../sysml/layout/elk.ts) contains the ELK-specific graph and response handling, using the
  library's API types, then translates results to a `PlacementCandidate` of domain nodes and routed
  edges. It uses `algorithm: layered` and `edgeRouting: ORTHOGONAL`. ELK is the only engine.
- The adapter rejects missing nodes or action-pin ports and non-finite geometry; an ELK edge with no
  route section starts with an empty path.
- Each `RoutedEdge` keeps the graph edge and its polyline together through route adjustments,
  coordinate shifts, crossing detection, and rendering. Edges remain in input order; an empty path
  draws nothing.
- [placement.ts](../sysml/layout/placement.ts) sets baseline pin orders, then tries column alignment
  within the width allowance, input pin reordering that reduces crossings, and higher-order fitting
  that straightens the wires. [lanes.ts](../sysml/layout/lanes.ts) positions lane members and
  computes lane and canvas bounds. [edge-paths.ts](../sysml/layout/edge-paths.ts) adjusts routes
  after placement.
- **Lane routing.** Lane layouts use ELK's `INTERACTIVE` placement with `mergeEdges = false`.
  Cross-lane object flows use facing pin sides appropriate to the layout direction. After lane
  members move, eligible edges are rerouted to their actual attachment points.
- Action nodes expose ELK ports for input and output pins. ELK uses `FIXED_ORDER` normally and
  `FIXED_POS` when a pin gap is specified. Pin sides follow the layout direction unless explicitly
  assigned or overridden for cross-lane flows. Object flows with named action pins reference their
  port IDs; control flows and certain cross-lane object flows can also use ports.
- **Decision and merge nodes also expose ports**, derived from edge topology rather than the source.
  A decision's outgoing edge that targets a merge gets a port on the perpendicular side (south for
  LR, east for TB) so it forms a clean alt-exit drop; everything else exits forward. A merge gets a
  single shared inbound port so multiple incoming branches converge into one trunk.
- **Edge labels reserve layer space.** User-supplied labels are attached to ELK edges with measured
  dimensions so the layout can reserve space.
- **Topological layer pinning.** Object/final nodes that are pure sinks (no outgoing edges) are
  given `elk.layered.layering.layerConstraint = LAST`, keeping independent happy-path and
  failure-path outputs in one column. Eligible object/initial sources get `FIRST`, excluding HOF
  inputs so they do not displace the chain's entry point.
- **Decision→merge routes.** After ELK runs, eligible polylines are snapped to a straight or
  one-bend route, following the layout direction.
- Edge geometry starts with `edge.sections[0]` and may be adjusted after placement. Rendering uses
  prepared wire segments for corners and crossings, shortening arrowed paths so the marker tip meets
  the target boundary. Labels use the original routed paths.
- **Canvas bounds.** After routing, the canvas and any lane touching its edge can grow to
  accommodate routes extending beyond the right or bottom edge.
- **Pinless blocks slide to meet off-centre pins.** When a block without pins has a single wire to a
  pin, layout moves the block across the flow so that the wire runs straight. The pin's outward
  vector selects the axes, so the same pass serves left-to-right and top-down views. The block must
  stay inside its lane, avoid other nodes and wires, and add no crossings; otherwise it stays put.
- **Edge labels.** Labels can move along their runs to avoid nodes, lane headers, and wires when
  suitable space is available.
- The `layout = dagre | elk` SysML field is still parsed for backward compat with existing fixtures,
  but its value is ignored at render time.
- See [decisions/0007-orthogonal-routing.md](decisions/0007-orthogonal-routing.md).

### SVG synthesis

- [lib/svg.ts](../sysml/lib/svg.ts) defines a typed SVG tree API. Renderers return nested element
  descriptions; this module materializes them into a jsdom-backed document at the serialization
  boundary.
- [render/wires.ts](../sysml/render/wires.ts) selects named style presets for object flows, HOF
  flows, control flows, and note attachments. Path geometry remains separate from style selection.
- [render/nodes.ts](../sysml/render/nodes.ts) shares centered label attributes while keeping
  coordinates, font size, and color explicit at each call site.
- The final output is serialised by **xmlbuilder2** to keep formatting deterministic. See
  [decisions/0004-xmlbuilder2-serialization.md](decisions/0004-xmlbuilder2-serialization.md).
- Shared visual constants, including the SVG font family, live in
  [theme/theme.ts](../sysml/theme/theme.ts). Font sizes, weights, and styles remain local to the
  labels that use them.

## Tests

- SysML fixtures are discovered recursively under `docs/`, including nested chapters, while
  excluding `.next/` and `node_modules/`. Make, diagram lint, and snapshot tests share this policy.
- [check-diagrams.ts](../check-diagrams.ts) reads and parses each source once, reporting read and
  parse failures separately at the source and its image references. Missing-SVG checks and model
  validation stay outside the load-error boundary.
- Each discovered fixture is checked by [parser.test.ts](../sysml/parser.test.ts) for an AST JSON
  snapshot and by [render.test.ts](../sysml/render.test.ts) for its sibling SVG and geometry audit.
- Tests import [geometry matchers](../sysml/test-utils/geometry-matchers.ts) where they need named
  route, endpoint, or SVG audit assertions.
- Snapshot counts follow the discovered fixture set. Follow the
  [snapshot workflow](../../specs/tooling.md#snapshot-workflow) before updating snapshots.
- See [decisions/0002-snapshot-tests.md](decisions/0002-snapshot-tests.md).

## VS Code extension

- Self-contained under [vscode-sysml/](../vscode-sysml/).
- Bundles the langium-cli-emitted TextMate grammar plus a Langium language server for live
  diagnostics.
- Installed locally either via `make -C .tools vscode-ext-link` (symlink into
  `~/.vscode/extensions/`) or `pnpm dlx @vscode/vsce package` followed by
  `code --install-extension *.vsix`. **No marketplace involvement.**
- See [decisions/0006-local-vscode-extension.md](decisions/0006-local-vscode-extension.md).
