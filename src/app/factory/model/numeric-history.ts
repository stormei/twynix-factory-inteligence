export interface NumericHistoryPoint {
  timestamp: number;
  value: number;
}

/** A measurement range is a presentation baseline, never a reason to hide observed history. */
export function numericTrendBounds(
  points: readonly NumericHistoryPoint[],
  range?: { min?: number; max?: number },
): { min?: number; max?: number } {
  const min = Number.isFinite(range?.min) ? range!.min : undefined;
  const max = Number.isFinite(range?.max) ? range!.max : undefined;
  if (min !== undefined && max !== undefined && min >= max) return {};
  const bounds: { min?: number; max?: number } = {};
  if (min !== undefined) bounds.min = min;
  if (max !== undefined) bounds.max = max;
  for (const point of points) {
    if (typeof point.value !== 'number' || !Number.isFinite(point.value)) continue;
    if (bounds.min !== undefined) bounds.min = Math.min(bounds.min, point.value);
    if (bounds.max !== undefined) bounds.max = Math.max(bounds.max, point.value);
  }
  return bounds;
}

/** Preserve source timestamps; missing and nonnumeric samples are never zero. */
export function numericHistorySamples(
  points: unknown,
  start: number,
  end: number,
): NumericHistoryPoint[] {
  if (!Array.isArray(points)) return [];
  const result = new Map<number, number>();
  for (const point of points) {
    if (!point || typeof point !== 'object') continue;
    const { ts, value } = point;
    if (typeof ts !== 'number' || !Number.isFinite(ts) || ts < start || ts > end) continue;
    if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) continue;
    const numeric = Number(value);
    if (Number.isFinite(numeric)) result.set(ts, numeric);
  }
  return [...result].sort(([a], [b]) => a - b).map(([timestamp, value]) => ({ timestamp, value }));
}
