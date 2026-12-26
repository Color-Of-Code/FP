# Tooling Reference

This page is the contributor-facing **reference** for `make -C .tools` targets. For pipeline
architecture, current state, and the design decisions behind the tooling, see
[.tools/docs/](../.tools/docs/README.md).

## Prerequisites

| Tool             | Version   | Location                                              |
| ---------------- | --------- | ----------------------------------------------------- |
| Node.js          | 24+       | `~/.nvm/versions/node/v24.12.0/bin/`                  |
| pnpm             | 10.28.2   | via Corepack, pinned in `.tools/package.json`         |
| npm dev packages | see below | `.tools/node_modules/` (run `make -C .tools install`) |

Install npm packages once:

```sh
make -C .tools install
```

## Make targets

All targets must be run as `make -C .tools <target>` from the repo root, or `make <target>` from
inside `.tools/`.

| Target           | What it does                                                                         |
| ---------------- | ------------------------------------------------------------------------------------ |
| `install`        | `pnpm install` in `.tools/` (recursively across the workspace)                       |
| `svgs`           | Batch-compile stale SysML sources to sibling SVGs in one CLI process                 |
| `sysml`          | Compile all SysML SVGs                                                               |
| `langium-gen`    | Regenerate the Langium parser, AST, and TextMate grammar from `sysml.langium`        |
| `lint-diagrams`  | Check SysML sources, SVGs, Markdown embeds, accessibility, and node size             |
| `fmt-md`         | `prettier --write "**/*.md"` (respects `.prettierrc`)                                |
| `check-md`       | `prettier --check "**/*.md"` (read-only; for CI)                                     |
| `lint-md`        | Lint `docs/`, `ct/`, `specs/`, `README.md`, and `AGENTS.md`, excluding `docs/.next/` |
| `lint-langs`     | Check completeness and order of all nine language sections                           |
| `lint-structure` | Check chapter numbers, catalogue entries and local Markdown page links               |
| `fmt`            | `fmt-md`                                                                             |
| `lint`           | ESLint for TypeScript tooling                                                        |
| `typecheck`      | `tsc --noEmit` for TypeScript tooling                                                |
| `test`           | Run Vitest parser, renderer, and behavior tests without updating snapshots           |
| `test-update`    | Run all Vitest tests in update mode, writing AST JSON and SVG snapshots              |
| `check`          | Check formatting, lint, types, and tests without rewriting files                     |
| `all`            | Generate SVGs and format Markdown, then run `check`                                  |

## Verification workflow

Run `make -C .tools check` before committing. Do not use `all` to detect stale SVGs: it regenerates
them before checking.

`lint-structure` checks the numbered learning track and the monad, optics and CT catalogue tables.
It checks inline relative `.md` links in those pages and catalogues, not anchors or URLs.

`svgs` keeps per-source incremental behavior: Make triggers the batch when any output is stale, and
the batch CLI renders only outputs older than their source or shared generator inputs.

- **After a page edit:** run `make -C .tools check-md lint-md lint-structure`. Add `lint-langs` for
  the FP track. Use `fmt-md` only to format intentionally.
- **SysML source, layout, parser, or renderer changes:** follow the snapshot workflow below.
- **Explicit visual review requests:** inspect affected SVGs using the
  [layout skill](../.github/skills/fp-layout/SKILL.md#visual-acceptance). Lint and snapshots do not
  establish readability or correct routing.

### Snapshot workflow

1. **Check before writing.** Run `make -C .tools test` before `svgs` or any snapshot update. It
   compares parsed AST JSON and rendered SVGs against the checked-in files without writing.
   Determine which failures are expected. A refactor with no intended output change should pass
   without refreshing anything; investigate unexpected differences instead of accepting them.
2. **Account for both files.** Each SysML source under `docs/` has a sibling `<name>.svg` (also its
   render snapshot) and an AST snapshot in
   [`.tools/sysml/__ast_snapshots__/`](../.tools/sysml/__ast_snapshots__/) named `<name>.json` using
   the source basename. For a new or edited source, review both outputs. On a rename, update
   Markdown embeds and remove the old sibling SVG. If the basename changes, remove the old AST JSON
   too; a move with the same basename keeps the AST filename. The parser tests report obsolete AST
   files but do not remove them.
3. **Update only intentional changes.** For a single fixture, scope the update to its exact source
   path (relative to the repo root, with regex metacharacters escaped). For example, from the root:

   ```sh
   (cd .tools && pnpm exec vitest run sysml/parser.test.ts sysml/render.test.ts -u -t ' docs/01-function/application\.sysml$')
   ```

   Repeat for other affected fixtures. `make -C .tools test-update` has no fixture filter; reserve
   it for deliberate corpus-wide refreshes. Review the complete snapshot diff, including new and
   deleted files, and do not retain unrelated changes.

4. **Verify without writing.** Rerun `make -C .tools test lint-diagrams` to confirm the snapshots
   and source/SVG/embed consistency.

## Linting rules (`.markdownlint.json`)

```json
{
  "default": true,
  "MD010": { "code_blocks": false },
  "MD013": { "line_length": 120, "tables": false, "code_blocks": false },
  "MD024": { "siblings_only": true },
  "MD033": false,
  "MD041": false
}
```

| Rule  | Setting                         | Reason                                              |
| ----- | ------------------------------- | --------------------------------------------------- |
| MD010 | `code_blocks: false`            | Go uses real tabs inside code; don't flag them      |
| MD013 | 120 chars; tables & code exempt | Long lines allowed in tables and code blocks        |
| MD024 | `siblings_only: true`           | Duplicate headings OK across different parents      |
| MD033 | off                             | HTML allowed (not used but not blocked)             |
| MD041 | off                             | First line need not be `# H1` (monad pages omit it) |

## Formatting rules (`.prettierrc`)

```json
{ "proseWrap": "always", "printWidth": 100, "tabWidth": 2 }
```

Prettier rewraps prose to 100 characters and uses 2-space indentation. It does **not** touch code
fences. Run `fmt-md` after every prose edit to keep diffs clean.

## Language-order checker

`lint-langs` runs [check-lang-order.ts](../.tools/check-lang-order.ts). If it reports a missing,
misordered, or duplicate language heading, correct the examples according to the
[language spec](languages.md).

## SysML SVG compilation

The Makefile incrementally compiles each `.sysml` source to a sibling `.svg`. To compile one diagram
manually:

```sh
node --experimental-strip-types .tools/sysml/cli.ts docs/19-monad/monad.sysml docs/19-monad/monad.svg
```

SVG files are committed to the repository (they are the rendered artefacts referenced by Markdown
`![alt](path.svg)` links).
