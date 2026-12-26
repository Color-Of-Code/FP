# Tooling for the FP repository
# Run from anywhere: make -C .tools <target>
# Or: cd .tools && make <target>

REPO_ROOT := $(abspath $(dir $(lastword $(MAKEFILE_LIST)))/..)
NODE_BIN  := $(REPO_ROOT)/.tools/node_modules/.bin

# Share recursive source discovery with diagram lint and snapshot tests.
SYSML_FILES := $(shell node --experimental-strip-types $(REPO_ROOT)/.tools/sysml/test-utils/fixtures.ts)
ifneq ($(.SHELLSTATUS),0)
$(error Failed to discover SysML source files)
endif
SYSML_SVGS  := $(SYSML_FILES:.sysml=.svg)

# Generator tooling: any change here invalidates every SysML SVG.
# Two wildcard patterns cover the whole tree (root + one subdir level).
# Pure make built-in — no shell-out — so it's effectively free.
SYSML_TOOL_SRCS := $(filter-out %.test.ts $(REPO_ROOT)/.tools/sysml/test-utils/%.ts,$(wildcard $(REPO_ROOT)/.tools/sysml/*.ts $(REPO_ROOT)/.tools/sysml/*/*.ts)) $(REPO_ROOT)/.tools/sysml/FpDiagram.sysml
SYSML_BATCH_TOOL_ARGS := $(foreach source,$(SYSML_TOOL_SRCS),"$(source)")
SYSML_BATCH_FILE_ARGS := $(foreach source,$(SYSML_FILES),"$(source)" "$(source:.sysml=.svg)")

.PHONY: all check svgs sysml lint-diagrams fmt-md lint-md lint-langs lint lint-fix check-md fmt install help test test-update coverage typecheck langium-gen vscode-ext vscode-ext-link

.PHONY: lint-structure install-hook uninstall-hook

## Default: show help
help:
	@echo ""
	@echo "Usage: make -C .tools <target>"
	@echo ""
	@echo "Architecture, state, and decisions: see .tools/docs/README.md"
	@echo ""
	@echo "  check       Verify formatting, lint, types, and snapshots without rewriting files"
	@echo "  install     Install dev dependencies via pnpm"
	@echo "  install-hook / uninstall-hook  Enable or remove local pre-commit verification"
	@echo "  lint-structure  Check chapter numbers, catalogues and local Markdown links"
	@echo "  svgs        Build stale SysML SVG diagrams in one CLI batch"
	@echo "  lint-diagrams  Check diagram sources, embeds, accessibility text, and size budget"
	@echo "  fmt-md      Format all Markdown files with prettier"
	@echo "  lint-md     Lint all Markdown files with markdownlint-cli2"
	@echo "  lint-langs  Check language-example completeness and order"
	@echo "  check-md    Check Markdown formatting without writing (CI-friendly)"
	@echo "  fmt         Format all Markdown"
	@echo "  lint        Lint TypeScript sources with ESLint"
	@echo "  lint-fix    Lint and auto-fix TypeScript sources"
	@echo "  test        Run vitest snapshot tests for the SysML pipeline"
	@echo "  test-update Refresh SVG snapshots after intentional changes"
	@echo "  coverage    Run tests with V8 code coverage report"
	@echo "  typecheck   Run tsc --noEmit on the .tools/ TypeScript sources"
	@echo "  langium-gen Regenerate the SysML parser/AST from sysml.langium"
	@echo "  vscode-ext  Build the local VS Code extension (highlighting + LSP)"
	@echo "  vscode-ext-link  Symlink the extension into ~/.vscode/extensions"
	@echo "  all         Generate SVGs and format Markdown, then run check"
	@echo ""

## Install dependencies via pnpm (recursively across the workspace)
install:
	cd $(REPO_ROOT)/.tools && pnpm install

install-hook uninstall-hook:
	sh hook.sh $@

## Transpile SysML v2 sources to SVG (each SVG written next to its source)
sysml: $(SYSML_SVGS)

## Regenerate all SysML SVG diagrams
svgs: $(SYSML_SVGS)

# One grouped recipe keeps Make's output/prerequisite checks while allowing the
# CLI to rebuild only stale source/output pairs in a shared Node process.
$(SYSML_SVGS) &: $(SYSML_FILES) $(SYSML_TOOL_SRCS)
	node --experimental-strip-types $(REPO_ROOT)/.tools/sysml/cli.ts --batch --tools $(SYSML_BATCH_TOOL_ARGS) --pairs $(SYSML_BATCH_FILE_ARGS)

## Format Markdown files
fmt-md: $(NODE_BIN)/prettier
	$(NODE_BIN)/prettier --write "$(REPO_ROOT)/**/*.md"

## Lint Markdown files
lint-md: $(NODE_BIN)/markdownlint-cli2
	cd $(REPO_ROOT) && $(NODE_BIN)/markdownlint-cli2 --config .markdownlint.json "docs/**/*.md" "ct/**/*.md" "specs/**/*.md" "README.md" "AGENTS.md" "#docs/.next/**"

## Check language-example sections are complete and in the correct order
lint-langs:
	node --experimental-strip-types $(REPO_ROOT)/.tools/check-lang-order.ts

lint-structure:
	cd "$(REPO_ROOT)" && node --experimental-strip-types .tools/check-structure.ts

## Check Markdown formatting without writing (for CI)
check-md: $(NODE_BIN)/prettier
	$(NODE_BIN)/prettier --check "$(REPO_ROOT)/**/*.md"

## Format Markdown
fmt: fmt-md

## Validate source/output/link consistency, accessibility text, and diagram size
lint-diagrams:
	node --experimental-strip-types $(REPO_ROOT)/.tools/check-diagrams.ts $(REPO_ROOT)

## Run vitest snapshot tests against the SVG corpus
test:
	cd $(REPO_ROOT)/.tools && pnpm exec vitest run --update=none --no-cache

## Refresh SVG snapshots from current renderer output
test-update:
	cd $(REPO_ROOT)/.tools && pnpm exec vitest run -u

## Type-check all .tools/ TypeScript sources without emitting
typecheck:
	cd $(REPO_ROOT)/.tools && pnpm exec tsc --noEmit

## Regenerate the Langium parser from sysml.langium
langium-gen:
	cd $(REPO_ROOT)/.tools && pnpm exec langium generate

## Build the local VS Code extension (syntax highlighting + LSP server)
vscode-ext: langium-gen
	cd $(REPO_ROOT)/.tools && pnpm install --filter sysml-fp-local...
	mkdir -p $(REPO_ROOT)/.tools/vscode-sysml/syntaxes
	cp $(REPO_ROOT)/.tools/sysml/sysml.tmLanguage.json $(REPO_ROOT)/.tools/vscode-sysml/syntaxes/sysml.tmLanguage.json
	cd $(REPO_ROOT)/.tools/vscode-sysml && pnpm exec tsc -p .

## Symlink the built extension into the per-user extensions folder
vscode-ext-link: vscode-ext
	mkdir -p $$HOME/.vscode/extensions
	ln -sfn $(REPO_ROOT)/.tools/vscode-sysml $$HOME/.vscode/extensions/fp-local.sysml-fp-local-0.0.1
	@echo "  linked $$HOME/.vscode/extensions/fp-local.sysml-fp-local-0.0.1 -> $(REPO_ROOT)/.tools/vscode-sysml"
	@echo "  reload VS Code window to activate."

## Lint TypeScript sources with ESLint
lint:
	cd $(REPO_ROOT)/.tools && pnpm exec eslint .

## Lint and auto-fix TypeScript sources
lint-fix:
	cd $(REPO_ROOT)/.tools && pnpm exec eslint . --fix

## Run tests with V8 code coverage
coverage:
	cd $(REPO_ROOT)/.tools && pnpm exec vitest run --coverage

## Verify without regenerating outputs or updating snapshots
check: check-md lint-md lint-langs lint-structure lint-diagrams lint typecheck test

## Generate and format first, then validate the resulting files
all: svgs fmt
	$(MAKE) check

# Guard: remind to run install if node_modules is missing
$(NODE_BIN)/prettier $(NODE_BIN)/markdownlint-cli2:
	@echo "Dependencies not installed. Run: make -C .tools install"
	@exit 1
