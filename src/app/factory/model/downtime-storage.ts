import { MAX_DOWNTIME_EVENTS_PER_DAY } from './downtime-review.js';
import type { DowntimeJournal } from './downtime-review.js';

/** Display references for the documented POC guard, never a client-side write policy. */
export const DOWNTIME_STORAGE_REFERENCE = {
  bytes: 180000,
  expandedBytes: 2 * 1024 * 1024,
  days: 62,
  eventsPerDay: MAX_DOWNTIME_EVENTS_PER_DAY,
} as const;

export function downtimeStorageUsage(journal: DowntimeJournal) {
  const bytes = new TextEncoder().encode(JSON.stringify(journal)).length;
  const days = journal.periods.length;
  const events = journal.periods.reduce((total, period) => total + period.events.length, 0);
  const revisions = journal.periods.reduce((total, period) => total + period.history.length, 0);
  const largestDay = Math.max(0, ...journal.periods.map((period) => period.events.length));
  const nearLimit =
    bytes >= DOWNTIME_STORAGE_REFERENCE.expandedBytes * 0.85 ||
    days >= DOWNTIME_STORAGE_REFERENCE.days * 0.85 ||
    largestDay >= DOWNTIME_STORAGE_REFERENCE.eventsPerDay * 0.85;
  return { bytes, days, events, revisions, largestDay, nearLimit };
}

/** Complete loaded journal, including revision evidence; not an import/restore or retention operation. */
export function downtimeReviewSnapshot(
  assetId: string,
  journal: DowntimeJournal,
  exportedAt: number,
) {
  if (
    !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(assetId) ||
    !Number.isSafeInteger(exportedAt) ||
    exportedAt < 0
  )
    throw new Error('Invalid review snapshot context.');
  return { schemaVersion: 1, assetId, exportedAt, journal: structuredClone(journal) };
}
