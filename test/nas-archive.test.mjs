import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile, mkdir, symlink, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  initializeNasArchive,
  storeNasArchive,
  verifyNasArchive,
  inspectNasArchives,
} from '../tools/monitoring-release/nas-archive.mjs';
import { buildRecoveryPackage } from '../dist/app/factory/model/recovery-package.js';
const asset = {
  id: '9e4d14c0-bef6-11f1-9ed8-e7987367a071',
  name: 'M10',
  type: 'MACHINE',
  model: {
    schemaVersion: 1,
    identity: {},
    telemetry: [],
    capabilities: {},
    presentation: { dashboards: [] },
  },
};
async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(), 'monitoring-nas-test-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const root = join(dir, 'mount');
  await mkdir(root);
  const input = join(dir, 'input.json');
  await writeFile(
    input,
    JSON.stringify(
      await buildRecoveryPackage(
        asset,
        { schemaVersion: 1, revision: 0, periods: [] },
        1793400000000,
      ),
    ),
  );
  return { root, input, dir };
}
test('NAS archive reads back full file and receipt; repeat is idempotent and source is retained', async (t) => {
  const { root, input } = await fixture(t);
  await initializeNasArchive(root);
  const receipt = await storeNasArchive(root, input);
  assert.deepEqual(await verifyNasArchive(root, receipt.filename), receipt);
  assert.deepEqual(await storeNasArchive(root, input), receipt);
  assert.equal((await inspectNasArchives(root))[0].status, 'verified');
  assert.ok((await readFile(input)).length);
});
test('missing or uninitialized NAS never falls back to another directory', async (t) => {
  const { root, input } = await fixture(t);
  await assert.rejects(storeNasArchive(root, input));
  await assert.rejects(storeNasArchive(join(root, 'not-mounted'), input));
  await assert.rejects(storeNasArchive('', input));
});
test('tampering and symlinked archive destinations fail verification without removing the source', async (t) => {
  const { root, input } = await fixture(t);
  await initializeNasArchive(root);
  const receipt = await storeNasArchive(root, input);
  await writeFile(join(root, receipt.filename), '{}');
  await assert.rejects(verifyNasArchive(root, receipt.filename));
  assert.equal((await inspectNasArchives(root))[0].status, 'invalid');
  await assert.rejects(storeNasArchive(root, input));
  assert.ok((await readFile(input)).length);
});
test('traversal and symlink input are rejected', async (t) => {
  const { root, input, dir } = await fixture(t);
  await initializeNasArchive(root);
  await assert.rejects(verifyNasArchive(root, '../input.json'));
  const linked = join(dir, 'linked.json');
  await symlink(input, linked);
  await assert.rejects(storeNasArchive(root, linked), /symbolic/);
});
