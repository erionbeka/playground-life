/**
 * Sum only measurements that were actually recorded.
 * An empty set is unknown, not a measured zero.
 */
export function sumKnownValues(values: readonly (number | null | undefined)[]): number | null {
  const known = values.filter(
    (value): value is number => typeof value === "number" && Number.isFinite(value)
  );
  return known.length === 0 ? null : known.reduce((sum, value) => sum + value, 0);
}
