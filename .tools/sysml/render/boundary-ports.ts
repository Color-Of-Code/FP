import type { GNode } from "../types.ts";
import type { PortUsage } from "../model/ast.ts";
import type { RoutedEdge } from "../layout/types.ts";
import { PIN_SZ } from "../types.ts";
import { permits } from "../model/directions.ts";
import { boundaryPortNodeId } from "../build/ibd.ts";

export interface BoundaryPortPlacement {
  readonly snappedEdges: readonly RoutedEdge[];
  readonly centers: ReadonlyMap<string, number>;
}

export function placeBoundaryPorts(
  nodes: readonly GNode[],
  edges: readonly RoutedEdge[],
  frameWidth: number,
  frameHeight: number,
  inputPorts: readonly PortUsage[],
  outputPorts: readonly PortUsage[],
): BoundaryPortPlacement {
  const portY = new Map(
    nodes.filter(node => node.boundaryPort).map(node => [node.id, node.y]),
  );
  const snappedEdges = edges.map(({ edge, path }) => ({
    edge,
    path: path.map((point, index) => {
      if (index === 0 && portY.has(edge.from)) {
        return [PIN_SZ / 2, point[1]] as const;
      }
      if (index === path.length - 1 && portY.has(edge.to)) {
        return [frameWidth - PIN_SZ / 2, point[1]] as const;
      }
      return point;
    }),
  }));

  const edgeYOf = (id: string, end: "first" | "last"): number | undefined => {
    const wire = snappedEdges.find(({ edge }) =>
      (end === "first" ? edge.from : edge.to) === id);
    if (!wire) return undefined;
    const point = end === "first" ? wire.path[0] : wire.path.at(-1);
    return point?.[1];
  };

  const place = (
    ports: readonly PortUsage[],
  ): readonly (readonly [string, number])[] =>
    ports.map((port, index) => {
      const id = boundaryPortNodeId(port.id);
      const center = edgeYOf(id, permits(port.direction, "out") ? "last" : "first")
        ?? portY.get(id)
        ?? frameHeight * (index + 1) / (ports.length + 1);
      return [id, center] as const;
    });

  return {
    snappedEdges,
    centers: new Map([...place(inputPorts), ...place(outputPorts)]),
  };
}
