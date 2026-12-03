import '@angular/compiler';
import assert from 'node:assert/strict';
import test from 'node:test';
import { of, throwError } from 'rxjs';
import { EquipmentHierarchyApi } from '../dist/app/core/api/equipment-hierarchy.js';
const id = '00000000-0000-0000-0000-000000000001';
function fixture(type = 'AREA') {
  const api = Object.create(EquipmentHierarchyApi.prototype);
  let asset = {
    id: { id, entityType: 'ASSET' },
    name: 'stable-id',
    label: 'Services',
    type,
    additionalInfo: { retained: true },
    tenantId: { id: 'tenant' },
  };
  let profile = { schemaVersion: 1, purpose: 'Utilities', extra: 'retain me' };
  const writes = [];
  api.writable = async () => {};
  api.http = {
    get(path) {
      return of(
        structuredClone(
          path.startsWith('/api/asset/') ? asset : [{ key: 'areaProfile', value: profile }],
        ),
      );
    },
    post(path, body) {
      writes.push({ path, body: structuredClone(body) });
      if (path === '/api/asset') asset = structuredClone(body);
      else profile = structuredClone(body.areaProfile);
      return of({});
    },
  };
  return {
    api,
    writes,
    asset: () => asset,
    profile: () => profile,
    change: () => {
      asset.label = 'Other editor';
    },
  };
}

test('editing area purpose preserves other profile fields and does not rename or move the native asset', async () => {
  const f = fixture();
  const expected = await f.api.locationDetails(id);
  await f.api.updateLocation(expected, 'Services', 'Warehouse');
  assert.equal(f.writes.length, 1);
  assert.deepEqual(f.writes[0].body, {
    areaProfile: { schemaVersion: 1, purpose: 'Warehouse', extra: 'retain me' },
  });
  assert.deepEqual(f.asset(), expected.asset);
});

test('site display rename preserves technical identity and all native fields without touching attributes or relations', async () => {
  const f = fixture('FACTORY');
  const expected = await f.api.locationDetails(id);
  await f.api.updateLocation(expected, 'New site name', 'Other');
  assert.deepEqual(f.writes, [
    { path: '/api/asset', body: { ...expected.asset, label: 'New site name' } },
  ]);
  assert.equal(f.asset().name, 'stable-id');
});

test('area name and purpose can save together and are confirmed by readback', async () => {
  const f = fixture();
  await f.api.updateLocation(await f.api.locationDetails(id), 'Assembly', 'Production');
  assert.equal(f.writes.length, 2);
  assert.equal(f.asset().label, 'Assembly');
  assert.equal(f.profile().purpose, 'Production');
});

test('changed details, invalid purpose and lost write grants block editing before writes', async () => {
  const f = fixture();
  const expected = await f.api.locationDetails(id);
  await assert.rejects(f.api.updateLocation(expected, 'Changed', 'Unsupported'), /purpose/);
  f.change();
  await assert.rejects(f.api.updateLocation(expected, 'Changed', 'Other'), /changed.*reopen/);
  f.api.writable = async () => {
    throw new Error('Denied');
  };
  await assert.rejects(f.api.updateLocation(expected, 'Changed', 'Other'), /Denied/);
  assert.deepEqual(f.writes, []);
});

test('a purpose save failure after rename reports partial save without claiming success', async () => {
  const f = fixture();
  const expected = await f.api.locationDetails(id);
  const post = f.api.http.post;
  f.api.http.post = (path, body) =>
    path === '/api/asset' ? post(path, body) : throwError(() => new Error('Network error'));
  await assert.rejects(
    f.api.updateLocation(expected, 'Assembly', 'Production'),
    /partially saved.*Network error/,
  );
  assert.equal(f.asset().label, 'Assembly');
  assert.equal(f.profile().purpose, 'Utilities');
});

test('failed readback and unchanged drafts never produce a false confirmed update', async () => {
  const f = fixture();
  const expected = await f.api.locationDetails(id);
  await f.api.updateLocation(expected, ' Services ', 'Utilities');
  assert.deepEqual(f.writes, []);
  f.api.http.post = () => of({});
  await assert.rejects(
    f.api.updateLocation(expected, 'Services', 'Other'),
    /could not be confirmed/,
  );
});
