import {
  addCalendarDays,
  calendarMinutes,
  calendarRevisionForDate,
  calendarDayPreview,
  type ProductionCalendar,
  type CalendarRevision,
  type ProductionShift,
  type CalendarException,
} from './production-calendar.js';

export interface ScheduleEvent {
  id: string;
  title: string;
  start: string;
  end: string;
  allDay?: boolean;
  editable: boolean;
  display?: 'background';
  className: string;
  extendedProps: {
    shiftId?: string;
    exceptionId?: string;
    windowIndex?: number;
    originDate?: string;
    revisionId?: string;
    clipped?: boolean;
  };
}
export function minuteClock(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}
/** Seed a one-day override from the effective schedule, including excluded breaks. */
export function dayScheduleEntry(
  calendar: ProductionCalendar | undefined,
  date: string,
  id: string,
): CalendarException {
  const existing = calendarRevisionForDate(calendar, date)?.exceptions.find((e) => e.date === date);
  if (existing) return structuredClone(existing);
  return {
    id,
    date,
    reason: 'Custom production',
    windows: calendarDayPreview(calendar, date).map((w) => ({
      start: minuteClock(w.start),
      end: minuteClock(w.end),
    })),
  };
}
function dateTime(date: string, minute: number): string {
  return `${addCalendarDays(date, Math.floor(minute / 1440))}T${minuteClock(minute % 1440)}:00`;
}
/** Projection of configuration into calendar events, never telemetry or KPI calculation. */
export function scheduleEvents(
  calendar: ProductionCalendar | undefined,
  from: string,
  to: string,
  draftId?: string,
): ScheduleEvent[] {
  const events: ScheduleEvent[] = [];
  if (!from || !to) return events;
  // FullCalendar supplies bounded views; cap malformed requests defensively.
  let date = addCalendarDays(from, -1);
  for (let i = 0; date < to && i < 62; i++, date = addCalendarDays(date, 1)) {
    const revision = calendarRevisionForDate(calendar, date);
    if (!revision) continue;
    const editable = revision.id === draftId;
    const exception = revision.exceptions.find((e) => e.date === date);
    if (exception) {
      if (!exception.windows.length)
        events.push({
          id: `exception:${exception.id}`,
          title: exception.reason,
          start: date,
          end: addCalendarDays(date, 1),
          allDay: true,
          editable: false,
          className: 'schedule-closed',
          extendedProps: { exceptionId: exception.id, originDate: date, revisionId: revision.id },
        });
      exception.windows.forEach((w, index) =>
        events.push({
          id: `exception:${exception.id}:${index}`,
          title: exception.reason,
          start: dateTime(date, calendarMinutes(w.start)),
          end: dateTime(date, calendarMinutes(w.end, true)),
          editable,
          className: 'schedule-exception',
          extendedProps: {
            exceptionId: exception.id,
            windowIndex: index,
            originDate: date,
            revisionId: revision.id,
          },
        }),
      );
      continue;
    }
    for (const shift of revision.shifts.filter((s) =>
      s.days.includes(new Date(`${date}T12:00:00Z`).getUTCDay() || 7),
    )) {
      const start = calendarMinutes(shift.start);
      let end = calendarMinutes(shift.end, true);
      if (end < start) end += 1440;
      // A date exception or a new revision clips a crossing shift. Do not make a partial shift draggable.
      const tomorrow = addCalendarDays(date, 1);
      const next = calendarRevisionForDate(calendar, tomorrow);
      const clipped = end > 1440 && !!next?.exceptions.some((e) => e.date === tomorrow);
      events.push({
        id: `shift:${shift.id}:${date}`,
        title: shift.name,
        start: dateTime(date, start),
        end: dateTime(date, clipped ? 1440 : end),
        editable: editable && !clipped,
        className: 'schedule-shift',
        extendedProps: { shiftId: shift.id, originDate: date, revisionId: revision.id, clipped },
      });
      shift.breaks.forEach((b, index) => {
        let bs = calendarMinutes(b.start);
        if (bs < start) bs += 1440;
        let be = calendarMinutes(b.end, true);
        if (be <= bs && be < 1440) be += 1440;
        if (clipped && bs >= 1440) return;
        events.push({
          id: `break:${shift.id}:${date}:${index}`,
          title: 'Excluded break',
          start: dateTime(date, bs),
          end: dateTime(date, clipped ? Math.min(1440, be) : be),
          editable: false,
          display: 'background',
          className: 'schedule-break',
          extendedProps: { revisionId: revision.id },
        });
      });
    }
  }
  return events;
}
/** Editor scope: counts, lists and plotted periods use exactly one selected revision. */
export function scheduleRevisionEvents(
  calendar: ProductionCalendar | undefined,
  selected: CalendarRevision | undefined,
  from: string,
  to: string,
  draftId?: string,
): ScheduleEvent[] {
  if (!selected) return [];
  const revisions =
    draftId === selected.id
      ? [
          ...(calendar?.revisions ?? []).filter((r) => r.effectiveFrom < selected.effectiveFrom),
          selected,
        ]
      : (calendar?.revisions ?? []);
  return scheduleEvents({ schemaVersion: 1, revisions }, from, to, draftId).filter(
    (event) => event.extendedProps.revisionId === selected.id,
  );
}

/** Propose a recurring shift edit using the displayed wall-clock strings, independent of browser timezone. */
export function shiftedSchedule(
  shift: ProductionShift,
  originDate: string,
  startStr: string,
  endStr: string,
  moveBreaks: boolean,
): ProductionShift {
  const startDate = startStr.slice(0, 10);
  const endDate = endStr.slice(0, 10);
  const start = calendarMinutes(startStr.slice(11, 16));
  const end = calendarMinutes(endStr.slice(11, 16));
  const dayDifference =
    (Date.parse(`${endDate}T12:00:00Z`) - Date.parse(`${startDate}T12:00:00Z`)) / 86400000;
  const duration = dayDifference * 1440 + end - start;
  if (!Number.isFinite(duration) || duration <= 0 || duration > 1440)
    throw new Error('A shift must span more than zero and at most 24 hours.');
  const sourceDay = new Date(`${originDate}T12:00:00Z`).getUTCDay() || 7;
  const targetDay = new Date(`${startDate}T12:00:00Z`).getUTCDay() || 7;
  const delta = start - calendarMinutes(shift.start);
  const clock = (m: number) => minuteClock(((m % 1440) + 1440) % 1440);
  return {
    ...structuredClone(shift),
    start: minuteClock(start),
    end: end === 0 && dayDifference === 1 ? '24:00' : minuteClock(end),
    days: [...new Set(shift.days.map((d) => (d === sourceDay ? targetDay : d)))].sort(),
    breaks: moveBreaks
      ? shift.breaks.map((b) => ({
          start: clock(calendarMinutes(b.start) + delta),
          end: clock(calendarMinutes(b.end, true) + delta),
        }))
      : structuredClone(shift.breaks),
  };
}
