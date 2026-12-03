import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseAssetShortcuts,
  orderAssetShortcuts,
} from '../dist/app/factory/model/asset-shortcuts.js';
const id = (n) => '11111111-1111-1111-1111-' + String(n).padStart(12, '0');
test('Shortcuts reject malformed data and bound browser preferences', () => {
  assert.deepEqual(parseAssetShortcuts(null), { pinned: [], recent: [] });
  assert.deepEqual(
    parseAssetShortcuts({ pinned: [id(1), id(1), 'not-an-id', 42], recent: 'bad' }),
    { pinned: [id(1)], recent: [] },
  );
  const values = Array.from({ length: 30 }, (_, i) => id(i));
  assert.equal(parseAssetShortcuts({ pinned: values, recent: values }).pinned.length, 20);
  assert.equal(parseAssetShortcuts({ pinned: values, recent: values }).recent.length, 10);
});
test('Pinned and recent preferences reorder only authorized directory rows', () => {
  const rows = [
    { id: id(1), name: 'A' },
    { id: id(2), name: 'B' },
    { id: id(3), name: 'C' },
  ];
  const shortcuts = { pinned: [id(99), id(3)], recent: [id(2), id(98)] };
  const result = orderAssetShortcuts(rows, shortcuts);
  assert.deepEqual(
    result.map((row) => row.id),
    [id(3), id(2), id(1)],
  );
  assert.equal(
    result.some((row) => row.id === id(99)),
    false,
  );
  assert.equal(rows[0].id, id(1));
});
