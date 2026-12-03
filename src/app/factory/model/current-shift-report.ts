import { parseAvailabilityReport, AvailabilityReading } from './availability-report.js';
export function currentShiftPresentation(reading: AvailabilityReading | null, now: number) {
  let raw: any;
  try {
    raw = typeof reading?.value === 'string' ? JSON.parse(reading.value) : reading?.value;
  } catch {
    return { report: null, label: 'No current shift data', percentage: null };
  }
  const report = parseAvailabilityReport(raw);
  if (
    !report ||
    raw.currentShiftVersion !== 1 ||
    typeof raw.shiftId !== 'string' ||
    typeof raw.shiftName !== 'string' ||
    !Number.isFinite(raw.shiftEnd) ||
    raw.shiftEnd <= report.periodStart ||
    raw.shiftEnd < report.periodEnd
  )
    return { report: null, label: 'No current shift data', percentage: null };
  if (now >= raw.shiftEnd) return { report: null, label: 'Last shift ended', percentage: null };
  const stale =
    reading!.timestamp !== report.calculatedAt ||
    now - report.calculatedAt > 180000 ||
    report.calculatedAt > now + 60000;
  return {
    report: {
      ...report,
      shiftId: raw.shiftId as string,
      shiftName: raw.shiftName as string,
      shiftEnd: raw.shiftEnd as number,
    },
    label: stale
      ? 'Outdated data'
      : report.status === 'NO_PLANNED_TIME'
        ? 'No scheduled time'
        : report.status === 'CATCHING_UP'
          ? 'Calculating'
          : !report.availabilityValid
            ? 'Incomplete data'
            : 'Availability',
    percentage: !stale && report.availabilityValid ? (report.availabilityPercent ?? null) : null,
  };
}
