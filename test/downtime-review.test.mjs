import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseDowntimeJournal,
  matchingDowntimePeriods,
  latestAnnotation,
  reasonBreakdown,
  reviewEventRows,
} from '../dist/app/factory/model/downtime-review.js';
const e = { id: 'a'.repeat(64), start: 100, end: 1000, state: 'STOPPED', seconds: 0.9 };
const p = {
  periodId: '2026-09-30',
  reportFingerprint: 'fingerprint',
  reportRevision: 1,
  calendarRevision: 'r1',
  timezone: 'UTC',
  periodStart: 0,
  periodEnd: 2000,
  downtimeSeconds: 0.9,
  status: 'READY',
  events: [e],
  history: [],
};
const a = {
  eventId: e.id,
  revision: 1,
  reasonId: 'BREAKDOWN',
  note: 'test',
  requestId: 'r1',
  actorId: 'u1',
  actorLabel: 'Operator',
  at: 123,
};
const journal = (period = p) => ({ schemaVersion: 1, revision: 1, periods: [period] });
test('Downtime validation accepts authoritative intervals and rejects overlap/mismatch', () => {
  assert.ok(parseDowntimeJournal(journal()));
  for (const change of [
    { events: [e, e] },
    { downtimeSeconds: 1 },
    { events: [{ ...e, state: 'RUNNING' }] },
    { events: [{ ...e, seconds: 1 }] },
  ])
    assert.throws(() => parseDowntimeJournal(journal({ ...p, ...change })));
});
test('Reason corrections retain revisions and clearing becomes Unassigned', () => {
  const period = { ...p, history: [a, { ...a, revision: 2, reasonId: null, requestId: 'r2' }] };
  assert.ok(parseDowntimeJournal(journal(period)));
  assert.equal(latestAnnotation(period, e).revision, 2);
  assert.equal(reasonBreakdown([period])[0].label, 'Unassigned');
  assert.equal(reasonBreakdown([period])[0].seconds, 0.9);
});
test('Audit history rejects skipped revisions and orphan event references', () => {
  for (const history of [[{ ...a, revision: 2 }], [{ ...a, eventId: 'missing' }], [a, a]])
    assert.throws(() => parseDowntimeJournal(journal({ ...p, history })));
});
test('Breakdown groups only ready known intervals, preserving unassigned duration', () => {
  const rows = reasonBreakdown([
    { ...p, history: [a] },
    { ...p, status: 'PROCESSING', events: [], history: [] },
  ]);
  assert.deepEqual(rows, [{ reasonId: 'BREAKDOWN', label: 'Breakdown', seconds: 0.9, count: 1 }]);
});

test('Review drill-down spans all completed days and retains period context', () => {
  const next = {
    ...p,
    periodId: '2026-10-01',
    events: [{ ...e, id: 'b'.repeat(64) }],
    history: [],
  };
  const rows = reviewEventRows(
    [{ ...p, history: [a] }, next, { ...next, status: 'PROCESSING' }],
    'all',
  );
  assert.equal(rows.length, 2);
  assert.equal(rows[1].period.periodId, '2026-10-01');
  assert.equal(reviewEventRows([{ ...p, history: [a] }, next], 'all', 'BREAKDOWN').length, 1);
  assert.equal(
    reviewEventRows([{ ...p, history: [a] }, next], 'all', '', true)[0].period.periodId,
    '2026-10-01',
  );
  assert.equal(reviewEventRows([p, next], '2026-10-01').length, 1);
});

test('operator review rejects detail from changed reports or timezone, and retains exact frozen events', () => {
  const report = { ...p };
  assert.equal(matchingDowntimePeriods(journal(), [report])[0].events[0], e);
  for (const patch of [
    { reportRevision: 2 },
    { calendarRevision: 'changed' },
    { timezone: 'Europe/Oslo' },
    { periodEnd: 3000 },
    { downtimeSeconds: 0 },
  ]) {
    assert.equal(matchingDowntimePeriods(journal(), [{ ...report, ...patch }]).length, 0);
  }
});

test('dense completed days support up to 10,000 exact intervals without merging or dropping events', () => {
  const events = Array.from({ length: 10000 }, (_, i) => ({
    id: i.toString(16).padStart(64, '0'),
    start: i * 2,
    end: i * 2 + 1,
    state: 'STOPPED',
    seconds: 0.001,
  }));
  const day = { ...p, periodStart: 0, periodEnd: 30000, downtimeSeconds: 10, events, history: [] };
  const journal = { schemaVersion: 1, revision: 1, periods: [day] };
  assert.equal(parseDowntimeJournal(journal).periods[0].events.length, 10000);
  const beyond = structuredClone(journal);
  beyond.periods[0].events.push({
    id: 'f'.repeat(64),
    start: 20000,
    end: 20001,
    state: 'STOPPED',
    seconds: 0.001,
  });
  assert.throws(() => parseDowntimeJournal(beyond));
  assert.equal(journal.periods[0].events.length, 10000);
});
