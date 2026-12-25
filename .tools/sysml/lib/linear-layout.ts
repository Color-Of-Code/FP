import type { CenteredBox, Point, Size } from "./geometry.ts";

export type LayoutAxis = "horizontal" | "vertical";

export const axisSize = (size: Size, axis: LayoutAxis): number =>
  axis === "horizontal" ? size.w : size.h;

export const axisPoint = (along: number, across: number, axis: LayoutAxis): Point =>
  axis === "horizontal" ? [along, across] : [across, along];

export interface LinearLayout {
  readonly starts: readonly number[];
  readonly centers: readonly number[];
  readonly extent: number;
}

export function linearLayout(
  sizes: readonly number[],
  gap: number,
  origin = 0,
): LinearLayout {
  const starts = sizes.reduce<number[]>((positions, size, i) => {
    if (i === 0) return [origin];
    const previous = positions[i - 1]!;
    const previousSize = sizes[i - 1]!;
    positions.push(previous + previousSize + gap);
    return positions;
  }, []);
  const centers = starts.map((start, i) => start + sizes[i]! / 2);
  const extent = sizes.length === 0
    ? 0
    : starts[sizes.length - 1]! + sizes[sizes.length - 1]! - origin;
  return { starts, centers, extent };
}

export interface BoxStack {
  readonly box: CenteredBox;
  readonly children: readonly CenteredBox[];
}

function stack(sizes: readonly Size[], gap: number, axis: LayoutAxis): BoxStack {
  const layout = linearLayout(sizes.map(size => axisSize(size, axis)), gap);
  const acrossAxis = axis === "horizontal" ? "vertical" : "horizontal";
  const across = Math.max(0, ...sizes.map(size => axisSize(size, acrossAxis)));
  const [x, y] = axisPoint(layout.extent / 2, 0, axis);
  const [w, h] = axisPoint(layout.extent, across, axis);
  const children = sizes.map((size, i) => {
    const [x, y] = axisPoint(layout.centers[i]!, 0, axis);
    return { ...size, x, y };
  });
  return { box: { x, y, w, h }, children };
}

export const hstack = (sizes: readonly Size[], gap: number): BoxStack =>
  stack(sizes, gap, "horizontal");

export const vstack = (sizes: readonly Size[], gap: number): BoxStack =>
  stack(sizes, gap, "vertical");
