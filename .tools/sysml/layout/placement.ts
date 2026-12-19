import { indexBy, requireAt, sortBy } from "../lib/fp.ts";
import { defaultPinSide } from "../pin-geometry.ts";
import { pathClearsBoxes } from "../routing.ts";
import { PIN_SZ, type GEdge, type GNode } from "../types.ts";
import type { LayoutContext } from "./context.ts";
import { extractEdgePaths, runElk } from "./elk.ts";

function parallelActionLayout(nodes: readonly GNode[], edges: readonly GEdge[]) {
  const byId = indexBy(nodes, n => n.id);
  const targets = new Set(edges.map(e => e.to));
  const branches = nodes.flatMap(node => {
    if (node.kind !== "action" || node.inPins.length === 0) return [];
    const incoming = edges.filter(e => e.to === node.id);
    const inputs = node.inPins.flatMap(pin => {
      const feeds = incoming.filter(e => e.isObjectFlow && e.dstPin === pin);
      const feed = feeds[0];
      const source = feed && byId.get(feed.from);
      return feeds.length === 1 && source?.kind === "object" && !targets.has(source.id)
        && node.pinBoxes?.in[pin]?.side === "W" ? [{ pin, source }] : [];
    });
    return inputs.length === node.inPins.length && incoming.length === inputs.length
      ? [{ node, inputs, sources: new Set(inputs.map(input => input.source.id)) }] : [];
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
  const blocks = nodes.filter(n => (n.kind === "action" || n.kind === "object") && !n.boundaryPort);
  const classOf = (n: GNode) => `${n.kind}:${n.isHof}`;
  return new Map(blocks.flatMap(node => {
    const column = blocks.filter(other => classOf(other) === classOf(node)
      && Math.abs(other.x - node.x) < Math.min(other.w, node.w) / 2);
    const width = Math.max(...column.map(other => other.w));
    return column.length > 1 && width > node.w ? [[node.id, width] as const] : [];
  }));
}

function outputOrders(nodes: readonly GNode[], edges: readonly GEdge[]): ReadonlyMap<string, string[]> {
  const byId = indexBy(nodes, n => n.id);
  return new Map(nodes.flatMap(node => {
    if (node.outPins.length < 2) return [];
    const outputs = node.outPins.flatMap(pin => {
      if (node.pinBoxes?.out[pin]?.side !== "E") return [];
      const feeds = edges.filter(e => e.isObjectFlow && e.from === node.id && e.srcPin === pin);
      const feed = feeds[0];
      const target = feed && byId.get(feed.to);
      const input = feed?.dstPin === undefined ? undefined : target?.pinBoxes?.in[feed.dstPin];
      if (feeds.length !== 1 || !target || target.x <= node.x || input?.side !== "W") return [];
      return [{ pin, targetY: target.y - target.h / 2 + input.y + PIN_SZ / 2 }];
    });
    if (outputs.length !== node.outPins.length) return [];
    const ordered = sortBy(outputs, output => output.targetY).map(output => output.pin);
    return ordered.some((pin, i) => pin !== node.outPins[i]) ? [[node.id, ordered] as const] : [];
  }));
}

function inputOrders(nodes: readonly GNode[], edges: readonly GEdge[], rankdir: "LR" | "TB"): ReadonlyMap<string, string[]> {
  const byId = indexBy(nodes, n => n.id);
  const horizontal = rankdir === "LR";
  const forward = horizontal ? "x" : "y";
  const across = horizontal ? "y" : "x";
  const size = horizontal ? "h" : "w";
  const inputSide = defaultPinSide("in", rankdir);
  const outputSide = defaultPinSide("out", rankdir);
  return new Map(nodes.flatMap(node => {
    if (node.inPins.length < 2) return [];
    const incoming = edges.filter(edge => edge.isObjectFlow && edge.to === node.id);
    if (incoming.length !== node.inPins.length) return [];
    const sources = node.inPins.flatMap(pin => {
      const feeds = incoming.filter(edge => edge.dstPin === pin);
      const edge = feeds[0];
      const source = edge && byId.get(edge.from);
      if (feeds.length !== 1 || !source || source[forward] >= node[forward]
        || node.pinBoxes?.in[pin]?.side !== inputSide) return [];
      const sourcePin = edge.srcPin === undefined ? undefined : source.pinBoxes?.out[edge.srcPin];
      if (source.kind === "action" && sourcePin?.side !== outputSide) return [];
      const position = sourcePin
        ? source[across] - source[size] / 2 + sourcePin[across] + PIN_SZ / 2
        : source[across];
      return [{ pin, position }];
    });
    if (sources.length !== node.inPins.length) return [];
    const ordered = sortBy(sources, source => source.position).map(source => source.pin);
    return ordered.some((pin, i) => pin !== node.inPins[i]) ? [[node.id, ordered] as const] : [];
  }));
}

function countRouteCrossings(layout: Awaited<ReturnType<typeof runElk>>, edgeCount: number): number {
  const paths = extractEdgePaths(layout.result, layout.elkEdgeIdToOrig, edgeCount);
  const segments = paths.flatMap((path, wire) => path.slice(1).map((b, i) => ({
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
  const first = await runElk(sizedNodes, edges, ctx);
  const parallel = rankdir === "LR" && !useLanes ? parallelActionLayout(first.positioned, edges) : [];
  const byId = indexBy(parallel, branch => branch.id);
  const canOrderIbdPins = rankdir === "LR" && !useLanes && sizedNodes.some(n => n.boundaryPort);
  const outputs = canOrderIbdPins ? outputOrders(first.positioned, edges) : new Map<string, string[]>();
  const orderedNodes = sizedNodes.map(n => ({
    ...n, inPins: byId.get(n.id)?.inPins ?? n.inPins, outPins: outputs.get(n.id) ?? n.outPins,
  }));
  const parallelWidths = new Map(parallel.map(branch => [branch.id, branch.width] as const));
  const unaligned = outputs.size > 0 || parallel.some(branch => branch.changed)
    ? await runElk(orderedNodes, edges, ctx, parallelWidths) : first;
  // Equal column widths are worth it only when they do not make the diagram wider.
  const columns = rankdir === "LR" && !useLanes ? columnWidths(first.positioned) : new Map<string, number>();
  const widths = new Map([...parallelWidths, ...[...columns].map(([id, width]) =>
    [id, Math.max(width, parallelWidths.get(id) ?? 0)] as const)]);
  const widened = orderedNodes.map(n => n.kind === "object" && columns.has(n.id) ? { ...n, w: columns.get(n.id) ?? n.w } : n);
  const aligned = columns.size > 0 ? await runElk(widened, edges, ctx, widths) : undefined;
  const keepColumns = aligned !== undefined && (aligned.result.width ?? 0) <= (unaligned.result.width ?? 0) + 0.5;
  const baseline = keepColumns ? aligned : unaligned;
  const sizedForInputs = keepColumns ? widened : orderedNodes;
  const sizes = keepColumns ? widths : parallelWidths;
  const inputs = canOrderIbdPins || (rankdir === "TB" && !useLanes)
    ? inputOrders(baseline.positioned, edges, rankdir) : new Map<string, string[]>();
  const candidate = inputs.size > 0
    ? await runElk(sizedForInputs.map(n => ({ ...n, inPins: inputs.get(n.id) ?? n.inPins })), edges, ctx, sizes)
    : undefined;
  const chosen = candidate
    && countRouteCrossings(candidate, edges.length) < countRouteCrossings(baseline, edges.length)
    ? candidate : baseline;
  return { ...chosen, parallelActions: new Set(byId.keys()) };
}
