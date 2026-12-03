import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRecoveryPackage,
  verifyRecoveryPackage,
} from '../dist/app/factory/model/recovery-package.js';
const asset = {
  id: '9e4d14c0-bef6-11f1-9ed8-e7987367a071',
  name: 'M10',
  type: 'MACHINE',
  model: {
    schemaVersion: 1,
    identity: {},
    telemetry: [{ id: 'temperature', key: 'temperature', name: 'Temperature', dataType: 'number' }],
    capabilities: {},
    presentation: { dashboards: [] },
  },
};
const journal = { schemaVersion: 1, revision: 2, periods: [] };
test('recovery package round-trips normalized configuration and complete journal without mutation', async () => {
  const original = structuredClone(asset);
  const p = await buildRecoveryPackage(asset, journal, 1793400000000);
  const r = await verifyRecoveryPackage(JSON.stringify(p, null, 2));
  assert.deepEqual(r, p);
  assert.deepEqual(asset, original);
  assert.deepEqual(r.payload.downtimeReview, journal);
  assert.equal(r.sha256.length, 64);
});
test('edited recovery payload is rejected even if it still parses', async () => {
  const p = await buildRecoveryPackage(asset, journal, 1793400000000);
  p.payload.asset.name = 'Modified';
  await assert.rejects(verifyRecoveryPackage(JSON.stringify(p)), /integrity/);
});
test('does not serialize unrelated runtime credentials or mutate telemetry bindings', async () => {
  const p = await buildRecoveryPackage({ ...asset, token: 'private' }, journal, 1793400000000);
  assert.equal(JSON.stringify(p).includes('private'), false);
  assert.equal(p.payload.model.telemetry[0].key, 'temperature');
});
test('invalid journal, package and oversized input fail before inspection', async () => {
  await assert.rejects(buildRecoveryPackage(asset, { schemaVersion: 2 }, 1793400000000));
  await assert.rejects(verifyRecoveryPackage('{}'));
  await assert.rejects(verifyRecoveryPackage('x'.repeat(8 * 1024 * 1024 + 1)), /8 MiB/);
});
