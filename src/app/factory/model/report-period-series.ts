import type { DailyAvailability } from './daily-availability.js';

/** Calendar-day presentation of authoritative finalized results. No KPI arithmetic. */
export function reportPeriodSeries(
  reports: readonly DailyAvailability[],
  days: number,
  now = Date.now(),
) {
  const timezone = reports[0]?.timezone || 'UTC';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const part = (type: string) => parts.find((p) => p.type === type)?.value;
  const today = Date.parse(`${part('year')}-${part('month')}-${part('day')}T00:00:00Z`);
  const dates = Array.from({ length: days === 31 ? 31 : 7 }, (_, i) =>
    new Date(today - ((days === 31 ? 31 : 7) - i) * 86400000).toISOString().slice(0, 10),
  );
  return dates.map((date) => {
    const report = reports.find((r) => r.periodId === date);
    return { date, value: report?.availabilityValid ? report.availabilityPercent : null };
  });
}
