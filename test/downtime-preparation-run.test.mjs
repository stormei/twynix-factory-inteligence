import test from 'node:test';
import assert from 'node:assert/strict';
import { runDowntimePreparation } from '../dist/app/core/api/downtime-preparation-run.js';
const journal = (day, status = 'PROCESSING') => ({ schemaVersion: 1, revision: 1, periods: [{ periodId: day, status }] });
const options = (changes = {}) => ({ days: ['2026-10-04'], prepare: async (day) => journal(day, 'READY'), isActive: () => true, shouldPause: () => false, onBatch: () => {}, onSaved: () => {}, ...changes });
test('Pause waits for the current save and never starts a second batch', async () => {
  let release, pause = false, calls = 0;
  const saved = [];
  const pending = runDowntimePreparation(options({ prepare: () => { calls++; return new Promise((resolve) => { release = resolve; }); }, shouldPause: () => pause, onSaved: (value) => saved.push(value) }));
  pause = true;
  assert.equal(saved.length, 0);
  release(journal('2026-10-04'));
  assert.equal(await pending, 'paused');
  assert.equal(calls, 1);
  assert.equal(saved[0].periods[0].status, 'PROCESSING');
});
test('Changing the asset during a batch never applies its result to the new view', async () => {
  let release, active = true, applied = 0;
  const pending = runDowntimePreparation(options({ prepare: () => new Promise((resolve) => { release = resolve; }), isActive: () => active, onSaved: () => applied++ }));
  active = false;
  release(journal('2026-10-04', 'READY'));
  assert.equal(await pending, 'cancelled');
  assert.equal(applied, 0);
});
test('A bounded run resumes across server batches and counts only confirmed requested days', async () => {
  const calls = [], progress = [], completed = [];
  const status = ['PROCESSING', 'READY', 'READY'];
  assert.equal(await runDowntimePreparation(options({ days: ['2026-10-03', '2026-10-04'], prepare: async (day) => { calls.push(day); return journal(day, status[calls.length - 1]); }, onBatch: (day, batch) => progress.push([day, batch]), onSaved: (_, count) => completed.push(count) })), 'ready');
  assert.deepEqual(calls, ['2026-10-03', '2026-10-03', '2026-10-04']);
  assert.deepEqual(completed, [0, 1, 2]);
  assert.equal(progress[2][1], 1);
});
test('Processing stops at 100 batches and a failed save never reports a completed day', async () => {
  let calls = 0, applied = 0;
  await assert.rejects(runDowntimePreparation(options({ prepare: async (day) => { calls++; return journal(day); } })), /limit reached/);
  assert.equal(calls, 100);
  await assert.rejects(runDowntimePreparation(options({ prepare: async () => { throw new Error('Storage full'); }, onSaved: () => applied++ })), /Storage full/);
  assert.equal(applied, 0);
});
