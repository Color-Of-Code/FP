import { indexBy, O, RA, pipe, sortBy } from "../lib/fp.ts";
import { defaultPinSide } from "./pin-geometry.ts";
import { countRouteCrossings } from "./routing.ts";
import {
  isBlock,
  isObjectFlow,
  PIN_PIN,
  PIN_SZ,
  type GEdge,
  type GNode,
  type ObjectFlowEdge,
} from "../types.ts";
import type { LayoutContext } from "./context.ts";
import { runElk } from "./elk.ts";
import type { PlacementCandidate } from "./types.ts";

export interface PlacementAttempt {
  nodes: readonly GNode[];
  widths: ReadonlyMap<string, number>;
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
  return (candidate.result.width ?? 0) <= (baseline.result.width ?? 0) + 0.5;
}

export function reducesRouteCrossings(baseline: PlacementAttempt, candidate: PlacementAttempt): boolean {
  return countRouteCrossings(candidate.result.routedEdges) <
    countRouteCrossings(baseline.result.routedEdges);
}

interface FlowLookups {
  allIncoming: ReadonlyMap<string, readonly GEdge[]>;
  objectIncoming: ReadonlyMap<string, readonly ObjectFlowEdge[]>;
  objectOutgoing: ReadonlyMap<string, readonly ObjectFlowEdge[]>;
}

export function indexFlows(edges: readonly GEdge[]): FlowLookups {
  const objectFlows = edges.filter(isObjectFlow);
  return {
    allIncoming: Map.groupBy(edges, edge => edge.to),
    objectIncoming: Map.groupBy(objectFlows, edge => edge.to),
    objectOutgoing: Map.groupBy(objectFlows, edge => edge.from),
  };
}

function uniqueFeed<T>(feeds: readonly T[]): O.Option<T> {
  const [feed] = feeds;
  return feeds.length === 1 && feed !== undefined ? O.some(feed) : O.none;
}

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
    || Math.abs(upper.source.x - lower.source.x) > 0.5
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
  return !!drawn && !!placedSink && straight && Math.abs(drawn.y - placedSink.y) < 0.5;
}

export function parallelActionLayout(nodes: readonly GNode[], edges: readonly GEdge[], flows: FlowLookups) {
  const byId = indexBy(nodes, n => n.id);
  const targets = new Set(edges.map(e => e.to));
  const branches = nodes.flatMap(node => {
    if (node.kind !== "action" || node.inPins.length === 0) return [];
    const incoming = flows.allIncoming.get(node.id) ?? [];
    const objectIncoming = flows.objectIncoming.get(node.id) ?? [];
    const inputs = pipe(
      node.inPins,
      RA.traverse(O.Applicative)(pin =>
        pipe(
          uniqueFeed(objectIncoming.filter(edge => edge.dstPin === pin)),
          O.chain(feed => O.fromNullable(byId.get(feed.from))),
          O.chain(source => {
            if (
              source.kind !== "object" ||
              targets.has(source.id) ||
              node.pinBoxes?.in[pin]?.side !== "LEFT"
            ) return O.none;
            return O.some({ pin, source });
          }),
        ),
      ),
    );
    return pipe(
      inputs,
      O.match(
        () => [],
        validInputs => incoming.length === validInputs.length
          ? [{ node, inputs: validInputs, sources: new Set(validInputs.map(input => input.source.id)) }]
          : [],
      ),
    );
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
  positionOf: (pin: string) => O.Option<number>,
): O.Option<string[]> {
  const positions = pipe(
    pins,
    RA.traverse(O.Applicative)((pin) =>
      pipe(positionOf(pin), O.map(position => ({ pin, position }))),
    ),
  );
  return pipe(
    positions,
    O.map(values => sortBy(values, value => value.position).map(value => value.pin)),
    O.filter(ordered => ordered.some((pin, index) => pin !== pins[index])),
  );
}

function collectPinOrders(
  nodes: readonly GNode[],
  pinsOf: (node: GNode) => readonly string[],
  positionOf: (node: GNode) => ((pin: string) => O.Option<number>) | undefined,
): ReadonlyMap<string, string[]> {
  return new Map(nodes.flatMap(node => {
    const pins = pinsOf(node);
    const position = pins.length >= 2 ? positionOf(node) : undefined;
    return position
      ? pipe(changedPinOrder(pins, position), O.map(order => [node.id, order] as const), RA.fromOption)
      : [];
  }));
}

export function outputOrders(nodes: readonly GNode[], flows: FlowLookups): ReadonlyMap<string, string[]> {
  const byId = indexBy(nodes, n => n.id);
  return collectPinOrders(nodes, node => node.outPins, node => {
    const outgoing = flows.objectOutgoing.get(node.id) ?? [];
    return (pin: string): O.Option<number> => {
      if (node.pinBoxes?.out[pin]?.side !== "RIGHT") return O.none;
      return pipe(
        uniqueFeed(outgoing.filter(edge => edge.srcPin === pin)),
        O.chain(feed => {
          const target = byId.get(feed.to);
          if (!target || target.x <= node.x || feed.dstPin === undefined) return O.none;
          const input = target.pinBoxes?.in[feed.dstPin];
          return input?.side === "LEFT"
            ? O.some(target.y - target.h / 2 + input.y + PIN_SZ / 2)
            : O.none;
        }),
      );
    };
  });
}

export function inputOrders(
  nodes: readonly GNode[],
  flows: FlowLookups,
  rankdir: "LR" | "TB",
): ReadonlyMap<string, string[]> {
  const byId = indexBy(nodes, n => n.id);
  const horizontal = rankdir === "LR";
  const forward = horizontal ? "x" : "y";
  const across = horizontal ? "y" : "x";
  const size = horizontal ? "h" : "w";
  const inputSide = defaultPinSide("in", rankdir);
  const outputSide = defaultPinSide("out", rankdir);
  return collectPinOrders(nodes, node => node.inPins, node => {
    const incoming = flows.objectIncoming.get(node.id) ?? [];
    if (incoming.length !== node.inPins.length) return undefined;
    return (pin: string): O.Option<number> => {
      if (node.pinBoxes?.in[pin]?.side !== inputSide) return O.none;
      return pipe(
        uniqueFeed(incoming.filter(edge => edge.dstPin === pin)),
        O.chain(edge => {
          const source = byId.get(edge.from);
          if (!source || source[forward] >= node[forward]) return O.none;
          const sourcePin = edge.srcPin === undefined ? undefined : source.pinBoxes?.out[edge.srcPin];
          if (source.kind === "action" && sourcePin?.side !== outputSide) return O.none;
          const position = sourcePin
            ? source[across] - source[size] / 2 + sourcePin[across] + PIN_SZ / 2
            : source[across];
          return O.some(position);
        }),
      );
    };
  });
}

/** Try pin orders and column widths based on the first ELK placement. */
export async function optimizePlacement(
  sizedNodes: readonly GNode[],
  edges: readonly GEdge[],
  ctx: LayoutContext,
) {
  const first = await runElk(sizedNodes, edges, ctx);
  if (ctx.useLanes) return { ...first, parallelActions: new Set<string>() };

  const tryPlacement = async (
    baseline: PlacementAttempt,
    proposal: Omit<PlacementAttempt, "result"> | undefined,
    accepts: (baseline: PlacementAttempt, candidate: PlacementAttempt) => boolean,
  ): Promise<PlacementAttempt> => {
    if (!proposal) return baseline;
    const result = await runElk(proposal.nodes, edges, ctx, proposal.widths);
    return keepBaselineUnlessAccepted(baseline, { ...proposal, result }, accepts);
  };

  const { rankdir } = ctx;
  const flows = indexFlows(edges);
  const parallel = rankdir === "LR"
    ? parallelActionLayout(first.positioned, edges, flows)
    : [];
  const byId = indexBy(parallel, branch => branch.id);
  const canOrderIbdPins = rankdir === "LR" && sizedNodes.some(n => n.boundaryPort);
  const outputs = canOrderIbdPins
    ? outputOrders(first.positioned, flows)
    : new Map<string, string[]>();
  const orderedNodes = sizedNodes.map(n => ({
    ...n, inPins: byId.get(n.id)?.inPins ?? n.inPins, outPins: outputs.get(n.id) ?? n.outPins,
  }));
  const parallelWidths = new Map(parallel.map(branch => [branch.id, branch.width] as const));
  const unaligned = {
    nodes: orderedNodes,
    widths: parallelWidths,
    result: outputs.size > 0 || parallel.some(branch => branch.changed)
      ? await runElk(orderedNodes, edges, ctx, parallelWidths) : first,
  };
  const columns = rankdir === "LR" ? columnWidths(first.positioned) : new Map<string, number>();
  const widths = new Map([
    ...parallelWidths,
    ...[...columns].map(([id, width]) => [id, Math.max(width, parallelWidths.get(id) ?? 0)] as const),
  ]);
  const widened = orderedNodes.map(n => n.kind === "object" && columns.has(n.id) ? { ...n, w: columns.get(n.id) ?? n.w } : n);
  const alignedProposal = columns.size > 0 ? { nodes: widened, widths } : undefined;
  const baseline = await tryPlacement(unaligned, alignedProposal, withinWidthAllowance);
  const inputs = canOrderIbdPins || rankdir === "TB"
    ? inputOrders(baseline.result.positioned, flows, rankdir)
    : new Map<string, string[]>();
  const reorderedProposal = inputs.size > 0
    ? {
      nodes: baseline.nodes.map(n => ({ ...n, inPins: inputs.get(n.id) ?? n.inPins })),
      widths: baseline.widths,
    }
    : undefined;
  const chosen = await tryPlacement(baseline, reorderedProposal, reducesRouteCrossings);
  const higherOrder = higherOrderProposal(chosen, edges, ctx);
  const aligned = higherOrder
    ? await tryPlacement(chosen, higherOrder, (_, candidate) => acceptsHigherOrderPlacement(higherOrder, candidate))
    : chosen;
  return { ...aligned.result, parallelActions: new Set(byId.keys()) };
}
