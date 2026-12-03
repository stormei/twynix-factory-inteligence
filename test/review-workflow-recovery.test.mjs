import test from 'node:test';
import assert from 'node:assert/strict';
import { comparisonSelection, authorizedComparisonSelection } from '../dist/app/factory/model/asset-comparison.js';
import { reviewSummary, parseDowntimeJournal } from '../dist/app/factory/model/downtime-review.js';
const id = '9e4d14c0-bef6-11f1-9ed8-e7987367a071';
const other = '986a0300-bef7-11f1-9ed8-e7987367a071';
test('Comparison URL distinguishes default scope, explicit empty and duplicate selection', () => {
  assert.equal(comparisonSelection(null), null);
  assert.deepEqual(comparisonSelection(''), []);
  assert.deepEqual(comparisonSelection(`${id},${id.toUpperCase()}`), [id]);
  assert.deepEqual(authorizedComparisonSelection(null, [id, other]), [id, other]);
  assert.deepEqual(authorizedComparisonSelection([], [id, other]), []);
});
test('Inaccessible comparison scope never expands to other authorized assets', () => {
  assert.deepEqual(authorizedComparisonSelection([id], [other]), []);
  assert.deepEqual(authorizedComparisonSelection([id, other], [other]), [other]);
  assert.deepEqual(comparisonSelection('not-an-asset'), []);
  assert.deepEqual(comparisonSelection(Array(21).fill(id).join(',')), []);
  assert.equal(authorizedComparisonSelection(null, Array(22).fill(id)).length, 20);
});
const event = { id: 'a'.repeat(64), start: 1000, end: 2000, state: 'STOPPED', seconds: 1 };
const period = (changes = {}) => ({
  periodId: '2026-10-04', reportFingerprint: 'f', reportRevision: 1,
  calendarRevision: 'r', timezone: 'UTC', periodStart: 0, periodEnd: 3000,
  downtimeSeconds: 1, status: 'READY', events: [event], history: [], ...changes,
});
const annotation = (changes = {}) => ({ eventId: event.id, revision: 1, reasonId: 'OTHER',
  note: '', requestId: 'r1', actorId: 'u1', actorLabel: 'Admin', at: 3000, ...changes });
test('Empty downtime days require no assignment and processing days contribute no events', () => {
  const summary = reviewSummary([
    period({ downtimeSeconds: 0, events: [] }),
    period({ status: 'PROCESSING' }),
  ]);
  assert.deepEqual(summary, { days: 1, intervals: 0, assigned: 0, unassigned: 0, assignedDays: 0 });
});
test('Review counts use the latest audited correction including a cleared reason', () => {
  assert.equal(reviewSummary([period({ history: [annotation()] })]).assigned, 1);
  const summary = reviewSummary([period({ history: [annotation(), annotation({ revision: 2, reasonId: null, requestId: 'r2' })] })]);
  assert.equal(summary.assigned, 0);
  assert.equal(summary.unassigned, 1);
  assert.equal(summary.assignedDays, 0);
});
test('Review progress must be a bounded server cursor and never enters ready event counts', () => {
  const journal = (cursor) => ({ schemaVersion: 1, revision: 1, periods: [period({ status: 'PROCESSING', events: [], processedThrough: cursor })] });
  assert.equal(parseDowntimeJournal(journal(1000)).periods[0].processedThrough, 1000);
  for (const cursor of [-1, 3001, NaN, Infinity, '1000'])
    assert.throws(() => parseDowntimeJournal(journal(cursor)), /progress/);
});

test('Handover filters use saved resolution, search the author, and preserve journal order', async () => {
  const { filterMachineNotes } = await import('../dist/app/factory/model/machine-notes.js');
  const notes = [
    { id: 'b', kind: 'HANDOVER', text: 'Check coolant supply', actorLabel: 'Alex', at: 20 },
    { id: 'c', kind: 'NOTE', text: 'Tooling changed', actorLabel: 'Robin', at: 30 },
    { id: 'a', kind: 'HANDOVER', text: 'Review material', actorLabel: 'Alex', at: 10, resolvedAt: 40 },
  ];
  assert.deepEqual(filterMachineNotes(notes, 'all').map((n) => n.id), ['c', 'b', 'a']);
  assert.deepEqual(filterMachineNotes(notes, 'open').map((n) => n.id), ['b']);
  assert.deepEqual(filterMachineNotes(notes, 'resolved').map((n) => n.id), ['a']);
  assert.deepEqual(filterMachineNotes(notes, 'notes', ' robin ').map((n) => n.id), ['c']);
  assert.deepEqual(filterMachineNotes(notes, 'all', 'Coolant').map((n) => n.id), ['b']);
  assert.deepEqual(notes.map((n) => n.id), ['b', 'c', 'a']);
});
