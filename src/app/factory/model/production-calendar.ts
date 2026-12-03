/** Configuration only. KPI time integration remains in ThingsBoard. */
export interface CalendarWindow {
  start: string;
  end: string;
}
export interface ProductionShift extends CalendarWindow {
  id: string;
  name: string;
  days: number[]; // ISO weekdays: Monday=1, Sunday=7. Shift start day.
  breaks: CalendarWindow[];
}
export interface CalendarException {
  id: string;
  date: string; // Local calendar day, including portions of overnight shifts.
  reason: string;
  windows: CalendarWindow[]; // Replaces the whole day; [] means no production.
}
export interface CalendarRevision {
  id: string;
  effectiveFrom: string;
  timezone: string;
  shifts: ProductionShift[];
  exceptions: CalendarException[];
}
export interface ProductionCalendar {
  schemaVersion: 1;
  revisions: CalendarRevision[];
}
export interface CalendarPreviewWindow {
  start: number;
  end: number;
  label: string;
}

export function validCalendarDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
export function calendarMinutes(value: unknown, end = false): number {
  if (end && value === '24:00') return 1440;
  if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return NaN;
  return Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
}
function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
function text(value: unknown): value is string {
  return typeof value === 'string' && !!value.trim() && value.length <= 128;
}
function intervalsOverlap(items: { start: number; end: number }[]): boolean {
  const sorted = [...items].sort((a, b) => a.start - b.start);
  return sorted.some((item, i) => i > 0 && item.start < sorted[i - 1]!.end);
}
function shiftBounds(shift: CalendarWindow): { start: number; end: number } {
  const start = calendarMinutes(shift.start);
  let end = calendarMinutes(shift.end, true);
  if (end < start) end += 1440;
  return { start, end };
}
function breakBounds(window: CalendarWindow, shiftStart: number): { start: number; end: number } {
  let start = calendarMinutes(window.start);
  let end = calendarMinutes(window.end, true);
  if (start < shiftStart) start += 1440;
  if (end <= start && end < 1440) end += 1440;
  return { start, end };
}
export function parseProductionCalendar(value: unknown): ProductionCalendar | undefined {
  if (value === undefined || value === null) return undefined;
  if (
    !record(value) ||
    value['schemaVersion'] !== 1 ||
    !Array.isArray(value['revisions']) ||
    !value['revisions'].length ||
    value['revisions'].length > 50
  )
    throw new Error('Calendar requires between 1 and 50 revisions.');
  let previous = '';
  const revisionIds = new Set<string>();
  for (const revision of value['revisions']) {
    if (
      !record(revision) ||
      !text(revision['id']) ||
      revisionIds.has(revision['id']) ||
      !validCalendarDate(revision['effectiveFrom']) ||
      revision['effectiveFrom'] <= previous
    )
      throw new Error('Calendar revisions need unique IDs and increasing effective dates.');
    revisionIds.add(revision['id']);
    previous = revision['effectiveFrom'];
    try {
      new Intl.DateTimeFormat('en', { timeZone: String(revision['timezone']) }).format();
    } catch {
      throw new Error('Choose a valid calendar timezone.');
    }
    if (
      !text(revision['timezone']) ||
      !Array.isArray(revision['shifts']) ||
      revision['shifts'].length > 50 ||
      !Array.isArray(revision['exceptions']) ||
      revision['exceptions'].length > 100
    )
      throw new Error('Calendar supports up to 50 shifts and 100 exceptions per revision.');
    const occupied: { start: number; end: number }[] = [];
    const ids = new Set<string>();
    for (const shift of revision['shifts']) {
      if (
        !record(shift) ||
        !text(shift['id']) ||
        ids.has(shift['id']) ||
        !text(shift['name']) ||
        !Array.isArray(shift['days']) ||
        !shift['days'].length ||
        new Set(shift['days']).size !== shift['days'].length ||
        !shift['days'].every((day) => Number.isInteger(day) && day >= 1 && day <= 7) ||
        !Array.isArray(shift['breaks']) ||
        shift['breaks'].length > 8
      )
        throw new Error('Each shift needs a name, unique ID and at least one weekday.');
      ids.add(shift['id']);
      const bounds = shiftBounds(shift as unknown as ProductionShift);
      if (
        !Number.isFinite(bounds.start) ||
        !Number.isFinite(bounds.end) ||
        bounds.end <= bounds.start
      )
        throw new Error('Enter valid shift times; start and end cannot be equal.');
      const breaks = shift['breaks'].map((window) => {
        if (!record(window)) throw new Error('Enter valid break times.');
        const b = breakBounds(window as unknown as CalendarWindow, bounds.start);
        if (
          !Number.isFinite(b.start) ||
          !Number.isFinite(b.end) ||
          b.start < bounds.start ||
          b.end > bounds.end ||
          b.end <= b.start
        )
          throw new Error('Breaks must fall inside their shift.');
        return b;
      });
      if (intervalsOverlap(breaks)) throw new Error('Breaks must not overlap.');
      for (const day of shift['days']) {
        const start = (day - 1) * 1440 + bounds.start;
        const end = (day - 1) * 1440 + bounds.end;
        occupied.push({ start, end: Math.min(end, 10080) });
        if (end > 10080) occupied.push({ start: 0, end: end - 10080 });
      }
    }
    if (intervalsOverlap(occupied))
      throw new Error('Weekly shifts must not overlap, including overnight shifts.');
    const dates = new Set<string>();
    for (const exception of revision['exceptions']) {
      if (
        !record(exception) ||
        !text(exception['id']) ||
        ids.has(exception['id']) ||
        !validCalendarDate(exception['date']) ||
        exception['date'] < revision['effectiveFrom'] ||
        dates.has(exception['date']) ||
        !text(exception['reason']) ||
        !Array.isArray(exception['windows']) ||
        exception['windows'].length > 8
      )
        throw new Error(
          'Exceptions need a reason and a unique date on or after the revision starts.',
        );
      dates.add(exception['date']);
      ids.add(exception['id']);
      const windows = exception['windows'].map((window) => {
        if (!record(window)) throw new Error('Enter valid exception times.');
        const start = calendarMinutes(window['start']);
        const end = calendarMinutes(window['end'], true);
        if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start)
          throw new Error('Exception windows must fit within one calendar day.');
        return { start, end };
      });
      if (intervalsOverlap(windows)) throw new Error('Exception windows must not overlap.');
    }
  }
  return structuredClone(value) as unknown as ProductionCalendar;
}
export function localCalendarDate(timezone: string, now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}
export function addCalendarDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
export function calendarRevisionForDate(
  calendar: ProductionCalendar | undefined,
  date: string,
): CalendarRevision | undefined {
  return calendar?.revisions.filter((r) => r.effectiveFrom <= date).at(-1);
}
/** Local wall-clock preview only; never integrates telemetry or computes a KPI. */
export function calendarDayPreview(
  calendar: ProductionCalendar | undefined,
  date: string,
): CalendarPreviewWindow[] {
  const revision = calendarRevisionForDate(calendar, date);
  if (!revision) return [];
  const exception = revision.exceptions.find((e) => e.date === date);
  if (exception)
    return exception.windows.map((w) => ({
      start: calendarMinutes(w.start),
      end: calendarMinutes(w.end, true),
      label: exception.reason,
    }));
  const windows: CalendarPreviewWindow[] = [];
  for (const offset of [-1, 0]) {
    const sourceDate = addCalendarDays(date, offset);
    const sourceRevision = calendarRevisionForDate(calendar, sourceDate);
    if (!sourceRevision || sourceRevision.exceptions.some((e) => e.date === sourceDate)) continue;
    const dow = new Date(`${sourceDate}T12:00:00Z`).getUTCDay() || 7;
    for (const shift of sourceRevision.shifts.filter((s) => s.days.includes(dow))) {
      const bounds = shiftBounds(shift);
      let segments = [bounds];
      for (const b of shift.breaks.map((w) => breakBounds(w, bounds.start))) {
        segments = segments.flatMap((s) =>
          b.end <= s.start || b.start >= s.end
            ? [s]
            : [
                { start: s.start, end: Math.min(b.start, s.end) },
                { start: Math.max(b.end, s.start), end: s.end },
              ].filter((s) => s.end > s.start),
        );
      }
      for (const s of segments) {
        const start = Math.max(0, s.start + offset * 1440);
        const end = Math.min(1440, s.end + offset * 1440);
        if (end > start) windows.push({ start, end, label: shift.name });
      }
    }
  }
  return windows.sort((a, b) => a.start - b.start);
}

/** Enforce append-only saved history, independent of the visual editor. */
export function validateCalendarAppend(
  previous: ProductionCalendar | undefined,
  next: ProductionCalendar,
): void {
  const count = previous?.revisions.length ?? 0;
  if (
    next.revisions.length !== count + 1 ||
    JSON.stringify(next.revisions.slice(0, count)) !== JSON.stringify(previous?.revisions ?? [])
  )
    throw new Error('Save a new calendar revision without modifying saved revisions.');
  const last = next.revisions.at(-1)!;
  if (previous && last.effectiveFrom < localCalendarDate(last.timezone))
    throw new Error('New revisions cannot change past reporting dates.');
}

/** Stop future scheduling without removing reporting history or overnight carryover. */
export function calendarWithoutSchedule(
  previous: ProductionCalendar,
  effectiveFrom: string,
  id: string,
): ProductionCalendar {
  const last = previous.revisions.at(-1)!;
  const next = parseProductionCalendar({
    schemaVersion: 1,
    revisions: [
      ...previous.revisions,
      {
        id,
        effectiveFrom,
        timezone: last.timezone,
        shifts: [],
        exceptions: [
          { id: `${id}-stop`, date: effectiveFrom, reason: 'Calendar removed', windows: [] },
        ],
      },
    ],
  })!;
  validateCalendarAppend(previous, next);
  return next;
}

/** Replace only today's/future plans; completed reporting dates remain immutable. */
export function calendarWithReplacement(
  previous: ProductionCalendar | undefined,
  revision: CalendarRevision,
  now = new Date(),
): ProductionCalendar {
  const next = parseProductionCalendar({
    schemaVersion: 1,
    revisions: [
      ...(previous?.revisions ?? []).filter((r) => r.effectiveFrom < revision.effectiveFrom),
      revision,
    ],
  })!;
  validateCalendarReplacement(previous, next, now);
  return next;
}
export function validateCalendarReplacement(
  previous: ProductionCalendar | undefined,
  next: ProductionCalendar,
  now = new Date(),
): void {
  const revision = next.revisions.at(-1)!;
  const timezone = previous?.revisions.at(-1)?.timezone ?? revision.timezone;
  if (revision.effectiveFrom < localCalendarDate(timezone, now))
    throw new Error('Choose today or a future date. Past schedules cannot be changed.');
  const preserved = (previous?.revisions ?? []).filter(
    (r) => r.effectiveFrom < revision.effectiveFrom,
  );
  if (
    next.revisions.length !== preserved.length + 1 ||
    JSON.stringify(next.revisions.slice(0, -1)) !== JSON.stringify(preserved)
  )
    throw new Error('Keep all schedules before the replacement date unchanged.');
  if (previous?.revisions.some((r) => r.id === revision.id))
    throw new Error('A replacement schedule needs a new revision ID.');
  if (previous && revision.timezone !== timezone)
    throw new Error('Keep the saved timezone when replacing a schedule.');
}

/** Insert/replace one upcoming plan while keeping all later plans intact. */
export function calendarWithPlanEdit(
  previous: ProductionCalendar | undefined,
  revision: CalendarRevision,
): ProductionCalendar {
  const next = parseProductionCalendar({
    schemaVersion: 1,
    revisions: [
      ...(previous?.revisions ?? []).filter((r) => r.effectiveFrom !== revision.effectiveFrom),
      revision,
    ].sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom)),
  })!;
  validateCalendarChange(previous, next);
  return next;
}
export function validateCalendarChange(
  previous: ProductionCalendar | undefined,
  next: ProductionCalendar,
  now = new Date(),
): void {
  if (previous && validFutureDateOverrides(previous, next, now)) return;
  const added = next.revisions.filter((r) => !previous?.revisions.some((old) => old.id === r.id));
  if (added.length === 1) {
    const revision = added[0]!;
    const timezone = previous?.revisions.at(-1)?.timezone ?? revision.timezone;
    const expected = [
      ...(previous?.revisions ?? []).filter((r) => r.effectiveFrom !== revision.effectiveFrom),
      revision,
    ].sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
    if (
      revision.effectiveFrom >= localCalendarDate(timezone, now) &&
      revision.timezone === timezone &&
      JSON.stringify(next.revisions) === JSON.stringify(expected)
    )
      return;
  }
  validateCalendarReplacement(previous, next, now);
}

/** Only date overrides may change across pending plans; past definitions stay exact. */
function validFutureDateOverrides(
  previous: ProductionCalendar,
  next: ProductionCalendar,
  now: Date,
): boolean {
  const today = localCalendarDate(previous.revisions.at(-1)!.timezone, now);
  const added = next.revisions.filter((r) => !previous.revisions.some((old) => old.id === r.id));
  if (added.length > 1 || next.revisions.length !== previous.revisions.length + added.length)
    return false;
  for (const old of previous.revisions) {
    const revision = next.revisions.find((r) => r.id === old.id);
    if (!revision) return false;
    if (old.effectiveFrom < today) {
      if (JSON.stringify(old) !== JSON.stringify(revision)) return false;
    } else if (
      JSON.stringify({ ...old, exceptions: [] }) !==
        JSON.stringify({ ...revision, exceptions: [] }) ||
      JSON.stringify(old.exceptions.filter((e) => e.date < today)) !==
        JSON.stringify(revision.exceptions.filter((e) => e.date < today))
    )
      return false;
  }
  const inserted = added[0];
  if (inserted) {
    const source = calendarRevisionForDate(previous, inserted.effectiveFrom);
    if (
      !source ||
      inserted.effectiveFrom < today ||
      previous.revisions.some((r) => r.effectiveFrom === inserted.effectiveFrom) ||
      inserted.timezone !== source.timezone ||
      JSON.stringify(inserted.shifts) !== JSON.stringify(source.shifts)
    )
      return false;
  }
  return true;
}

/** Expand an inclusive closure range into the existing whole-day exception contract. */
export function calendarWithHoliday(
  previous: ProductionCalendar,
  from: string,
  to: string,
  reason: string,
  id: () => string,
  now = new Date(),
): ProductionCalendar {
  if (!validCalendarDate(from) || !validCalendarDate(to) || to < from)
    throw new Error('Choose a valid start and end date.');
  if (!text(reason.trim())) throw new Error('Enter a holiday or shutdown name.');
  if (from < localCalendarDate(previous.revisions.at(-1)!.timezone, now))
    throw new Error('Completed days are read-only. Choose today or a future date.');
  const count = (Date.parse(to + 'T12:00:00Z') - Date.parse(from + 'T12:00:00Z')) / 86400000 + 1;
  if (count > 100) throw new Error('Select at most 100 days per holiday period.');
  const next = structuredClone(previous);
  const source = calendarRevisionForDate(next, from);
  if (!source) throw new Error('Configure a production schedule before adding holidays.');
  if (source.effectiveFrom !== from) {
    next.revisions.push({
      ...structuredClone(source),
      id: id(),
      effectiveFrom: from,
      exceptions: source.exceptions.filter((e) => e.date >= from),
    });
    next.revisions.sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
  }
  for (let date = from; date <= to; date = addCalendarDays(date, 1)) {
    const revision = calendarRevisionForDate(next, date)!;
    const existing = revision.exceptions.find((e) => e.date === date);
    revision.exceptions = [
      ...revision.exceptions.filter((e) => e.date !== date),
      { id: existing?.id ?? id(), date, reason: reason.trim(), windows: [] },
    ].sort((a, b) => a.date.localeCompare(b.date));
  }
  const parsed = parseProductionCalendar(next)!;
  validateCalendarChange(previous, parsed, now);
  return parsed;
}
