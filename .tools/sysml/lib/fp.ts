/**
 * Thin FP utility wrappers.
 *
 * Re-exports from `lodash-es` (eager utilities) and the small slice of
 * `fp-ts` we use for pipelines, optional values, and fallible steps.  Centralising the
 * FP toolbox here means callers do not import directly from two libraries.
 */

// ── Eager utilities (lodash-es) ───────────────────────────────────────────
export { countBy, forEach, fromPairs, groupBy, isNil, keyBy, mapValues, maxBy, partition, sortBy, times } from "lodash-es";

// ── Pipelines + ADTs (fp-ts) ──────────────────────────────────────────────
export { pipe, flow, identity, constant } from "fp-ts/lib/function.js";
export * as A from "fp-ts/lib/Array.js";
export * as E from "fp-ts/lib/Either.js";
export * as RA from "fp-ts/lib/ReadonlyArray.js";
export * as O from "fp-ts/lib/Option.js";
export * as R from "fp-ts/lib/Record.js";
export * as TE from "fp-ts/lib/TaskEither.js";

import * as Opt from "fp-ts/lib/Option.js";

// ── Map-oriented helpers ──────────────────────────────────────────────────

/** Index items by a key into a `Map`.  Like `keyBy` but returns a `Map`. */
export function indexBy<T>(
  items: readonly T[],
  key: (t: T) => string,
): Map<string, T> {
  return new Map(items.map(item => [key(item), item]));
}

/** Collect values from items into a `Set`. */
export function collectIds<T>(
  items: readonly T[],
  key: (t: T) => string,
): Set<string> {
  return new Set(items.map(key));
}

/** Return keys that occur more than once, in first-occurrence order. */
export function duplicatesBy<T, K>(
  items: readonly T[],
  key: (item: T) => K,
): readonly K[] {
  return [...Map.groupBy(items, key).entries()]
    .flatMap(([value, matches]) => matches.length > 1 ? [value] : []);
}

/** Option-returning `Map.get` — composable in `pipe` / `flow`. */
export const lookup = <K, V>(m: ReadonlyMap<K, V>) =>
  (k: K): Opt.Option<V> => Opt.fromNullable(m.get(k));

export function requireAt<T>(values: readonly T[], index: number): T {
  const value = values[index];
  if (value === undefined) throw new RangeError(`No value at index ${index}`);
  return value;
}

/** Return each pair of consecutive values. */
export function adjacentPairs<T>(
  values: readonly T[],
): readonly (readonly [T, T])[] {
  return values.slice(1).map((successor, index) =>
    [requireAt(values, index), successor] as const,
  );
}


