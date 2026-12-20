/**
 * SysML v2 (subset) parser built on Langium.
 *
 * The Langium-generated parser produces its own AST shape (see
 * `generated/ast.ts`).  This module wraps Langium's services, links the
 * generated AST, and adapts it to the `Model` type defined in `./model/ast.ts`.
 *
 * Public API:
 *   parse(src: string): Model
 */

import {
  CstUtils, EmptyFileSystem, inject, DefaultValueConverter,
  type CstNode, type GrammarAST, type ValueType,
} from "langium";
import { createDefaultCoreModule, createDefaultSharedCoreModule } from "langium";
import { readFileSync } from "node:fs";
import { SysmlGeneratedModule, SysmlGeneratedSharedModule } from "./generated/module.ts";
import type * as G from "./generated/ast.ts";
import type { Model } from "./types.ts";
import { canonicalName } from "./model/names.ts";
import { adaptPackage } from "./parser/adapters.ts";
import { linkModel } from "./parser/link.ts";
import { validatePresentation } from "./parser/presentation.ts";

// ── Langium services bootstrap ──────────────────────────────────────────────

/**
 * Custom value converter: keep STRING values exactly as the previous
 * hand-rolled parser did — strip the surrounding quotes and unescape `\"`,
 * but leave other escape sequences (`\n`, `\t`, …) as literal two-character
 * sequences.  This preserves the existing SVG snapshot output.
 */
class SysmlValueConverter extends DefaultValueConverter {
  protected override runConverter(
    rule: GrammarAST.AbstractRule,
    input: string,
    cstNode: CstNode,
  ): ValueType {
    if (rule.name === "STRING") {
      return input.slice(1, -1).replace(/\\"/g, '"');
    }
    if (["Name", "QualifiedName", "FeatureChain", "ImportPath", "IntegerLiteral"].includes(rule.name)) {
      return CstUtils.flattenCst(cstNode).filter(token => !token.hidden)
        .map(token => canonicalName(token.text)).join("");
    }
    return super.runConverter(rule, input, cstNode);
  }
}

function createSysmlParser() {
  const shared = inject(
    createDefaultSharedCoreModule(EmptyFileSystem),
    SysmlGeneratedSharedModule,
  );
  const Sysml = inject(
    createDefaultCoreModule({ shared }),
    SysmlGeneratedModule,
    { parser: { ValueConverter: () => new SysmlValueConverter() } },
  );
  shared.ServiceRegistry.register(Sysml);
  return Sysml.parser.LangiumParser;
}

const langiumParser = createSysmlParser();

// ── Public API ──────────────────────────────────────────────────────────────

function parseSyntax(src: string): G.Model {
  const result = langiumParser.parse<G.Model>(src);
  if (result.lexerErrors.length > 0) {
    const e = result.lexerErrors.at(0);
    if (!e) throw new Error("Lexer reported errors without an error detail");
    throw new Error(`Lexer error at ${e.line}:${e.column}: ${e.message}`);
  }
  if (result.parserErrors.length > 0) {
    const e = result.parserErrors.at(0);
    if (!e) throw new Error("Parser reported errors without an error detail");
    throw new Error(`Parse error: ${e.message} (token '${e.token.image}')`);
  }
  return result.value;
}

function loadFpLibrary(): G.Package {
  const { packages } = parseSyntax(readFileSync(new URL("./FpDiagram.sysml", import.meta.url), "utf8"));
  const library = packages.find(pkg => pkg.name === "FpDiagram");
  if (!library) throw new Error("Bundled FpDiagram.sysml does not declare package FpDiagram.");
  return library;
}

const fpLibrary = loadFpLibrary();

/**
 * Parse the local subset, link its references against the bundled FP library and standard-library
 * names, and adapt the linked packages. Selecting a diagram is a separate step: see `projectDiagram`.
 */
export function parse(src: string): Model {
  const model = parseSyntax(src);
  const { links } = linkModel(model.packages, fpLibrary);
  validatePresentation(model.packages, fpLibrary, links);
  return { packages: model.packages.map(pkg => adaptPackage(pkg, links)) };
}
