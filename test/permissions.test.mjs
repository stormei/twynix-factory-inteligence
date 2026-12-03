import { test } from 'node:test';
import assert from 'node:assert/strict';
import { permits, permitsAny } from '../dist/app/core/auth/permissions.js';
const engineer = {
  genericPermissions: { ASSET: ['CREATE'] },
  groupPermissions: { factory: { entityType: 'ASSET', operations: ['READ', 'WRITE_ATTRIBUTES'] } },
};
test('missing grants fail closed', () => {
  assert.equal(permits(null, 'TENANT', 'WRITE'), false);
  assert.equal(permits({}, 'ASSET', 'WRITE'), false);
});
test('engineering is scoped to granted asset groups', () => {
  assert.equal(permits(engineer, 'ASSET', 'WRITE_ATTRIBUTES', ['factory']), true);
  assert.equal(permits(engineer, 'ASSET', 'WRITE_ATTRIBUTES', ['other']), false);
  assert.equal(permits(engineer, 'DEVICE', 'WRITE_ATTRIBUTES', ['factory']), false);
});
test('creation does not imply administration or deletion', () => {
  assert.equal(permits(engineer, 'ASSET', 'CREATE'), true);
  assert.equal(permits(engineer, 'TENANT', 'WRITE'), false);
  assert.equal(permitsAny(engineer, 'ASSET', 'DELETE'), false);
});
test('read-only group roles do not imply editing', () => {
  const p = {
    groupPermissions: {
      own: { entityType: 'ASSET', operations: ['READ', 'READ_TELEMETRY', 'READ_ATTRIBUTES'] },
    },
  };
  assert.equal(permitsAny(p, 'ASSET', 'WRITE_ATTRIBUTES'), false);
  assert.equal(permits(p, 'ASSET', 'READ', ['own']), true);
});
test('native universal and resource grants remain supported', () => {
  assert.equal(permits({ genericPermissions: { ALL: ['ALL'] } }, 'TENANT', 'WRITE'), true);
  assert.equal(permits({ genericPermissions: { ASSET: ['ALL'] } }, 'DEVICE', 'READ'), false);
});
