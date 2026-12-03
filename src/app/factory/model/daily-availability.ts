import {
  parseAvailabilityReport,
  type AvailabilityReading,
  type AvailabilityReport,
} from './availability-report.js';
export interface DailyAvailability extends AvailabilityReport {
  finalizerVersion: 1;
  reportRevision: number;
  finalizedAt: number;
  calendarRevision: string;
  stateSeconds: Record<'RUNNING' | 'IDLE' | 'STOPPED' | 'SETUP' | 'FAULT', number>;
}
export function parseDailyAvailability(reading: AvailabilityReading): DailyAvailability | null {
  try {
    const raw = typeof reading.value === 'string' ? JSON.parse(reading.value) : reading.value;
    const report = parseAvailabilityReport(raw);
    if (
      !report ||
      raw.finalized !== true ||
      raw.finalizerVersion !== 1 ||
      !Number.isInteger(raw.reportRevision) ||
      raw.reportRevision < 1 ||
      raw.pendingSeconds !== 0 ||
      raw.status === 'CATCHING_UP' ||
      !Number.isFinite(raw.finalizedAt) ||
      raw.finalizedAt !== report.calculatedAt ||
      raw.finalizedAt < report.periodEnd + 300000 ||
      reading.timestamp !== report.periodEnd - 1 ||
      typeof raw.calendarRevision !== 'string' ||
      !raw.calendarRevision ||
      raw.checkpoint !== undefined
    )
      return null;
    const midnight = (ts: number) =>
      new Intl.DateTimeFormat('en-GB', {
        timeZone: report.timezone,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
      }).format(ts) === '00:00:00' && ts % 1000 === 0;
    if (
      !midnight(report.periodStart) ||
      !midnight(report.periodEnd) ||
      report.scheduledSeconds * 1000 > report.periodEnd - report.periodStart
    )
      return null;
    const date = (ts: number) =>
      new Intl.DateTimeFormat('en-CA', {
        timeZone: report.timezone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(ts);
    if (
      date(report.periodStart) !== report.periodId ||
      date(report.periodEnd - 1) !== report.periodId ||
      date(report.periodEnd) === report.periodId
    )
      return null;
    const states = ['RUNNING', 'IDLE', 'STOPPED', 'SETUP', 'FAULT'];
    if (states.some((s) => !Number.isFinite(raw.stateSeconds?.[s]) || raw.stateSeconds[s] < 0))
      return null;
    if (
      Math.abs(raw.stateSeconds.RUNNING - report.uptimeSeconds) > 0.01 ||
      Math.abs(
        states.slice(1).reduce((sum, s) => sum + raw.stateSeconds[s], 0) - report.downtimeSeconds,
      ) > 0.01
    )
      return null;
    return raw as DailyAvailability;
  } catch {
    return null;
  }
}
export function reportCsv(reports: DailyAvailability[], machine: string): string {
  const cell = (v: unknown) =>
    '"' +
    String(v)
      .replace(/^[=+@-]/, "'$&")
      .replaceAll('"', '""') +
    '"';
  return [
    [
      'Asset',
      'Date',
      'Timezone',
      'Scheduled seconds',
      'Running seconds',
      'Downtime seconds',
      'Unknown seconds',
      'Availability percent',
      'Coverage percent',
      'Status',
      'Calendar revision',
      'Report revision',
    ],
    ...reports.map((r) => [
      machine,
      r.periodId,
      r.timezone,
      r.scheduledSeconds,
      r.uptimeSeconds,
      r.downtimeSeconds,
      r.unknownSeconds,
      r.availabilityValid ? r.availabilityPercent : '',
      r.coveragePercent ?? '',
      r.status,
      r.calendarRevision,
      r.reportRevision,
    ]),
  ]
    .map((row) => row.map(cell).join(','))
    .join('\r\n');
}
