import { parseDailyAvailability, type DailyAvailability } from './daily-availability.js';
import type { AvailabilityReading } from './availability-report.js';

export interface ComparisonAsset {
  id: string;
  name: string;
}
export interface AssetComparisonRow extends ComparisonAsset {
  report: DailyAvailability | null;
  status:
    | 'Complete'
    | 'Incomplete data'
    | 'Not scheduled'
    | 'No report'
    | 'Invalid report'
    | 'Read failed';
}
/** A bounded UTC envelope for one local date in any IANA timezone. */
export function comparisonRange(day: string): { start: number; end: number } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const midnight = Date.parse(day + 'T00:00:00Z');
  if (!Number.isFinite(midnight) || new Date(midnight).toISOString().slice(0, 10) !== day)
    return null;
  return { start: midnight - 86400000, end: midnight + 2 * 86400000 };
}
/** Preserve missing/invalid assets; never turn absent evidence into zero availability. */
export function comparisonRow(
  asset: ComparisonAsset,
  day: string,
  readings: readonly AvailabilityReading[] | null,
): AssetComparisonRow {
  if (readings === null) return { ...asset, report: null, status: 'Read failed' };
  const candidates = readings
    .map(parseDailyAvailability)
    .filter((r): r is DailyAvailability => !!r && r.periodId === day);
  // Multiple finalized values for the same day are ambiguous; do not choose an arbitrary KPI.
  if (candidates.length > 1) return { ...asset, report: null, status: 'Invalid report' };
  const report = candidates[0] ?? null;
  if (!report) {
    const relevant = readings.some((r) => {
      try {
        const value = typeof r.value === 'string' ? JSON.parse(r.value) : r.value;
        return value?.periodId === day;
      } catch {
        return false;
      }
    });
    return { ...asset, report: null, status: relevant ? 'Invalid report' : 'No report' };
  }
  return {
    ...asset,
    report,
    status: report.availabilityValid
      ? 'Complete'
      : report.status === 'NO_PLANNED_TIME'
        ? 'Not scheduled'
        : 'Incomplete data',
  };
}
export type ComparisonSort = 'name' | 'availability' | 'downtime' | 'coverage';
export function sortComparison(
  rows: readonly AssetComparisonRow[],
  sort: ComparisonSort,
): AssetComparisonRow[] {
  const value = (row: AssetComparisonRow): number | undefined =>
    sort === 'availability'
      ? row.report?.availabilityValid
        ? row.report.availabilityPercent
        : undefined
      : sort === 'downtime'
        ? row.report?.downtimeSeconds
        : row.report?.coveragePercent;
  return [...rows].sort((a, b) => {
    if (sort !== 'name') {
      const av = value(a),
        bv = value(b);
      if (av === undefined && bv !== undefined) return 1;
      if (av !== undefined && bv === undefined) return -1;
      if (av !== undefined && bv !== undefined && av !== bv) return bv - av;
    }
    return a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
  });
}
export function comparisonCsv(rows: readonly AssetComparisonRow[], day: string): string {
  const cell = (value: unknown) => {
    const text = String(value ?? '');
    return '"' + (/^\s*[=+@-]/.test(text) ? "'" : '') + text.replaceAll('"', '""') + '"';
  };
  return [
    [
      'Asset',
      'Asset ID',
      'Local date',
      'Timezone',
      'Status',
      'Availability %',
      'Scheduled seconds',
      'Running seconds',
      'Downtime seconds',
      'No data seconds',
      'Coverage %',
      'Calendar revision',
      'Report revision',
    ],
    ...rows.map((row) => [
      row.name,
      row.id,
      day,
      row.report?.timezone,
      row.status,
      row.report?.availabilityValid ? row.report.availabilityPercent : undefined,
      row.report?.scheduledSeconds,
      row.report?.uptimeSeconds,
      row.report?.downtimeSeconds,
      row.report?.unknownSeconds,
      row.report?.coveragePercent,
      row.report?.calendarRevision,
      row.report?.reportRevision,
    ]),
  ]
    .map((row) => row.map(cell).join(','))
    .join('\r\n');
}

/** URL scope is a presentation preference. Inventory access is still checked by the caller. */
export function comparisonSelection(value: string | null): string[] | null {
  if (value === null) return null;
  if (value.length > 739) return [];
  const ids = value ? value.split(',') : [];
  if (
    ids.length > 20 ||
    ids.some((id) => !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id))
  )
    return [];
  return [...new Set(ids.map((id) => id.toLowerCase()))];
}
export function authorizedComparisonSelection(
  previous: readonly string[] | null,
  authorized: readonly string[],
) {
  return (previous === null ? authorized : previous.filter((id) => authorized.includes(id))).slice(
    0,
    20,
  );
}

export type ComparisonMetric = 'availability' | 'scheduledTime';
/** Select renderable evidence, without inventing a percentage for incomplete reports. */
export function comparisonChartRows(rows: readonly AssetComparisonRow[], metric: ComparisonMetric) {
  return rows.filter((row) =>
    metric === 'availability'
      ? row.report?.availabilityValid === true && row.report.availabilityPercent !== undefined
      : !!row.report && row.report.scheduledSeconds > 0,
  );
}
export function comparisonChartUnavailable(
  rows: readonly AssetComparisonRow[],
  metric: ComparisonMetric,
) {
  const visible = new Set(comparisonChartRows(rows, metric).map((row) => row.id));
  return rows.filter((row) => !visible.has(row.id));
}
