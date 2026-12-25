import type { GNode } from "../types.ts";
import type { PortUsage } from "../model/ast.ts";
import type { RoutedEdge } from "../layout/types.ts";
import { isNoteAttachment, PIN_SZ } from "../types.ts";
import { permits } from "../model/directions.ts";
import { boundaryPortNodeId } from "../model/names.ts";
import { anchor, SIDE_OUTWARD, square } from "../lib/geometry.ts";
import { routeBetween } from "../layout/routing.ts";

export interface BoundaryPortPlacement {
  readonly snappedEdges: readonly RoutedEdge[];
  readonly input: readonly PositionedPort[];
  readonly output: readonly PositionedPort[];
}

export interface PositionedPort {
  readonly port: PortUsage;
  readonly y: number;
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
  const edgeYOf = (id: string, end: "first" | "last"): number | undefined => {
    const wire = edges.find(({ edge }) =>
      !isNoteAttachment(edge) && (end === "first" ? edge.from : edge.to) === id);
    if (!wire) return undefined;
    const point = end === "first" ? wire.path[0] : wire.path.at(-1);
    return point?.[1];
  };

  const place = (ports: readonly PortUsage[]): readonly PositionedPort[] =>
    ports.map((port, index) => {
      const id = boundaryPortNodeId(port.id);
      const center = edgeYOf(id, permits(port.direction, "out") ? "last" : "first")
        ?? portY.get(id)
        ?? frameHeight * (index + 1) / (ports.length + 1);
      return { port, y: center };
    });

  const input = place(inputPorts);
  const output = place(outputPorts);
  const inputById = new Map(input.map(position => [boundaryPortNodeId(position.port.id), position]));
  const outputById = new Map(output.map(position => [boundaryPortNodeId(position.port.id), position]));
  const nodesById = new Map(nodes.map(node => [node.id, node]));
  const portAt = (id: string, end: "first" | "last") => {
    const left = inputById.get(id);
    const right = outputById.get(id);
    if (!portY.has(id) || (!left && !right)) return undefined;
    return left && (!right || end === "first")
      ? { position: left, side: "RIGHT" as const, x: 0 }
      : { position: right!, side: "LEFT" as const, x: frameWidth };
  };
  const snappedEdges = edges.map(({ edge, path }) => {
    const from = portAt(edge.from, "first");
    const to = portAt(edge.to, "last");
    const note = isNoteAttachment(edge) ? nodesById.get(edge.from) : undefined;
    if (note && to && path.length >= 2) {
      const noteSide = to.side === "RIGHT" ? "LEFT" : "RIGHT";
      return {
        edge,
        path: routeBetween(
          { point: anchor(note, noteSide), outward: SIDE_OUTWARD[noteSide] },
          { point: anchor(square([to.x, to.position.y], PIN_SZ), to.side), outward: SIDE_OUTWARD[to.side] },
          0,
        ),
      };
    }
    return {
      edge,
      path: path.map((point, index) => {
        const port = index === 0 ? from : index === path.length - 1 ? to : undefined;
        return port ? anchor(square([port.x, point[1]], PIN_SZ), port.side) : point;
      }),
    };
  });

  return {
    snappedEdges,
    input,
    output,
  };
}
