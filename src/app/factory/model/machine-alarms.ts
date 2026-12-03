export interface MachineAlarm {
  id: { id: string };
  type: string;
  severity: 'CRITICAL' | 'MAJOR' | 'MINOR' | 'WARNING' | 'INDETERMINATE';
  status: 'ACTIVE_UNACK' | 'ACTIVE_ACK' | 'CLEARED_UNACK' | 'CLEARED_ACK';
  startTs: number;
  endTs: number;
  createdTime: number;
  ackTs?: number;
  details?: unknown;
}
export function parseMachineAlarm(raw: unknown): MachineAlarm {
  const a = raw as MachineAlarm;
  if (
    !a ||
    !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(a.id?.id) ||
    typeof a.type !== 'string' ||
    !['CRITICAL', 'MAJOR', 'MINOR', 'WARNING', 'INDETERMINATE'].includes(a.severity) ||
    !['ACTIVE_UNACK', 'ACTIVE_ACK', 'CLEARED_UNACK', 'CLEARED_ACK'].includes(a.status) ||
    !Number.isSafeInteger(a.startTs) ||
    a.startTs < 0 ||
    !Number.isSafeInteger(a.createdTime) ||
    a.createdTime < 0 ||
    !Number.isSafeInteger(a.endTs) ||
    a.endTs < 0 ||
    (a.ackTs !== undefined && (!Number.isSafeInteger(a.ackTs) || a.ackTs < 0))
  )
    throw new Error('Invalid alarm response.');
  return a;
}

export type AlarmListSort = 'newest' | 'oldest' | 'severity';
export interface AlarmListOptions {
  search?: string;
  sort?: AlarmListSort;
}
/** Native ThingsBoard filters apply before pagination, never to just the loaded page. */
export function alarmQueryParameters(options: AlarmListOptions = {}) {
  const search = (options.search ?? '').trim();
  if (search.length > 256) throw new Error('Use a search of 256 characters or fewer.');
  const sort = options.sort ?? 'newest';
  if (!['newest', 'oldest', 'severity'].includes(sort)) throw new Error('Invalid alarm sort.');
  return {
    textSearch: search,
    sortProperty: sort === 'severity' ? 'severity' : 'startTs',
    sortOrder: sort === 'oldest' || sort === 'severity' ? 'ASC' : 'DESC',
  };
}
/** A bounded, escaped text preview. Alarm details are never rendered as HTML. */
export function alarmDetailsText(details: unknown): { text: string; truncated: boolean } {
  if (details === undefined || details === null) return { text: '', truncated: false };
  const text = typeof details === 'string' ? details : JSON.stringify(details, null, 2);
  if (!text || text === '{}') return { text: '', truncated: false };
  return { text: text.slice(0, 32768), truncated: text.length > 32768 };
}
export function alarmInvestigationRange(alarm: MachineAlarm, now: number) {
  return {
    view: 'timeline',
    from: Math.max(0, alarm.startTs - 300000),
    to: Math.max(alarm.startTs, Math.min(now, alarm.startTs + 3600000)),
  };
}

/** Recorded alarm events use native createdTime, matching the native history query basis. */
export function alarmTimelineEvents(alarms: readonly MachineAlarm[], start: number, end: number) {
  const seen = new Set<string>();
  return alarms
    .filter((alarm) => {
      if (seen.has(alarm.id.id) || alarm.createdTime < start || alarm.createdTime >= end)
        return false;
      seen.add(alarm.id.id);
      return true;
    })
    .sort((a, b) => a.createdTime - b.createdTime || a.id.id.localeCompare(b.id.id));
}

export interface AlarmViewScope {
  assetId: string | null;
  invalidAsset: boolean;
  status: string;
  search: string;
  sort: AlarmListSort;
  page: number;
}
export function alarmViewScope(params: { get(key: string): string | null }): AlarmViewScope {
  const asset = params.get('asset');
  const validAsset =
    asset !== null && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(asset);
  const status = params.get('status') || 'ACTIVE';
  const sort = params.get('sort') || 'newest';
  const page = Number(params.get('page') || 0);
  return {
    assetId: validAsset ? asset!.toLowerCase() : null,
    invalidAsset: asset !== null && !validAsset,
    status: ['ACTIVE', 'UNACK', 'CLEARED', 'ANY'].includes(status) ? status : 'ACTIVE',
    search: (params.get('search') || '').trim().slice(0, 256),
    sort: ['newest', 'oldest', 'severity'].includes(sort) ? (sort as AlarmListSort) : 'newest',
    page: Number.isSafeInteger(page) && page >= 0 && page <= 1000000 ? page : 0,
  };
}

/** Presentation filter context only; nulls clear previously applied optional query fields. */
export function alarmScopeQuery(
  scope: AlarmViewScope,
  nested = false,
): Record<string, string | number | null> {
  const values: Record<string, string | number | null> = {
    asset: scope.assetId,
    status: scope.status === 'ACTIVE' ? null : scope.status,
    search: scope.search || null,
    sort: scope.sort === 'newest' ? null : scope.sort,
    page: scope.page || null,
  };
  return nested
    ? Object.fromEntries(
        Object.entries(values).map(([key, value]) => [
          'alarm' + key[0]!.toUpperCase() + key.slice(1),
          value,
        ]),
      )
    : values;
}

/** Readable reported fields; nested/large diagnostic data remains in the technical disclosure. */
export function alarmDetailRows(details: unknown): Array<{ label: string; value: string }> {
  if (!details || typeof details !== 'object' || Array.isArray(details)) return [];
  return Object.entries(details)
    .filter(([, value]) => value === null || ['string', 'number', 'boolean'].includes(typeof value))
    .slice(0, 12)
    .map(([key, value]) => {
      const label = key
        .replace(/([a-z])([A-Z])/g, '$1 $2')
        .replaceAll('_', ' ')
        .slice(0, 128);
      const text = value === null ? '—' : String(value);
      return {
        label: label.charAt(0).toUpperCase() + label.slice(1),
        value: text.length > 512 ? text.slice(0, 512) + '…' : text,
      };
    });
}
