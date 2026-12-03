import type { DailyAvailability } from './daily-availability.js';
export const MAX_DOWNTIME_EVENTS_PER_DAY = 10000;
export const DOWNTIME_REASONS = [
  { id: 'MAINTENANCE', label: 'Maintenance' },
  { id: 'MATERIAL', label: 'Waiting for material' },
  { id: 'SETUP', label: 'Setup' },
  { id: 'BREAKDOWN', label: 'Breakdown' },
  { id: 'OTHER', label: 'Other' },
] as const;
export type DowntimeReason = (typeof DOWNTIME_REASONS)[number]['id'];
export interface DowntimeEvent {
  id: string;
  start: number;
  end: number;
  state: 'IDLE' | 'STOPPED' | 'SETUP' | 'FAULT';
  seconds: number;
}
export interface DowntimeAnnotation {
  eventId: string;
  revision: number;
  reasonId: DowntimeReason | null;
  note: string;
  requestId: string;
  actorId: string;
  actorLabel: string;
  at: number;
}
export interface DowntimePeriod {
  periodId: string;
  reportFingerprint: string;
  reportRevision: number;
  calendarRevision: string;
  timezone: string;
  periodStart: number;
  periodEnd: number;
  downtimeSeconds: number;
  status: 'READY' | 'PROCESSING';
  events: DowntimeEvent[];
  history: DowntimeAnnotation[];
  processedThrough?: number;
}
export interface DowntimeJournal {
  schemaVersion: 1;
  revision: number;
  periods: DowntimePeriod[];
}
const record = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);
const integer = (v: unknown): v is number => Number.isSafeInteger(v) && Number(v) >= 0;
export function parseDowntimeJournal(v: unknown): DowntimeJournal {
  if (
    !record(v) ||
    v['schemaVersion'] !== 1 ||
    !integer(v['revision']) ||
    !Array.isArray(v['periods']) ||
    v['periods'].length > 62
  )
    throw new Error('Invalid downtime review data.');
  const dates = new Set<string>();
  for (const p of v['periods']) {
    if (
      !record(p) ||
      typeof p['periodId'] !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(p['periodId']) ||
      dates.has(p['periodId']) ||
      typeof p['reportFingerprint'] !== 'string' ||
      typeof p['calendarRevision'] !== 'string' ||
      !integer(p['reportRevision']) ||
      !integer(p['periodStart']) ||
      !integer(p['periodEnd']) ||
      p['periodEnd'] <= p['periodStart'] ||
      typeof p['timezone'] !== 'string' ||
      typeof p['downtimeSeconds'] !== 'number' ||
      !Number.isFinite(p['downtimeSeconds']) ||
      p['downtimeSeconds'] < 0 ||
      !['READY', 'PROCESSING'].includes(String(p['status'])) ||
      !Array.isArray(p['events']) ||
      p['events'].length > MAX_DOWNTIME_EVENTS_PER_DAY ||
      !Array.isArray(p['history'])
    )
      throw new Error('Invalid downtime period.');
    if (
      p['processedThrough'] !== undefined &&
      (!integer(p['processedThrough']) ||
        p['processedThrough'] < p['periodStart'] ||
        p['processedThrough'] > p['periodEnd'])
    )
      throw new Error('Invalid downtime progress.');
    dates.add(p['periodId']);
    const ids = new Set<string>();
    let end = p['periodStart'];
    let seconds = 0;
    for (const e of p['events']) {
      if (
        !record(e) ||
        typeof e['id'] !== 'string' ||
        !/^[a-f0-9]{64}$/.test(e['id']) ||
        ids.has(e['id']) ||
        !integer(e['start']) ||
        !integer(e['end']) ||
        e['start'] < end ||
        e['end'] <= e['start'] ||
        e['end'] > p['periodEnd'] ||
        !['IDLE', 'STOPPED', 'SETUP', 'FAULT'].includes(String(e['state'])) ||
        e['seconds'] !== (e['end'] - e['start']) / 1000
      )
        throw new Error('Invalid downtime interval.');
      ids.add(e['id']);
      end = e['end'];
      seconds += Number(e['seconds']);
    }
    if (p['status'] === 'READY' && Math.abs(seconds - p['downtimeSeconds']) > 0.01)
      throw new Error('Downtime detail does not match the report.');
    const revisions = new Map<string, number>();
    const requests = new Set<string>();
    for (const a of p['history']) {
      if (
        !record(a) ||
        typeof a['eventId'] !== 'string' ||
        !ids.has(a['eventId']) ||
        a['revision'] !== (revisions.get(a['eventId']) || 0) + 1 ||
        (a['reasonId'] !== null && !DOWNTIME_REASONS.some((r) => r.id === a['reasonId'])) ||
        typeof a['note'] !== 'string' ||
        a['note'].length > 500 ||
        !integer(a['at']) ||
        typeof a['actorId'] !== 'string' ||
        typeof a['actorLabel'] !== 'string' ||
        typeof a['requestId'] !== 'string' ||
        requests.has(a['requestId'])
      )
        throw new Error('Invalid reason history.');
      revisions.set(a['eventId'], Number(a['revision']));
      requests.add(a['requestId']);
    }
  }
  return v as unknown as DowntimeJournal;
}
export function latestAnnotation(p: DowntimePeriod, e: DowntimeEvent) {
  return p.history.filter((a) => a.eventId === e.id).at(-1);
}
export function reasonName(id: DowntimeReason | null | undefined) {
  return DOWNTIME_REASONS.find((r) => r.id === id)?.label ?? 'Unassigned';
}
/** Presentation grouping of already calculated, scheduled server intervals; no state/calendar integration. */
export function reasonBreakdown(periods: readonly DowntimePeriod[]) {
  const groups = new Map<
    string,
    { reasonId: DowntimeReason | null; label: string; seconds: number; count: number }
  >();
  for (const p of periods.filter((p) => p.status === 'READY'))
    for (const e of p.events) {
      const id = latestAnnotation(p, e)?.reasonId ?? null;
      const key = id ?? 'UNASSIGNED';
      const row = groups.get(key) ?? { reasonId: id, label: reasonName(id), seconds: 0, count: 0 };
      row.seconds += e.seconds;
      row.count++;
      groups.set(key, row);
    }
  return [...groups.values()].sort(
    (a, b) => b.seconds - a.seconds || a.label.localeCompare(b.label),
  );
}

/** Review queue over server-frozen events; never generates downtime boundaries. */
export function reviewEventRows(
  periods: readonly DowntimePeriod[],
  day = 'all',
  reason = '',
  unassignedOnly = false,
) {
  return periods
    .filter((p) => p.status === 'READY' && (day === 'all' || p.periodId === day))
    .flatMap((period) =>
      period.events.map((event) => ({
        period,
        event,
        annotation: latestAnnotation(period, event),
      })),
    )
    .filter(
      (row) =>
        (!unassignedOnly || !row.annotation?.reasonId) &&
        (!reason || (row.annotation?.reasonId ?? 'unassigned') === reason),
    );
}

/** Queue counts describe frozen records, never inferred operational state or KPI values. */
export function reviewSummary(periods: readonly DowntimePeriod[]) {
  const ready = periods.filter((period) => period.status === 'READY');
  const rows = reviewEventRows(ready);
  const unassigned = rows.filter((row) => !row.annotation?.reasonId).length;
  return {
    days: ready.length,
    intervals: rows.length,
    assigned: rows.length - unassigned,
    unassigned,
    // Empty days need no classification and are not advertised as fully assigned.
    assignedDays: ready.filter(
      (period) =>
        period.events.length > 0 &&
        period.events.every((event) => !!latestAnnotation(period, event)?.reasonId),
    ).length,
  };
}

/** Match frozen server detail to the current authoritative report, without deriving downtime. */
export function matchingDowntimePeriods(
  journal: DowntimeJournal | null,
  reports: readonly DailyAvailability[],
) {
  return (journal?.periods ?? []).filter((p) =>
    reports.some(
      (r) =>
        r.periodId === p.periodId &&
        r.reportRevision === p.reportRevision &&
        r.calendarRevision === p.calendarRevision &&
        r.timezone === p.timezone &&
        r.periodStart === p.periodStart &&
        r.periodEnd === p.periodEnd &&
        Math.abs(r.downtimeSeconds - p.downtimeSeconds) < 0.01,
    ),
  );
}
