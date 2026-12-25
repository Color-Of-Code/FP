export type Interval = readonly [number, number];

export function freeIntervals(
  bounds: Interval,
  occupied: readonly Interval[],
): readonly Interval[] {
  const [start, end] = bounds;
  const sorted = occupied
    .filter(([left, right]) => Number.isFinite(left) && Number.isFinite(right) && left < right)
    .map(([left, right]) => [Math.max(start, left), Math.min(end, right)] as Interval)
    .filter(([left, right]) => left < right)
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
  strategy: "closest" | "widest" = "closest",
): number | undefined {
  const usable = freeIntervals(bounds, occupied)
    .filter(([left, right]) => right - left >= 2 * halfExtent);
  if (usable.length === 0) return undefined;

  if (strategy === "widest") {
    const widest = usable.reduce((best, gap) =>
      gap[1] - gap[0] > best[1] - best[0] ? gap : best,
    );
    return (widest[0] + widest[1]) / 2;
  }

  return usable
    .map(([left, right]) => {
      const candidate = Math.min(Math.max(preferred, left + halfExtent), right - halfExtent);
      return { candidate, distance: Math.abs(candidate - preferred) };
    })
    .toSorted((a, b) => a.distance - b.distance)[0]?.candidate;
}
