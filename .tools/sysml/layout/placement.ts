import { groupBy, indexBy, O, RA, pipe, requireAt, sortBy } from "../lib/fp.ts";
import { defaultPinSide } from "./pin-geometry.ts";
import { pathClearsBoxes } from "./routing.ts";
import {
  isBlock,
  isObjectFlow,
  PIN_SZ,
  type GEdge,
  type GNode,
  type ObjectFlowEdge,
} from "../types.ts";
import type { LayoutContext } from "./context.ts";
import { runElk } from "./elk.ts";
import type { PlacementCandidate, RoutedEdge } from "./types.ts";

interface PlacementAttempt {
  nodes: readonly GNode[];
  widths: ReadonlyMap<string, number>;
  result: PlacementCandidate;
}

function keepBaselineUnlessAccepted(
  baseline: PlacementAttempt,
  candidate: PlacementAttempt | undefined,
  accepts: (baseline: PlacementAttempt, candidate: PlacementAttempt) => boolean,
): PlacementAttempt {
  return candidate && accepts(baseline, candidate) ? candidate : baseline;
}

function withinWidthAllowance(baseline: PlacementAttempt, candidate: PlacementAttempt): boolean {
  return (candidate.result.width ?? 0) <= (baseline.result.width ?? 0) + 0.5;
}

function reducesRouteCrossings(baseline: PlacementAttempt, candidate: PlacementAttempt): boolean {
  return countRouteCrossings(candidate.result.routedEdges) <
    countRouteCrossings(baseline.result.routedEdges);
}

interface FlowLookups {
  allIncoming: ReadonlyMap<string, readonly GEdge[]>;
  objectIncoming: ReadonlyMap<string, readonly ObjectFlowEdge[]>;
  objectOutgoing: ReadonlyMap<string, readonly ObjectFlowEdge[]>;
}

function indexFlows(edges: readonly GEdge[]): FlowLookups {
  const objectFlows = edges.filter(isObjectFlow);
  return {
    allIncoming: new Map(Object.entries(groupBy(edges, edge => edge.to))),
    objectIncoming: new Map(Object.entries(groupBy(objectFlows, edge => edge.to))),
    objectOutgoing: new Map(Object.entries(groupBy(objectFlows, edge => edge.from))),
  };
}

function uniqueFeed<T>(feeds: readonly T[]): O.Option<T> {
  const [feed] = feeds;
  return feeds.length === 1 && feed !== undefined ? O.some(feed) : O.none;
}

function parallelActionLayout(nodes: readonly GNode[], edges: readonly GEdge[], flows: FlowLookups) {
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
              node.pinBoxes?.in[pin]?.side !== "W"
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
      && [...sources].filter(id => peer.sources.has(id)).length
        >= Math.min(2, sources.size, peer.sources.size));
    if (peers.length === 0) return [];
    const width = Math.max(node.w, ...peers.map(peer => peer.node.w));
    const inPins = sortBy(inputs, input => input.source.y).map(input => input.pin);
    return [{ id: node.id, inPins, width, changed: width > node.w || inPins.some((pin, i) => pin !== node.inPins[i]) }];
  });
}

/** Give blocks of the same class that share a column the column's widest width. */
function columnWidths(nodes: readonly GNode[]): ReadonlyMap<string, number> {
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

function outputOrders(nodes: readonly GNode[], flows: FlowLookups): ReadonlyMap<string, string[]> {
  const byId = indexBy(nodes, n => n.id);
  return new Map(nodes.flatMap(node => {
    if (node.outPins.length < 2) return [];
    const outgoing = flows.objectOutgoing.get(node.id) ?? [];
    const positionOf = (pin: string): O.Option<number> => {
      if (node.pinBoxes?.out[pin]?.side !== "E") return O.none;
      return pipe(
        uniqueFeed(outgoing.filter(edge => edge.srcPin === pin)),
        O.chain(feed => {
          const target = byId.get(feed.to);
          if (!target || target.x <= node.x || feed.dstPin === undefined) return O.none;
          const input = target.pinBoxes?.in[feed.dstPin];
          return input?.side === "W"
            ? O.some(target.y - target.h / 2 + input.y + PIN_SZ / 2)
            : O.none;
        }),
      );
    };
    return pipe(
      changedPinOrder(node.outPins, positionOf),
      O.match(
        (): readonly (readonly [string, string[]])[] => [],
        ordered => [[node.id, ordered] as const],
      ),
    );
  }));
}

function inputOrders(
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
  return new Map(nodes.flatMap(node => {
    if (node.inPins.length < 2) return [];
    const incoming = flows.objectIncoming.get(node.id) ?? [];
    if (incoming.length !== node.inPins.length) return [];
    const positionOf = (pin: string): O.Option<number> => {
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
    return pipe(
      changedPinOrder(node.inPins, positionOf),
      O.match(
        (): readonly (readonly [string, string[]])[] => [],
        ordered => [[node.id, ordered] as const],
      ),
    );
  }));
}

function countRouteCrossings(edges: readonly RoutedEdge[]): number {
  const segments = edges.flatMap(({ path }, wire) => path.slice(1).map((b, i) => ({
    wire, a: requireAt(path, i), b,
  })));
  const vertical = segments.filter(({ a, b }) => a[0] === b[0] && a[1] !== b[1]);
  return segments.reduce((count, { a, b, wire }) => a[1] !== b[1] ? count
    : count + vertical.filter(v => v.wire !== wire && !pathClearsBoxes([a, b], [{
      x0: v.a[0], x1: v.a[0], y0: Math.min(v.a[1], v.b[1]), y1: Math.max(v.a[1], v.b[1]),
    }])).length, 0);
}

/** Try pin orders and column widths based on the first ELK placement. */
export async function optimizePlacement(
  sizedNodes: readonly GNode[],
  edges: readonly GEdge[],
  ctx: LayoutContext,
) {
  const { rankdir, useLanes } = ctx;
  const flows = indexFlows(edges);
  const first = await runElk(sizedNodes, edges, ctx);
  const parallel = rankdir === "LR" && !useLanes
    ? parallelActionLayout(first.positioned, edges, flows)
    : [];
  const byId = indexBy(parallel, branch => branch.id);
  const canOrderIbdPins = rankdir === "LR" && !useLanes && sizedNodes.some(n => n.boundaryPort);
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
  const columns = rankdir === "LR" && !useLanes ? columnWidths(first.positioned) : new Map<string, number>();
  const widths = new Map([...parallelWidths, ...[...columns].map(([id, width]) =>
    [id, Math.max(width, parallelWidths.get(id) ?? 0)] as const)]);
  const widened = orderedNodes.map(n => n.kind === "object" && columns.has(n.id) ? { ...n, w: columns.get(n.id) ?? n.w } : n);
  const alignedProposal = columns.size > 0 ? { nodes: widened, widths } : undefined;
  const alignedCandidate = alignedProposal
    ? {
      ...alignedProposal,
      result: await runElk(alignedProposal.nodes, edges, ctx, alignedProposal.widths),
    }
    : undefined;
  const baseline = keepBaselineUnlessAccepted(unaligned, alignedCandidate, withinWidthAllowance);
  const inputs = canOrderIbdPins || (rankdir === "TB" && !useLanes)
    ? inputOrders(baseline.result.positioned, flows, rankdir)
    : new Map<string, string[]>();
  const reorderedProposal = inputs.size > 0
    ? baseline.nodes.map(n => ({ ...n, inPins: inputs.get(n.id) ?? n.inPins }))
    : undefined;
  const reorderedCandidate = reorderedProposal
    ? {
      nodes: reorderedProposal,
      widths: baseline.widths,
      result: await runElk(reorderedProposal, edges, ctx, baseline.widths),
    }
    : undefined;
  const chosen = keepBaselineUnlessAccepted(baseline, reorderedCandidate, reducesRouteCrossings);
  return { ...chosen.result, parallelActions: new Set(byId.keys()) };
}
