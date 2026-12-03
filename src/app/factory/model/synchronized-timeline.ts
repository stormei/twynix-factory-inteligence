import { Temporal } from 'temporal-polyfill';
import {
  addCalendarDays,
  calendarDayPreview,
  calendarRevisionForDate,
  type ProductionCalendar,
} from './production-calendar.js';
import type { NumericHistoryPoint } from './numeric-history.js';
export interface ScheduleBand {
  start: number;
  end: number;
  label: string;
  scheduled: boolean;
}

/** Project saved calendar configuration onto an instant axis. Never integrates state or calculates a KPI. */
export function scheduleTimelineBands(
  calendar: ProductionCalendar | undefined,
  start: number,
  end: number,
): ScheduleBand[] {
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start || end - start > 86400000)
    return [];
  const latest = calendar?.revisions.at(-1);
  if (!latest) return [];
  const localDate = (ts: number) =>
    Temporal.Instant.fromEpochMilliseconds(Math.floor(ts))
      .toZonedDateTimeISO(latest.timezone)
      .toPlainDate()
      .toString();
  const to = addCalendarDays(localDate(end), 2);
  const bands: ScheduleBand[] = [];
  for (
    let date = addCalendarDays(localDate(start), -1), count = 0;
    date < to && count < 6;
    date = addCalendarDays(date, 1), count++
  ) {
    const revision = calendarRevisionForDate(calendar, date);
    if (!revision) continue;
    const instant = (minutes: number) =>
      Temporal.PlainDate.from(date)
        .toPlainDateTime('00:00')
        .add({ minutes })
        .toZonedDateTime(revision.timezone, { disambiguation: 'compatible' }).epochMilliseconds;
    for (const window of calendarDayPreview(calendar, date)) {
      const from = Math.max(start, instant(window.start));
      const until = Math.min(end, instant(window.end));
      if (until > from)
        bands.push({ start: from, end: until, label: window.label, scheduled: true });
    }
  }
  return bands.sort((a, b) => a.start - b.start);
}

/** Break visual lines at missing observation gaps. No interpolation, filling or unit conversion. */
export function numericTimelineSeries(
  samples: readonly NumericHistoryPoint[],
): Array<[number, number | null]> {
  const gaps = samples
    .slice(1)
    .map((p, i) => p.timestamp - samples[i]!.timestamp)
    .filter((g) => g > 0)
    .sort((a, b) => a - b);
  const typical = gaps.length ? gaps[Math.floor((gaps.length - 1) / 2)]! : 300000;
  const continuity = Math.min(300000, Math.max(30000, typical * 4));
  const result: Array<[number, number | null]> = [];
  samples.forEach((point, index) => {
    const previous = samples[index - 1];
    if (previous && point.timestamp - previous.timestamp > continuity)
      result.push([previous.timestamp + 1, null]);
    result.push([point.timestamp, point.value]);
  });
  return result;
}

export function timelineViewPreferences(value: unknown, measurementIds: readonly string[]) {
  const raw = value as { selected?: unknown; minutes?: unknown; alarms?: unknown } | null;
  return {
    selected: Array.isArray(raw?.selected)
      ? [
          ...new Set(
            raw.selected.filter(
              (id): id is string => typeof id === 'string' && measurementIds.includes(id),
            ),
          ),
        ].slice(0, 3)
      : measurementIds.slice(0, 2),
    minutes: [15, 60, 480, 1440].includes(Number(raw?.minutes)) ? Number(raw!.minutes) : 60,
    alarms: raw?.alarms === true,
  };
}

/** Focus presentation around an observed interval; does not calculate scheduled downtime or KPI values. */
export function timelineFocusWindow(
  interval: { start: number; end: number },
  rangeStart: number,
  rangeEnd: number,
): { start: number; end: number } | null {
  if (
    ![interval.start, interval.end, rangeStart, rangeEnd].every(Number.isFinite) ||
    rangeEnd <= rangeStart ||
    interval.end <= interval.start ||
    interval.end <= rangeStart ||
    interval.start >= rangeEnd
  )
    return null;
  const start = Math.max(rangeStart, interval.start),
    end = Math.min(rangeEnd, interval.end);
  const padding = Math.max(15000, (end - start) * 0.1);
  return { start: Math.max(rangeStart, start - padding), end: Math.min(rangeEnd, end + padding) };
}
