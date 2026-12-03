import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveRequestedAsset } from '../dist/app/factory/model/asset-selection.js';

test('an explicit unavailable report scope never switches to another accessible asset', () => {
  const assets = [{ id: 'accessible-a' }, { id: 'accessible-b' }];
  assert.equal(resolveRequestedAsset(assets, 'inaccessible'), '');
  assert.equal(resolveRequestedAsset(assets, ''), '');
  assert.equal(resolveRequestedAsset(assets, 'accessible-b'), 'accessible-b');
});
test('an unscoped report starts at the first accessible asset; empty access stays empty', () => {
  assert.equal(resolveRequestedAsset([{ id: 'accessible' }], null), 'accessible');
  assert.equal(resolveRequestedAsset([], null), '');
  assert.equal(resolveRequestedAsset([], 'missing'), '');
});
