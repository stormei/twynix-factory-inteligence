import type { NumericHistoryPoint } from './numeric-history.js';

/** View-local source samples only; late/out-of-order samples retain their source time. */
export function mergeTrendSamples<T extends { timestamp: number }>(
  history: readonly T[],
  incoming: readonly T[],
  start: number,
  end: number,
  limit: number,
): T[] {
  const points = new Map<number, T>();
  for (const sample of [...history, ...incoming])
    if (
      Number.isSafeInteger(sample.timestamp) &&
      sample.timestamp >= start &&
      sample.timestamp <= end
    )
      points.set(sample.timestamp, sample);
  return [...points.values()].sort((a, b) => a.timestamp - b.timestamp).slice(-limit);
}

/** Long CSV format preserves independent source timestamps; never aligns or interpolates signals. */
export function trendCsv(
  lanes: readonly {
    name: string;
    unit: string;
    samples: readonly NumericHistoryPoint[];
    limited: boolean;
  }[],
  start: number,
  end: number,
): string {
  const cell = (value: string) =>
    '"' + (/^[\s]*[=+\-@]/.test(value) ? "'" : '') + value.replaceAll('"', '""') + '"';
  const rows = ['measurement,unit,source_timestamp_utc,value,history_limited'];
  for (const lane of lanes)
    for (const sample of lane.samples)
      if (sample.timestamp >= start && sample.timestamp <= end && Number.isFinite(sample.value))
        rows.push(
          [
            cell(lane.name),
            cell(lane.unit),
            new Date(sample.timestamp).toISOString(),
            String(sample.value),
            String(lane.limited),
          ].join(','),
        );
  return rows.join('\r\n');
}
