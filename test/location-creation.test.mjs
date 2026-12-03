import '@angular/compiler';
import assert from 'node:assert/strict';
import test from 'node:test';
import { of } from 'rxjs';
import { EquipmentHierarchyApi } from '../dist/app/core/api/equipment-hierarchy.js';
const site = '00000000-0000-0000-0000-000000000001';
const area = '00000000-0000-0000-0000-000000000002';
const created = '00000000-0000-0000-0000-000000000003';
function fixture() {
  const api = Object.create(EquipmentHierarchyApi.prototype);
  const writes = [],
    grants = [];
  const h = {
    assets: [
      { id: site, name: 'Site', type: 'FACTORY' },
      { id: area, name: 'Floor', type: 'AREA' },
    ],
    links: [{ parent: site, child: area }],
  };
  api.access = { canCreateAssets: () => true };
  api.writable = async (id) => {
    grants.push(id);
  };
  api.load = async () => structuredClone(h);
  api.relations = async (id) =>
    h.links
      .filter((l) => l.child === id)
      .map((l) => ({
        from: { id: l.parent, entityType: 'ASSET' },
        to: { id, entityType: 'ASSET' },
        type: 'Contains',
      }));
  api.http = {
    post(path, body) {
      writes.push({ path, body });
      if (path === '/api/asset') {
        h.assets.push({ ...body, id: created });
        return of({ id: { id: created } });
      }
      if (path.endsWith('/SERVER_SCOPE'))
        h.assets.find((a) => a.id === created).purpose = body.areaProfile.purpose;
      if (path === '/api/relation') h.links.push({ parent: body.from.id, child: body.to.id });
      return of({});
    },
  };
  return { api, writes, grants, h };
}

test('a new site remains top level and never writes a containment relation', async () => {
  const f = fixture();
  assert.equal(await f.api.create('Second site', 'FACTORY'), created);
  assert.equal(f.writes.length, 1);
  assert.equal(
    f.h.links.some((l) => l.child === created),
    false,
  );
});

test('site nesting is rejected on creation and move before any native writes', async () => {
  const f = fixture();
  await assert.rejects(f.api.create('Nested site', 'FACTORY', site), /top-level/);
  await assert.rejects(f.api.move(site, area), /Sites cannot be placed/);
  assert.deepEqual(f.writes, []);
});

for (const parent of [site, area])
  test(`area creation under ${parent === site ? 'a site' : 'another area'} verifies native type, purpose and placement`, async () => {
    const f = fixture();
    assert.equal(await f.api.create('Warehouse', 'AREA', parent, 'Warehouse'), created);
    assert.deepEqual(
      f.h.assets.find((a) => a.id === created),
      { id: created, name: 'Warehouse', type: 'AREA', purpose: 'Warehouse' },
    );
    assert.deepEqual(
      f.h.links.find((l) => l.child === created),
      { parent, child: created },
    );
    assert.ok(f.grants.includes(parent));
  });

test('areas require a readable site or area and do not create an orphan on invalid selection', async () => {
  const f = fixture();
  await assert.rejects(f.api.create('Unplaced', 'AREA'), /identifier/);
  await assert.rejects(f.api.create('Unknown parent', 'AREA', created), /accessible site or area/);
  assert.deepEqual(f.writes, []);
});
