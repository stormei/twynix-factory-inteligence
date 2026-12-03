import {
  parseAvailabilityReport,
  type AvailabilityReading,
  type AvailabilityReport,
} from './availability-report.js';
export interface ShiftAvailability extends AvailabilityReport {
  shiftFinalizerVersion: 1;
  shiftId: string;
  shiftName: string;
  comparisonBasis: string;
  reportRevision: number;
  calendarRevision: string;
  finalizedAt: number;
  stateSeconds: Record<'RUNNING' | 'IDLE' | 'STOPPED' | 'SETUP' | 'FAULT', number>;
}
export function parseShiftAvailability(reading: AvailabilityReading): ShiftAvailability | null {
  try {
    const raw = typeof reading.value === 'string' ? JSON.parse(reading.value) : reading.value;
    const report = parseAvailabilityReport(raw);
    if (
      !report ||
      raw.shiftFinalizerVersion !== 1 ||
      raw.finalized !== true ||
      !Number.isInteger(raw.reportRevision) ||
      raw.reportRevision < 1 ||
      raw.pendingSeconds !== 0 ||
      raw.status === 'CATCHING_UP' ||
      typeof raw.shiftId !== 'string' ||
      !raw.shiftId ||
      typeof raw.shiftName !== 'string' ||
      !raw.shiftName ||
      typeof raw.comparisonBasis !== 'string' ||
      !raw.comparisonBasis ||
      typeof raw.calendarRevision !== 'string' ||
      !raw.calendarRevision ||
      raw.checkpoint !== undefined ||
      raw.finalizedAt !== report.calculatedAt ||
      raw.finalizedAt < report.periodEnd + 300000 ||
      reading.timestamp !== report.periodEnd - 1 ||
      report.periodEnd <= report.periodStart ||
      report.periodEnd - report.periodStart > 25 * 3600000 ||
      report.scheduledSeconds * 1000 > report.periodEnd - report.periodStart
    )
      return null;
    const basis = JSON.parse(raw.comparisonBasis);
    if (
      raw.calculationVersion !== 2 ||
      !Number.isInteger(raw.maxSampleAgeSeconds) ||
      raw.maxSampleAgeSeconds < 1 ||
      raw.maxSampleAgeSeconds > 3600 ||
      basis.calculationVersion !== 2 ||
      basis.shiftFinalizerVersion !== 1 ||
      basis.shift?.id !== raw.shiftId ||
      basis.timezone !== report.timezone ||
      basis.maxSampleAgeSeconds !== raw.maxSampleAgeSeconds ||
      basis.calendar?.schemaVersion !== 1 ||
      !Array.isArray(basis.calendar?.revisions)
    )
      return null;
    const date = new Intl.DateTimeFormat('en-CA', {
      timeZone: report.timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(report.periodStart);
    if (date !== report.periodId || !Number.isFinite(Date.parse(report.periodId + 'T00:00:00Z')))
      return null;
    const states = ['RUNNING', 'IDLE', 'STOPPED', 'SETUP', 'FAULT'];
    if (
      states.some((s) => !Number.isFinite(raw.stateSeconds?.[s]) || raw.stateSeconds[s] < 0) ||
      Math.abs(raw.stateSeconds.RUNNING - report.uptimeSeconds) > 0.01 ||
      Math.abs(
        states.slice(1).reduce((sum, s) => sum + raw.stateSeconds[s], 0) - report.downtimeSeconds,
      ) > 0.01
    )
      return null;
    return raw as ShiftAvailability;
  } catch {
    return null;
  }
}
/** Compare already-calculated percentages; never synthesize availability from raw telemetry. */
export function shiftComparison(
  current: ShiftAvailability,
  previous: ShiftAvailability,
): number | null {
  if (
    !current.availabilityValid ||
    !previous.availabilityValid ||
    current.shiftId !== previous.shiftId ||
    current.comparisonBasis !== previous.comparisonBasis ||
    current.timezone !== previous.timezone ||
    current.periodStart <= previous.periodStart ||
    current.availabilityPercent === undefined ||
    previous.availabilityPercent === undefined
  )
    return null;
  return current.availabilityPercent - previous.availabilityPercent;
}
