import { ValueConverter } from "langium";

// Keep unrestricted name segments intact when interpreting qualified names and feature chains.
const tokens = (reference: string): string[] =>
  reference.match(/'(?:[^'\\]|\\.)*'|::|\.|[^'.:]+/gs) ?? [];

export const isQualified = (reference: string): boolean => tokens(reference).includes("::");

export const qualifiedSegments = (reference: string): string[] =>
  tokens(reference).filter(token => token !== "::");

export const featureChain = (reference: string): string[] =>
  reference.match(/(?:'(?:[^'\\]|\\.)*'|[^'.])+/gs) ?? [];

export const boundaryPortNodeId = (id: string): string => `port:${id}`;

export interface Endpoint {
  readonly node: string;
  readonly feature?: string;
  readonly remainder: readonly string[];
}

export const resolveEndpoint = (reference: string): Endpoint => {
  const [node = reference, feature, ...remainder] = featureChain(reference);
  return { node, feature, remainder };
};

export const displayName = (reference: string): string =>
  tokens(reference).map(token => token.startsWith("'") ? ValueConverter.convertString(token) : token).join("");

export const canonicalName = (token: string): string =>
  /^'[A-Za-z_]\w*'$/.test(token) ? token.slice(1, -1) : token;
