#!/usr/bin/env node --experimental-strip-types

import fs from "node:fs";
import path from "node:path";
import { maskFencedCodeBlocks } from "./markdown-fences.ts";
import { findFiles } from "./sysml/test-utils/fixtures.ts";
import { graphErrors } from "./sysml/build/validate.ts";
import { E, groupBy, lookup, pipe } from "./sysml/lib/fp.ts";
import type { Model } from "./sysml/model/ast.ts";
import { projectDiagram, type Projection } from "./sysml/model/project.ts";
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

function nodeCount(projection: Projection): number {
  if (projection.type === "ibd") return projection.definition.parts.length + projection.definition.notes.length;
  const { body } = projection.definition;
  return body.actions.length + body.items.length + body.decisions.length + body.merges.length + body.notes.length;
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
  const grouped = groupBy(findFiles(docsRoot, [".sysml", ".svg", ".md"]), path.extname);
  return {
    sysml: grouped[".sysml"] ?? [],
    svg: grouped[".svg"] ?? [],
    markdown: grouped[".md"] ?? [],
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

function checkNodeBudget(projection: Projection): string[] {
  const count = nodeCount(projection);
  return count > NODE_BUDGET
    ? [`${count} rendered nodes exceeds the budget of ${NODE_BUDGET}`]
    : [];
}

function analyzeParsedModel(relativeSource: string, model: Model): SourceDiagnostics {
  const views = model.packages.flatMap((pkg) => pkg.views);
  const title = views.length === 1 ? views[0]?.title?.trim() : undefined;
  const errors = [
    ...(views.length === 1 ? checkTitle(title) : []),
    ...pipe(
      projectDiagram(model),
      E.match(
        error => [error],
        projection => [
          ...checkNodeBudget(projection),
          ...graphErrors(projection.definition, model.packages),
        ],
      ),
    ),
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

function checkMarkdownImage(
  repoRoot: string,
  markdown: string,
  image: MarkdownImage,
  sourceBySvg: ReadonlyMap<string, SourceAnalysis>,
): { errors: string[]; referencedSvg?: string } {
  const context = imageContext(repoRoot, markdown, image);
  const resolved = resolveImage(context, image, sourceBySvg);
  const altErrors = image.alt.trim()
    ? []
    : [`${context.location}: SVG image alt text must not be empty`];
  return pipe(
    resolved,
    E.match(
      (error) => ({ errors: [...altErrors, error] }),
      ({ imagePath, analysis }) => {
        const sourceErrors = analysis.sourceStatus.kind === "failed"
          ? [
            `${context.location}: failed to ${analysis.sourceStatus.stage} source: ${analysis.sourceStatus.message}`,
          ]
          : analysis.sourceStatus.title && image.alt.trim() !== analysis.sourceStatus.title
          ? [
            `${context.location}: alt text must match view documentation in ${path.relative(repoRoot, analysis.source)}`,
          ]
          : [];
        return {
          errors: [...altErrors, ...sourceErrors],
          referencedSvg: imagePath,
        };
      },
    ),
  );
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
