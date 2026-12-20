import { AstUtils } from "langium";
import * as G from "../generated/ast.ts";
import type { Links } from "./link.ts";

const STRING_TYPE = "ScalarValues::String";
const RENDERING_TYPE = "Views::GraphicalRendering";

function validateLibraryTypes(library: G.Package, links: Links): void {
  library.members.filter(G.isRenderingUsage).forEach(rendering => {
    if (links.get(rendering)?.qualifiedName !== RENDERING_TYPE) {
      throw new Error(`Rendering usage '${library.name}::${rendering.name}' must be typed by ${RENDERING_TYPE}.`);
    }
  });
}

function validateAttributeTypes(pkg: G.Package, links: Links): void {
  pkg.members.filter(G.isMetadataDef).forEach(definition => {
    definition.attributes.forEach(attribute => {
      if (links.get(attribute)?.qualifiedName !== STRING_TYPE) {
        throw new Error(
          `Unsupported metadata attribute type '${attribute.type}' for '${pkg.name}::${definition.name}.${attribute.name}'; expected ${STRING_TYPE}.`,
        );
      }
    });
  });
}

/** Check that FP presentation metadata targets the library definitions its owner supports. */
export function validatePresentation(packages: readonly G.Package[], bundledLibrary: G.Package, links: Links): void {
  const library = packages.find(pkg => pkg.name === bundledLibrary.name) ?? bundledLibrary;
  validateLibraryTypes(library, links);
  [...new Set([...packages, library])].forEach(pkg => {
    validateAttributeTypes(pkg, links);
    AstUtils.streamAllContents(pkg).filter(G.isMetadataUsage)
      .forEach(usage => {
        validateMetadata(library, links, usage);
      });
  });
}

function validateMetadata(library: G.Package, links: Links, usage: G.MetadataUsage): void {
  const owner = usage.$container;
  const isEdge = G.isFlowUsage(owner) || G.isConnectionUsage(owner) || G.isSuccessionUsage(owner);
  const expected = G.isViewUsage(owner) ? "FpViewPresentation"
    : isEdge ? "FpEdgePresentation" : "FpNodePresentation";
  const target = library.members.filter(G.isMetadataDef).find(member => member.name === expected);
  if (!target || links.get(usage)?.qualifiedName !== `${library.name}::${expected}`) {
    throw new Error(`Invalid presentation metadata '${usage.name}'; expected a reference to '${library.name}::${expected}'.`);
  }
  if (G.isActionDef(owner) || G.isPartDef(owner)) {
    if (usage.target === undefined) {
      throw new Error(`Presentation metadata in '${owner.name}' requires an 'about' comment target.`);
    }
    const targets = owner.members.filter(member => "id" in member && member.id === usage.target);
    if (targets.length !== 1 || !G.isCommentUsage(targets[0])) {
      throw new Error(`Presentation metadata target '${usage.target}' must resolve to exactly one comment in '${owner.name}'.`);
    }
  } else if (usage.target !== undefined) {
    throw new Error("An 'about' presentation target is only supported for comments in an action or part definition.");
  }
  usage.fields.forEach(({ key }) => {
    if (!target.attributes.some(attribute => attribute.name === key)) {
      throw new Error(`Unknown presentation field '${expected}.${key}'.`);
    }
  });
}
