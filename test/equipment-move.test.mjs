import '@angular/compiler';
import assert from 'node:assert/strict';
import test from 'node:test';
import { of, throwError } from 'rxjs';
import { EquipmentHierarchyApi } from '../dist/app/core/api/equipment-hierarchy.js';
const child = '00000000-0000-0000-0000-000000000001';
const old = '00000000-0000-0000-0000-000000000002';
const target = '00000000-0000-0000-0000-000000000003';
const relation = (parent) => ({
  from: { id: parent, entityType: 'ASSET' },
  to: { id: child, entityType: 'ASSET' },
  type: 'Contains',
});
function fixture(parents = [old]) {
  const api = Object.create(EquipmentHierarchyApi.prototype),
    writes = [],
    permissions = [];
  let current = [...parents];
  api.load = async () => ({
    assets: [
      { id: child, type: 'MACHINE', name: 'Tank' },
      { id: old, type: 'AREA', name: 'Old' },
      { id: target, type: 'AREA', name: 'New' },
    ],
    links: current.map((parent) => ({ parent, child })),
  });
  api.writable = async (id) => {
    permissions.push(id);
  };
  api.relations = async () => current.map(relation);
  api.http = {
    post(path, body) {
      writes.push(['add', body.from.id]);
      current.push(body.from.id);
      return of({});
    },
    delete(path, { params }) {
      writes.push(['remove', params.fromId]);
      current = current.filter((id) => id !== params.fromId);
      return of({});
    },
  };
  return { api, writes, permissions, current: () => current };
}

test('move adds and verifies destination before removing old location, preserving the asset identity', async () => {
  const f = fixture();
  await f.api.move(child, target, [old]);
  assert.deepEqual(f.writes, [
    ['add', target],
    ['remove', old],
  ]);
  assert.deepEqual(f.current(), [target]);
  assert.deepEqual(f.permissions, [child, target, old]);
});

test('an assignment changed since opening the dialog causes no native writes', async () => {
  const f = fixture([target]);
  await assert.rejects(f.api.move(child, old, [old]), /Placement changed while this dialog/);
  assert.deepEqual(f.writes, []);
});

test('unassigned assets can be placed and existing placement is a no-op', async () => {
  const f = fixture([]);
  await f.api.move(child, target, []);
  assert.deepEqual(f.writes, [['add', target]]);
  const same = fixture([target]);
  await same.api.move(child, target, [target]);
  assert.deepEqual(same.writes, []);
});

test('permission failure blocks the move before writing', async () => {
  const f = fixture();
  f.api.writable = async () => {
    throw new Error('Denied');
  };
  await assert.rejects(f.api.move(child, target, [old]), /Denied/);
  assert.deepEqual(f.writes, []);
});

test('a failed removal retains the original location and reports partial placement', async () => {
  const f = fixture();
  f.api.http.delete = () => throwError(() => new Error('Network failure'));
  await assert.rejects(f.api.move(child, target, [old]), /partially saved.*Network failure/);
  assert.deepEqual(f.current(), [old, target]);
});

test('failed readback never claims a move succeeded', async () => {
  const f = fixture();
  f.api.http.post = () => of({});
  await assert.rejects(f.api.move(child, target, [old]), /partially saved.*could not be confirmed/);
  assert.deepEqual(f.current(), [old]);
});
