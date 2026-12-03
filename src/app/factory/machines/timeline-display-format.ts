import type { StateHistorySegment } from '../model/state-history';
export function timelineRangeCaption(range: { start: number; end: number }, timezone: string) {
  if (!range.start) return '';
  const date = new Intl.DateTimeFormat(undefined, {
    timeZone: timezone,
    month: 'short',
    day: 'numeric',
  });
  const time = new Intl.DateTimeFormat(undefined, {
    timeZone: timezone,
    hourCycle: 'h23',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  return (
    date.format(range.start) +
    ' · ' +
    time.format(range.start) +
    ' – ' +
    (date.format(range.start) === date.format(range.end) ? '' : date.format(range.end) + ' · ') +
    time.format(range.end)
  );
}
export function intervalDuration(interval: StateHistorySegment) {
  const seconds = Math.floor((interval.end - interval.start) / 1000);
  return seconds < 1
    ? '<1s'
    : seconds < 60
      ? seconds + 's'
      : seconds < 3600
        ? Math.floor(seconds / 60) + 'm ' + (seconds % 60) + 's'
        : Math.floor(seconds / 3600) + 'h ' + Math.floor((seconds % 3600) / 60) + 'm';
}
export function timelineDateTime(ts: number, timezone: string) {
  return new Intl.DateTimeFormat(undefined, {
    timeZone: timezone,
    month: 'short',
    day: 'numeric',
    hourCycle: 'h23',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(ts);
}
export function timelineTime(ts: number, timezone: string, shortRange: boolean): string {
  return ts
    ? new Intl.DateTimeFormat(undefined, {
        timeZone: timezone,
        hourCycle: 'h23',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        ...(shortRange ? { second: '2-digit' as const } : {}),
      }).format(ts)
    : '';
}
