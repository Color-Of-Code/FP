import type { CenteredBox, Size } from "./geometry.ts";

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

export function vstack(sizes: readonly Size[], gap: number): BoxStack {
  const layout = linearLayout(sizes.map(size => size.h), gap);
  const width = Math.max(0, ...sizes.map(size => size.w));
  const children = sizes.map((size, i) => ({ ...size, x: 0, y: layout.centers[i]! }));
  return { box: { x: 0, y: layout.extent / 2, w: width, h: layout.extent }, children };
}
