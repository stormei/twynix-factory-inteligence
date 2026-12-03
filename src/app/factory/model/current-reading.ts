/** Timestamp ordering only; never infers industrial state from freshness. */
export function acceptsCurrentReading(
  previous: number | null | undefined,
  incoming: number,
): boolean {
  return Number.isFinite(incoming) && incoming > 0 && (previous == null || incoming > previous);
}
