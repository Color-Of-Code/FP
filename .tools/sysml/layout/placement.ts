import { indexBy, sortBy } from "../lib/fp.ts";
import { anchor } from "../lib/geometry.ts";
import { pinCenter } from "./pin-geometry.ts";
import { countRouteCrossings } from "./routing.ts";
import {
  isBlock,
  isObjectFlow,
  defaultPinSide,
  PIN_PIN,
  PIN_SZ,
  type GEdge,
  type GNode,
  type LayoutDirection,
} from "../types.ts";
import { objectFlowsAt, type LayoutContext } from "./context.ts";
import { runElk } from "./elk.ts";
import type { PlacementCandidate } from "./types.ts";

const COLUMN_ALIGNMENT_WIDTH_ALLOWANCE = 0.5;
const HOF_INPUT_COLUMN_TOLERANCE = 0.5;
const HOF_OUTPUT_ROW_TOLERANCE = 0.5;

interface PlacementProposal {
  nodes: readonly GNode[];
  widths: ReadonlyMap<string, number>;
}

export interface PlacementAttempt extends PlacementProposal {
  result: PlacementCandidate;
}

export function keepBaselineUnlessAccepted(
  baseline: PlacementAttempt,
  candidate: PlacementAttempt | undefined,
  accepts: (baseline: PlacementAttempt, candidate: PlacementAttempt) => boolean,
): PlacementAttempt {
  return candidate && accepts(baseline, candidate) ? candidate : baseline;
}

export function withinWidthAllowance(baseline: PlacementAttempt, candidate: PlacementAttempt): boolean {
  return (candidate.result.width ?? 0) <= (baseline.result.width ?? 0) + COLUMN_ALIGNMENT_WIDTH_ALLOWANCE;
}

export function reducesRouteCrossings(baseline: PlacementAttempt, candidate: PlacementAttempt): boolean {
  return countRouteCrossings(candidate.result.routedEdges) <
    countRouteCrossings(baseline.result.routedEdges);
}

const uniqueFeed = <T>(feeds: readonly T[]): T | undefined =>
  feeds.length === 1 ? feeds[0] : undefined;

/** Propose fitting a standalone higher-order call to its two input rows. */
export function higherOrderProposal(baseline: PlacementAttempt, edges: readonly GEdge[], ctx: LayoutContext) {
  const { positioned, routedEdges } = baseline.result;
  if (ctx.rankdir !== "LR" || ctx.useLanes || positioned.length !== 4 || edges.length !== 3
    || !routedEdges.some(wire => wire.path.length > 2)) return undefined;
  const action = positioned.find(n => n.kind === "action");
  if (action?.inPins.length !== 2 || action.outPins.length !== 1) return undefined;
  const byId = indexBy(positioned, n => n.id);
  const sources = action.inPins.flatMap(pin => {
    const edge = edges.find(e => isObjectFlow(e) && e.to === action.id && e.dstPin === pin);
    const source = edge && byId.get(edge.from);
    return source?.kind === "object" && !source.boundaryPort ? [{ pin, source }] : [];
  });
  const [upper, lower] = sortBy(sources, ({ source }) => source.y);
  const output = edges.find(e => isObjectFlow(e) && e.from === action.id && e.srcPin === action.outPins[0]);
  const sink = output && byId.get(output.to);
  if (!upper || !lower || upper.source.isHof === lower.source.isHof
    || Math.abs(upper.source.x - lower.source.x) > HOF_INPUT_COLUMN_TOLERANCE
    || sink?.kind !== "object" || sink.boundaryPort
    || sink.id === upper.source.id || sink.id === lower.source.id) return undefined;
  const pinGap = lower.source.y - upper.source.y - PIN_SZ;
  if (pinGap <= PIN_PIN) return undefined;
  const nodes = baseline.nodes.map(n => n.id === action.id
    ? { ...n, pinGap, inPins: [upper.pin, lower.pin] } : n);
  return { nodes, widths: baseline.widths, actionId: action.id, sinkId: sink.id };
}

export function acceptsHigherOrderPlacement(
  proposal: { actionId: string; sinkId: string },
  { result }: PlacementAttempt,
): boolean {
  const { actionId, sinkId } = proposal;
  const drawn = result.positioned.find(n => n.id === actionId);
  const placedSink = result.positioned.find(n => n.id === sinkId);
  const straight = result.routedEdges.length === 3 && result.routedEdges.every(({ path }) =>
    path.length === 2 && path[0]?.[1] === path[1]?.[1]);
  return !!drawn && !!placedSink && straight && Math.abs(drawn.y - placedSink.y) < HOF_OUTPUT_ROW_TOLERANCE;
}

export function parallelActionLayout(nodes: readonly GNode[], ctx: LayoutContext) {
  const byId = indexBy(nodes, n => n.id);
  const branches = nodes.flatMap(node => {
    if (node.kind !== "action" || node.inPins.length === 0) return [];
    const incoming = ctx.incomingEdges.get(node.id) ?? [];
    const objectIncoming = objectFlowsAt(ctx.incomingEdges, node.id);
    const inputs = node.inPins.flatMap(pin => {
      const feed = uniqueFeed(objectIncoming.filter(edge => edge.dstPin === pin));
      const source = feed && byId.get(feed.from);
      return source?.kind === "object" && !ctx.incomingEdges.has(source.id)
        && node.pinPlacements?.in[pin]?.side === "LEFT" ? [{ pin, source }] : [];
    });
    return inputs.length === node.inPins.length && incoming.length === inputs.length
      ? [{ node, inputs, sources: new Set(inputs.map(input => input.source.id)) }] : [];
  });
  return branches.flatMap(({ node, inputs, sources }) => {
    const peers = branches.filter(peer => peer.node.id !== node.id
      && Math.abs(peer.node.x - node.x) < (peer.node.w + node.w) / 2
      && sources.intersection(peer.sources).size
        >= Math.min(2, sources.size, peer.sources.size));
    if (peers.length === 0) return [];
    const width = Math.max(node.w, ...peers.map(peer => peer.node.w));
    const inPins = sortBy(inputs, input => input.source.y).map(input => input.pin);
    return [{ id: node.id, inPins, width, changed: width > node.w || inPins.some((pin, i) => pin !== node.inPins[i]) }];
  });
}

/** Give blocks of the same class that share a column the column's widest width. */
export function columnWidths(nodes: readonly GNode[]): ReadonlyMap<string, number> {
  const blocks = nodes.filter(n => isBlock(n) && !n.boundaryPort);
  const classOf = (n: GNode) => `${n.kind}:${n.isHof}`;
  return new Map(blocks.flatMap(node => {
    const column = blocks.filter(other => classOf(other) === classOf(node)
      && Math.abs(other.x - node.x) < Math.min(other.w, node.w) / 2);
    const width = Math.max(...column.map(other => other.w));
    return column.length > 1 && width > node.w ? [[node.id, width] as const] : [];
  }));
}

function changedPinOrder(
  pins: readonly string[],
  positionOf: (pin: string) => number | undefined,
): string[] | undefined {
  const positions = pins.flatMap(pin => {
    const position = positionOf(pin);
    return position === undefined ? [] : [{ pin, position }];
  });
  if (positions.length !== pins.length) return undefined;
  const ordered = sortBy(positions, value => value.position).map(value => value.pin);
  return ordered.some((pin, index) => pin !== pins[index]) ? ordered : undefined;
}

function collectPinOrders(
  nodes: readonly GNode[],
  pinsOf: (node: GNode) => readonly string[],
  positionOf: (node: GNode) => ((pin: string) => number | undefined) | undefined,
): ReadonlyMap<string, string[]> {
  return new Map(nodes.flatMap(node => {
    const pins = pinsOf(node);
    const position = pins.length >= 2 ? positionOf(node) : undefined;
    const order = position && changedPinOrder(pins, position);
    return order ? [[node.id, order] as const] : [];
  }));
}

export function outputOrders(nodes: readonly GNode[], ctx: LayoutContext): ReadonlyMap<string, string[]> {
  const byId = indexBy(nodes, n => n.id);
  return collectPinOrders(nodes, node => node.outPins, node => {
    const outgoing = objectFlowsAt(ctx.outgoingEdges, node.id);
    return (pin: string): number | undefined => {
      if (node.pinPlacements?.out[pin]?.side !== "RIGHT") return undefined;
      const feed = uniqueFeed(outgoing.filter(edge => edge.srcPin === pin));
      const target = feed && byId.get(feed.to);
      if (!target || target.x <= node.x || feed.dstPin === undefined) return undefined;
      const input = target.pinPlacements?.in[feed.dstPin];
      return input?.side === "LEFT" ? pinCenter(target, input)[1] : undefined;
    };
  });
}

export function inputOrders(
  nodes: readonly GNode[],
  ctx: LayoutContext,
  rankdir: LayoutDirection,
): ReadonlyMap<string, string[]> {
  const byId = indexBy(nodes, n => n.id);
  const horizontal = rankdir === "LR";
  const forward = horizontal ? "x" : "y";
  const across = horizontal ? "y" : "x";
  const inputSide = defaultPinSide("in", rankdir);
  const outputSide = defaultPinSide("out", rankdir);
  return collectPinOrders(nodes, node => node.inPins, node => {
    const incoming = objectFlowsAt(ctx.incomingEdges, node.id);
    if (incoming.length !== node.inPins.length) return undefined;
    return (pin: string): number | undefined => {
      if (node.pinPlacements?.in[pin]?.side !== inputSide) return undefined;
      const edge = uniqueFeed(incoming.filter(edge => edge.dstPin === pin));
      const source = edge && byId.get(edge.from);
      if (!source || source[forward] >= node[forward]) return undefined;
      const sourcePin = edge.srcPin === undefined ? undefined : source.pinPlacements?.out[edge.srcPin];
      if (source.kind === "action" && sourcePin?.side !== outputSide) return undefined;
      return sourcePin
        ? anchor(source, outputSide, sourcePin.offset)[horizontal ? 1 : 0]
        : source[across];
    };
  });
}

function prepareBaselinePins(
  sizedNodes: readonly GNode[],
  positioned: readonly GNode[],
  ctx: LayoutContext,
  orderIbdPins: boolean,
) {
  const parallel = ctx.rankdir === "LR" ? parallelActionLayout(positioned, ctx) : [];
  const branches = indexBy(parallel, branch => branch.id);
  const outputs = orderIbdPins ? outputOrders(positioned, ctx) : new Map<string, string[]>();
  const nodes = sizedNodes.map(node => ({
    ...node,
    inPins: branches.get(node.id)?.inPins ?? node.inPins,
    outPins: outputs.get(node.id) ?? node.outPins,
  }));
  return {
    proposal: { nodes, widths: new Map(parallel.map(branch => [branch.id, branch.width] as const)) },
    needsRelayout: outputs.size > 0 || parallel.some(branch => branch.changed),
    parallelActions: new Set(branches.keys()),
  };
}

function proposeColumnAlignment(
  baseline: PlacementAttempt,
  initialNodes: readonly GNode[],
): PlacementProposal | undefined {
  const columns = columnWidths(initialNodes);
  if (columns.size === 0) return undefined;

  const widths = new Map([
    ...baseline.widths,
    ...Array.from(columns, ([id, width]) => [id, Math.max(width, baseline.widths.get(id) ?? 0)] as const),
  ]);
  const nodes = baseline.nodes.map(node => {
    const width = columns.get(node.id);
    return node.kind === "object" && width !== undefined ? { ...node, w: width } : node;
  });
  return { nodes, widths };
}

function proposeInputOrder(baseline: PlacementAttempt, ctx: LayoutContext): PlacementProposal | undefined {
  const orders = inputOrders(baseline.result.positioned, ctx, ctx.rankdir);
  if (orders.size === 0) return undefined;
  return {
    nodes: baseline.nodes.map(node => ({ ...node, inPins: orders.get(node.id) ?? node.inPins })),
    widths: baseline.widths,
  };
}

/** Establish baseline pin orders, then keep only improvements from optional ELK retries. */
export async function optimizePlacement(
  sizedNodes: readonly GNode[],
  edges: readonly GEdge[],
  ctx: LayoutContext,
) {
  const initial = await runElk(sizedNodes, edges, ctx);
  if (ctx.useLanes) return { ...initial, parallelActions: new Set<string>() };

  const place = async (proposal: PlacementProposal): Promise<PlacementAttempt> => ({
    ...proposal,
    result: await runElk(proposal.nodes, edges, ctx, proposal.widths),
  });
  const tryPlacement = async (
    baseline: PlacementAttempt,
    proposal: PlacementProposal | undefined,
    accepts: (baseline: PlacementAttempt, candidate: PlacementAttempt) => boolean,
  ): Promise<PlacementAttempt> => proposal
    ? keepBaselineUnlessAccepted(baseline, await place(proposal), accepts)
    : baseline;

  const horizontal = ctx.rankdir === "LR";
  const orderIbdPins = horizontal && sizedNodes.some(node => node.boundaryPort);
  const { proposal, needsRelayout, parallelActions } =
    prepareBaselinePins(sizedNodes, initial.positioned, ctx, orderIbdPins);
  const baseline = needsRelayout ? await place(proposal) : { ...proposal, result: initial };

  const columns = horizontal ? proposeColumnAlignment(baseline, initial.positioned) : undefined;
  const aligned = await tryPlacement(baseline, columns, withinWidthAllowance);

  const inputs = orderIbdPins || !horizontal ? proposeInputOrder(aligned, ctx) : undefined;
  const reordered = await tryPlacement(aligned, inputs, reducesRouteCrossings);

  const higherOrder = higherOrderProposal(reordered, edges, ctx);
  const fitted = higherOrder
    ? await tryPlacement(reordered, higherOrder, (_, candidate) => acceptsHigherOrderPlacement(higherOrder, candidate))
    : reordered;
  return { ...fitted.result, parallelActions };
}
