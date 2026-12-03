/** Validate a ThingsBoard report for presentation; never calculate a KPI here. */
export interface AvailabilityReport {
  periodId: string;
  timezone: string;
  periodStart: number;
  periodEnd: number;
  calculatedAt: number;
  scheduledSeconds: number;
  uptimeSeconds: number;
  downtimeSeconds: number;
  unknownSeconds: number;
  pendingSeconds: number;
  status: 'COMPLETE' | 'INCOMPLETE' | 'CATCHING_UP' | 'NO_PLANNED_TIME';
  availabilityValid: boolean;
  availabilityPercent?: number;
  coveragePercent?: number;
}
export interface AvailabilityReading {
  value: unknown;
  timestamp: number;
}
export function parseAvailabilityReport(value: unknown): AvailabilityReport | null {
  try {
    const raw: unknown = typeof value === 'string' ? JSON.parse(value) : value;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const r = raw as Record<string, unknown>;
    if (
      r['schemaVersion'] !== 1 ||
      typeof r['periodId'] !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(r['periodId']) ||
      typeof r['timezone'] !== 'string' ||
      typeof r['availabilityValid'] !== 'boolean'
    )
      return null;
    new Intl.DateTimeFormat('en', { timeZone: r['timezone'] });
    const numeric = [
      'periodStart',
      'periodEnd',
      'calculatedAt',
      'scheduledSeconds',
      'uptimeSeconds',
      'downtimeSeconds',
      'unknownSeconds',
      'pendingSeconds',
    ] as const;
    if (
      numeric.some(
        (k) => typeof r[k] !== 'number' || !Number.isFinite(r[k]) || (r[k] as number) < 0,
      )
    )
      return null;
    if (!['COMPLETE', 'INCOMPLETE', 'CATCHING_UP', 'NO_PLANNED_TIME'].includes(String(r['status'])))
      return null;
    const report = r as unknown as AvailabilityReport;
    if (
      report.periodEnd < report.periodStart ||
      Math.abs(
        report.scheduledSeconds -
          report.uptimeSeconds -
          report.downtimeSeconds -
          report.unknownSeconds -
          report.pendingSeconds,
      ) > 0.01
    )
      return null;
    for (const k of ['availabilityPercent', 'coveragePercent'] as const) {
      if (
        r[k] !== undefined &&
        (typeof r[k] !== 'number' ||
          !Number.isFinite(r[k]) ||
          (r[k] as number) < 0 ||
          (r[k] as number) > 100)
      )
        return null;
    }
    if (
      report.availabilityValid &&
      (report.status !== 'COMPLETE' ||
        report.scheduledSeconds <= 0 ||
        report.unknownSeconds > 0 ||
        report.pendingSeconds > 0 ||
        report.availabilityPercent === undefined)
    )
      return null;
    return report;
  } catch {
    return null;
  }
}
export function availabilityPresentation(reading: AvailabilityReading | null, now: number) {
  const report = parseAvailabilityReport(reading?.value);
  if (!report || !reading) return { report: null, label: 'No availability data', percentage: null };
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: report.timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const part = (type: string) => parts.find((p) => p.type === type)?.value;
  const today = `${part('year')}-${part('month')}-${part('day')}`;
  if (today !== report.periodId)
    return { report: null, label: 'Waiting for today’s data', percentage: null };
  if (
    reading.timestamp !== report.calculatedAt ||
    now - report.calculatedAt > 180000 ||
    report.calculatedAt > now + 60000
  )
    return { report, label: 'Outdated data', percentage: null };
  const label =
    report.status === 'CATCHING_UP'
      ? 'Calculating'
      : report.status === 'NO_PLANNED_TIME'
        ? 'No scheduled time'
        : !report.availabilityValid
          ? 'Incomplete data'
          : 'Availability';
  return {
    report,
    label,
    percentage: report.availabilityValid ? (report.availabilityPercent ?? null) : null,
  };
}
