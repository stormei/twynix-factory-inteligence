import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { decodeDowntimeStorage } from '../dist/app/factory/model/downtime-journal-storage.js';
const require = createRequire(import.meta.url);
const {
  encodeJournal,
  decodeJournal,
} = require('../tools/monitoring-release/proxy/downtime-journal-storage.js');
const { createHash } = require('node:crypto');
const hash = (v) => createHash('sha256').update(JSON.stringify(v)).digest('hex');
function fixture() {
  const p = { periodId: '2026-10-30', reportRevision: 1, events: [], history: [] };
  p.events = Array.from({ length: 10000 }, (_, i) => {
    const start = i * 2,
      end = start + 1,
      state = 'STOPPED';
    return {
      start,
      end,
      state,
      id: hash([p.periodId, p.reportRevision, start, end, state]),
      seconds: 0.001,
    };
  });
  return { schemaVersion: 1, revision: 2, periods: [p] };
}
test('dense journal packs reversibly under the unchanged stored and expanded guards', async () => {
  const j = fixture(),
    original = structuredClone(j),
    encoded = encodeJournal(j);
  assert.equal(encoded.schemaVersion, 3);
  assert.equal(encoded.encoding, 'gzip-base64-event-tuples-v1');
  assert.ok(Buffer.byteLength(JSON.stringify(encoded)) <= 180000);
  assert.equal(JSON.stringify(decodeJournal(encoded)), JSON.stringify(j));
  assert.equal(JSON.stringify(await decodeDowntimeStorage(encoded)), JSON.stringify(j));
  assert.deepEqual(j, original);
});
test('nonstandard key order and arbitrary legacy IDs are preserved exactly', async () => {
  const j = fixture();
  j.periods[0].events = j.periods[0].events.map((e) => ({
    id: e.id,
    state: e.state,
    start: e.start,
    end: e.end,
    seconds: e.seconds,
  }));
  j.periods[0].events[0].id = 'legacy-id-preserved';
  const encoded = encodeJournal(j);
  assert.equal(JSON.stringify(decodeJournal(encoded)), JSON.stringify(j));
  assert.equal(JSON.stringify(await decodeDowntimeStorage(encoded)), JSON.stringify(j));
});
test('packing never bypasses the full expanded journal bound', () => {
  const j = fixture();
  j.extra = 'x'.repeat(2 * 1024 * 1024);
  assert.throws(() => encodeJournal(j));
});
test('corrupt tuple envelopes fail rather than replacing missing event evidence', async () => {
  const { gzipSync } = require('node:zlib');
  const raw = {
    schemaVersion: 1,
    revision: 1,
    periods: [
      { periodId: '2026-10-30', reportRevision: 1, events: [[2, 1, 'STOPPED']], history: [] },
    ],
  };
  const encoded = {
    schemaVersion: 3,
    encoding: 'gzip-base64-event-tuples-v1',
    data: gzipSync(JSON.stringify(raw)).toString('base64'),
  };
  assert.throws(() => decodeJournal(encoded));
  await assert.rejects(decodeDowntimeStorage(encoded));
});
