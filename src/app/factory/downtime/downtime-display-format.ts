import type { DowntimePeriod } from '../model/downtime-review';

export function downtimeDuration(seconds: number) {
  const s = Math.round(seconds);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  return m < 60 ? `${m}m ${s % 60}s` : `${Math.floor(m / 60)}h ${m % 60}m ${s % 60}s`;
}
export function downtimeTime(at: number, p: DowntimePeriod) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: p.timezone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(at);
}
