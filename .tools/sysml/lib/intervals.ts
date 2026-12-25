export type Interval = readonly [number, number];

export function freeIntervals(
  bounds: Interval,
  occupied: readonly Interval[],
  { includePoints = false }: { readonly includePoints?: boolean } = {},
): readonly Interval[] {
  const [start, end] = bounds;
  const nonempty = ([left, right]: Interval) => includePoints ? left <= right : left < right;
  const sorted = occupied
    .filter(([left, right]) => Number.isFinite(left) && Number.isFinite(right))
    .filter(nonempty)
    .map(([left, right]) => [Math.max(start, left), Math.min(end, right)] as Interval)
    .filter(nonempty)
    .toSorted((a, b) => a[0] - b[0]);

  // Local accumulation keeps merging intervals linear after sorting.
  /* eslint-disable functional/immutable-data, functional/no-let */
  const gaps: Interval[] = [];
  let cursor = start;
  sorted.forEach(([left, right]) => {
    if (left > cursor) gaps.push([cursor, left]);
    cursor = Math.max(cursor, right);
  });
  if (cursor < end) gaps.push([cursor, end]);
  /* eslint-enable functional/immutable-data, functional/no-let */
  return gaps;
}

export function placeInFreeIntervals(
  bounds: Interval,
  occupied: readonly Interval[],
  preferred: number,
  halfExtent: number,
  strategy: "closest" | "closest-midpoint" | "widest" = "closest",
  options?: { readonly includePoints?: boolean },
): number | undefined {
  const usable = freeIntervals(bounds, occupied, options)
    .filter(([left, right]) => right - left >= 2 * halfExtent);
  if (usable.length === 0) return undefined;

  if (strategy === "widest") {
    const widest = usable.reduce((best, gap) =>
      gap[1] - gap[0] > best[1] - best[0] ? gap : best,
    );
    return (widest[0] + widest[1]) / 2;
  }

  return usable
    .map(([left, right]) => strategy === "closest-midpoint"
      ? (left + right) / 2
      : Math.min(Math.max(preferred, left + halfExtent), right - halfExtent))
    .reduce((best, candidate) =>
      Math.abs(candidate - preferred) < Math.abs(best - preferred) ? candidate : best);
}
