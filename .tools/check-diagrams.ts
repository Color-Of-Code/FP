#!/usr/bin/env node --experimental-strip-types

import fs from "node:fs";
import path from "node:path";
import { maskFencedCodeBlocks } from "./markdown-fences.ts";
import { findFiles } from "./sysml/test-utils/fixtures.ts";
import { graphErrors } from "./sysml/build/validate.ts";
import { E, lookup, pipe } from "./sysml/lib/fp.ts";
import type { ActivityDef, Model, PartDef } from "./sysml/model/ast.ts";
import { resolveDiagram } from "./sysml/model/resolve.ts";
import type { ActionResolutionContext } from "./sysml/model/resolve.ts";
import { parse } from "./sysml/parser.ts";

const NODE_BUDGET = 20;

interface MarkdownImage {
  alt: string;
  href: string;
  fileHref: string;
  line: number;
}

function parseImages(markdown: string): MarkdownImage[] {
  const imagePattern = /!\[((?:\\.|[^\\\]])*)\]\(([^)]+)\)/g;
  return [...markdown.matchAll(imagePattern)]
    .flatMap((match) => {
      const [alt, href] = match.slice(1);
      if (alt === undefined || href === undefined) return [];
      const originalHref = href.trim().replace(/^<|>$/g, "");
      const fileHref = originalHref.split(/[?#]/, 1)[0] ?? "";
      return [{
        alt: alt.replace(/\\(.)/g, "$1"),
        href: originalHref,
        fileHref,
        line: markdown.slice(0, match.index).split("\n").length,
      }];
    })
    .filter((image) => image.fileHref.toLowerCase().endsWith(".svg"));
}

function nodeCount(definition: ActivityDef | PartDef): number {
  return definition.kind === "activityDef"
    ? definition.actions.length + definition.objects.length + definition.decisions.length +
        definition.merges.length + definition.notes.length
    : definition.parts.length + definition.notes.length;
}

interface SourceLoadFailure {
  stage: "read" | "parse";
  cause: unknown;
}

type SourceStatus =
  | { kind: "parsed"; title: string | undefined }
  | { kind: "failed"; stage: SourceLoadFailure["stage"]; message: string };

interface SourceDiagnostics {
  errors: string[];
  sourceStatus: SourceStatus;
}

interface SourceAnalysis extends SourceDiagnostics {
  source: string;
  svg: string;
}

interface DiagramFiles {
  sysml: string[];
  svg: string[];
  markdown: string[];
}

function findDiagramFiles(docsRoot: string): DiagramFiles {
  const grouped = new Map<string, string[]>();
  for (const file of findFiles(docsRoot, [".sysml", ".svg", ".md"])) {
    const extension = path.extname(file);
    const files = grouped.get(extension);
    if (files) files.push(file);
    else grouped.set(extension, [file]);
  }
  return {
    sysml: grouped.get(".sysml") ?? [],
    svg: grouped.get(".svg") ?? [],
    markdown: grouped.get(".md") ?? [],
  };
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function readSource(source: string): E.Either<SourceLoadFailure, string> {
  return E.tryCatch(
    () => fs.readFileSync(source, "utf8"),
    (cause) => ({ stage: "read", cause }),
  );
}

const parseModel = (parseSource: typeof parse) =>
  (contents: string): E.Either<SourceLoadFailure, Model> =>
    E.tryCatch(
      () => parseSource(contents),
      (cause) => ({ stage: "parse", cause }),
    );

function checkTitle(title: string | undefined): string[] {
  return title ? [] : ["view documentation must provide a title"];
}

interface DefinitionCheck {
  definition: ActivityDef | PartDef | undefined;
  errors: string[];
  actionResolution?: ActionResolutionContext;
}

function checkDefinition(model: Model): DefinitionCheck {
  const match = resolveDiagram(model.packages).match;
  if (!match) {
    return {
      definition: undefined,
      errors: [
        model.diagram.render === undefined
          ? "no definition available to render"
          : `exposed definition '${model.diagram.render}' was not found`,
      ],
    };
  }
  const definition = match.definition;
  return {
    definition,
    errors: [],
    ...(definition.kind === "activityDef"
      ? { actionResolution: { packages: model.packages, localPackageName: match.pkg.name } }
      : {}),
  };
}

function checkNodeBudget(definition: ActivityDef | PartDef): string[] {
  const count = nodeCount(definition);
  return count > NODE_BUDGET
    ? [`${count} rendered nodes exceeds the budget of ${NODE_BUDGET}`]
    : [];
}

function analyzeParsedModel(relativeSource: string, model: Model): SourceDiagnostics {
  const title = model.diagram.title?.trim();
  const views = model.packages.flatMap((pkg) => pkg.views);
  if (views.length !== 1) {
    return {
      errors: [`${relativeSource}: expected exactly one view, found ${views.length}`],
      sourceStatus: { kind: "parsed", title },
    };
  }

  const { definition, errors: definitionErrors, actionResolution } = checkDefinition(model);
  const definitionRules = definition
    ? [...checkNodeBudget(definition), ...graphErrors(definition, actionResolution)]
    : [];
  const errors = [
    ...checkTitle(title),
    ...definitionErrors,
    ...definitionRules,
  ].map((error) => `${relativeSource}: ${error}`);
  return {
    errors,
    sourceStatus: { kind: "parsed", title },
  };
}

function analyzeSysmlSource(
  repoRoot: string,
  source: string,
  parseSource: typeof parse,
): SourceAnalysis {
  const relativeSource = path.relative(repoRoot, source);
  const svg = source.replace(/\.sysml$/, ".svg");
  const missingSvg = fs.existsSync(svg) ? [] : [`${relativeSource}: missing sibling SVG`];

  const reportLoadFailure = ({ stage, cause }: SourceLoadFailure): SourceDiagnostics => {
    const message = errorMessage(cause);
    return {
      errors: [`${relativeSource}: failed to ${stage} SysML source: ${message}`],
      sourceStatus: { kind: "failed", stage, message },
    };
  };
  const analyzeModel = (model: Model) => analyzeParsedModel(relativeSource, model);

  const { errors, sourceStatus } = pipe(
    readSource(source),
    E.flatMap(parseModel(parseSource)),
    E.match(reportLoadFailure, analyzeModel),
  );
  return { source, svg, errors: [...missingSvg, ...errors], sourceStatus };
}

interface ImageContext {
  location: string;
  imagePath: string;
  relativeImage: string;
}

interface ResolvedImage {
  imagePath: string;
  analysis: SourceAnalysis;
}

function imageContext(
  repoRoot: string,
  markdown: string,
  image: MarkdownImage,
): ImageContext {
  const relativeMarkdown = path.relative(repoRoot, markdown);
  const imagePath = path.resolve(path.dirname(markdown), image.fileHref);
  const relativeImage = path.relative(repoRoot, imagePath);
  return {
    location: `${relativeMarkdown}:${image.line}`,
    imagePath,
    relativeImage,
  };
}

function resolveImage(
  context: ImageContext,
  image: MarkdownImage,
  sourceBySvg: ReadonlyMap<string, SourceAnalysis>,
): E.Either<string, ResolvedImage> {
  if (!fs.existsSync(context.imagePath)) {
    return E.left(`${context.location}: referenced SVG does not exist: ${image.href}`);
  }
  return pipe(
    lookup(sourceBySvg)(context.imagePath),
    E.fromOption(() =>
      `${context.location}: SVG has no sibling .sysml source: ${context.relativeImage}`),
    E.map((analysis) => ({ imagePath: context.imagePath, analysis })),
  );
}

function checkAlt(
  repoRoot: string,
  context: ImageContext,
  image: MarkdownImage,
  resolved: E.Either<string, ResolvedImage>,
): string[] {
  const titleErrors = pipe(
    resolved,
    E.match(
      () => [],
      ({ analysis }) => {
        if (analysis.sourceStatus.kind === "failed") return [];
        const { title } = analysis.sourceStatus;
        return title && image.alt.trim() !== title
          ? [
              `${context.location}: alt text must match view documentation in ${path.relative(repoRoot, analysis.source)}`,
            ]
          : [];
      },
    ),
  );
  return [
    ...(!image.alt.trim()
      ? [`${context.location}: SVG image alt text must not be empty`]
      : []),
    ...titleErrors,
  ];
}

function checkMarkdownImage(
  repoRoot: string,
  markdown: string,
  image: MarkdownImage,
  sourceBySvg: ReadonlyMap<string, SourceAnalysis>,
): { errors: string[]; referencedSvg?: string } {
  const context = imageContext(repoRoot, markdown, image);
  const resolved = resolveImage(context, image, sourceBySvg);
  const resolutionErrors = pipe(
    resolved,
    E.match(
      (error) => [error],
      ({ analysis }) => analysis.sourceStatus.kind === "failed"
        ? [
            `${context.location}: failed to ${analysis.sourceStatus.stage} source: ${analysis.sourceStatus.message}`,
          ]
        : [],
    ),
  );
  const referencedSvg = pipe(
    resolved,
    E.match(
      () => undefined,
      ({ imagePath }) => imagePath,
    ),
  );
  return {
    errors: [...checkAlt(repoRoot, context, image, resolved), ...resolutionErrors],
    ...(referencedSvg === undefined ? {} : { referencedSvg }),
  };
}

function checkDiagramFiles(
  repoRoot: string,
  { sysml, svg, markdown }: DiagramFiles,
  parseSource: typeof parse,
): string[] {
  const analyses = sysml.map((source) => analyzeSysmlSource(repoRoot, source, parseSource));
  const sourceBySvg = new Map(analyses.map((analysis) => [analysis.svg, analysis]));
  const markdownResults = markdown.flatMap((file) => {
    const contents = fs.readFileSync(file, "utf8");
    return parseImages(maskFencedCodeBlocks(contents)).map((image) =>
      checkMarkdownImage(repoRoot, file, image, sourceBySvg),
    );
  });
  const referencedSvgs = new Set(
    markdownResults.flatMap((result) => (result.referencedSvg ? [result.referencedSvg] : [])),
  );
  const svgErrors = svg.flatMap((file) => {
    const relativeSvg = path.relative(repoRoot, file);
    return [
      ...(!sourceBySvg.has(file) ? [`${relativeSvg}: orphan SVG has no source`] : []),
      ...(!referencedSvgs.has(file)
        ? [`${relativeSvg}: orphan SVG is not embedded in Markdown`]
        : []),
    ];
  });
  return [
    ...analyses.flatMap((analysis) => analysis.errors),
    ...markdownResults.flatMap((result) => result.errors),
    ...svgErrors,
  ];
}

export function checkDiagrams(repoRoot: string, parseSource: typeof parse = parse): string[] {
  return checkDiagramFiles(repoRoot, findDiagramFiles(path.join(repoRoot, "docs")), parseSource);
}

const isCli = process.argv[1]?.endsWith("check-diagrams.ts") ?? false;
if (isCli) {
  const repoRoot = path.resolve(process.argv[2] ?? path.join(import.meta.dirname, ".."));
  const files = findDiagramFiles(path.join(repoRoot, "docs"));
  const errors = checkDiagramFiles(repoRoot, files, parse);

  if (errors.length > 0) {
    console.error(`Diagram lint failed with ${errors.length} error(s):`);
    errors.forEach((error) => {
      console.error(`  ${error}`);
    });
    process.exitCode = 1;
  } else {
    console.log(
      `Diagram lint passed: ${files.sysml.length} SysML sources, ${files.svg.length} SVGs, node budget ${NODE_BUDGET}.`,
    );
  }
}
