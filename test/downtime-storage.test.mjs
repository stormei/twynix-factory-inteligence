import test from 'node:test';
import assert from 'node:assert/strict';
import {
  downtimeStorageUsage,
  downtimeReviewSnapshot,
} from '../dist/app/factory/model/downtime-storage.js';

const asset = '986a0300-bef7-11f1-9ed8-e7987367a071';
const journal = {
  schemaVersion: 1,
  revision: 3,
  periods: [
    {
      events: [{ id: 'native-event' }],
      history: [{ note: 'Ø厂', actorId: 'native-caller', at: 123 }],
    },
  ],
};
test('Storage diagnostics count UTF-8 bytes and preserve native data', () => {
  const original = structuredClone(journal);
  const usage = downtimeStorageUsage(journal);
  assert.equal(usage.bytes, Buffer.byteLength(JSON.stringify(journal), 'utf8'));
  assert.equal(usage.days, 1);
  assert.equal(usage.events, 1);
  assert.equal(usage.revisions, 1);
  assert.equal(usage.nearLimit, false);
  assert.deepEqual(journal, original);
});
test('Every documented storage dimension can warn without changing the journal', () => {
  assert.equal(downtimeStorageUsage({ ...journal, extra: 'x'.repeat(1800000) }).nearLimit, true);
  assert.equal(
    downtimeStorageUsage({
      ...journal,
      periods: Array.from({ length: 53 }, () => ({ events: [], history: [] })),
    }).nearLimit,
    true,
  );
  assert.equal(
    downtimeStorageUsage({
      ...journal,
      periods: [{ events: Array.from({ length: 8500 }, () => ({})), history: [] }],
    }).nearLimit,
    true,
  );
});
test('Review snapshot retains all periods and audit revisions as an independent copy', () => {
  const exportValue = downtimeReviewSnapshot(asset, journal, 123456);
  assert.deepEqual(exportValue, { schemaVersion: 1, assetId: asset, exportedAt: 123456, journal });
  exportValue.journal.periods[0].history[0].note = 'Changed export';
  assert.equal(journal.periods[0].history[0].note, 'Ø厂');
  assert.throws(() => downtimeReviewSnapshot('invalid', journal, 123));
  assert.throws(() => downtimeReviewSnapshot(asset, journal, NaN));
});
