import test from 'node:test';
import assert from 'node:assert/strict';
import { permits, permitsAny } from '../dist/app/core/auth/permissions.js';
import {
  primaryDestinations,
  configurationDestination,
} from '../dist/app/core/layout/navigation-model.js';
import {
  parseViewerWorkspace,
  viewerAllowsAsset,
  viewerAllowsDashboard,
} from '../dist/app/factory/model/viewer-workspace.js';
import {
  libraryEntries,
  visibleLibraryEntries,
} from '../dist/app/factory/model/dashboard-library.js';
const m10 = '11111111-1111-4111-8111-111111111111',
  m11 = '22222222-2222-4222-8222-222222222222',
  m12 = '33333333-3333-4333-8333-333333333333';
const read = ['READ', 'READ_ATTRIBUTES', 'READ_TELEMETRY'];
const scoped = (ids, write = false) => ({
  groupPermissions: Object.fromEntries(
    ids.map((id) => [
      id,
      { entityType: 'ASSET', operations: [...read, ...(write ? ['WRITE_ATTRIBUTES'] : [])] },
    ]),
  ),
});
const cases = [
  ['administrator', { genericPermissions: { ALL: ['ALL'] } }, [m10, m11, m12], true, true],
  [
    'engineer',
    { ...scoped([m10, m11, m12], true), genericPermissions: { ASSET: ['CREATE'] } },
    [m10, m11, m12],
    true,
    false,
  ],
  ['management', scoped([m10, m11, m12]), [m10, m11, m12], false, false],
  ['M10 operator', scoped([m10]), [m10], false, false],
  ['M11 operator', scoped([m11]), [m11], false, false],
];
for (const [name, grants, inventory, engineering, configuration] of cases) {
  test(`${name}: task navigation and native configuration/edit boundaries`, () => {
    const canConfigure = permits(grants, 'TENANT', 'WRITE');
    const canEngineer = permitsAny(grants, 'ASSET', 'WRITE_ATTRIBUTES');
    const viewer = !canConfigure && !canEngineer && !permits(grants, 'ASSET', 'CREATE');
    assert.equal(configurationDestination(!viewer) !== null, engineering);
    assert.equal(canConfigure, configuration);
    for (const id of [m10, m11, m12]) {
      assert.equal(permits(grants, 'ASSET', 'READ', [id]), inventory.includes(id));
      assert.equal(
        permits(grants, 'ASSET', 'WRITE_ATTRIBUTES', [id]),
        engineering && inventory.includes(id),
      );
    }
  });
}
const profile = (assets) =>
  parseViewerWorkspace({
    schemaVersion: 1,
    assets,
    landing: null,
    display: { rotate: false, intervalSeconds: 60 },
  });
const hierarchy = { assets: [], links: [] };
const entries = (id) =>
  libraryEntries(
    {
      id,
      name: id,
      type: 'MACHINE',
      presentation: {
        dashboards: [{ id: 'custom', name: 'Custom' }],
        defaultDashboardId: 'custom',
      },
    },
    hierarchy,
  );
test('a presentation assignment can narrow native inventory but never grant a foreign asset', () => {
  const assigned = profile([
    { assetId: m10, dashboardIds: ['custom'] },
    { assetId: m11, dashboardIds: ['__automatic'] },
  ]);
  const native = [m10];
  const indexed = entries(m10); // Native caller response, not a manufactured combined inventory.
  const visible = visibleLibraryEntries(
    indexed,
    true,
    (id) => native.includes(id) && viewerAllowsAsset(assigned, id),
    (id, d) => viewerAllowsDashboard(assigned, id, d),
  );
  assert.deepEqual(
    visible.map((d) => [d.ownerId, d.id]),
    [[m10, 'custom']],
  );
  assert.equal(visible[0].isDefault, true);
  assert.equal(indexed.find((d) => d.id === '__automatic').isDefault, false);
});
test('empty assignments expose no views; a legacy null profile still requires native inventory', () => {
  const indexed = entries(m10),
    empty = profile([]);
  assert.deepEqual(
    visibleLibraryEntries(
      indexed,
      true,
      (id) => viewerAllowsAsset(empty, id),
      (id, d) => viewerAllowsDashboard(empty, id, d),
    ),
    [],
  );
  assert.deepEqual(
    visibleLibraryEntries(
      [],
      true,
      (id) => viewerAllowsAsset(null, id),
      (id, d) => viewerAllowsDashboard(null, id, d),
    ),
    [],
  );
});
test('Site view navigation excludes unassigned scope and foreign measurement bindings', () => {
  const base = {
    ...entries(m10)[0],
    ownerType: 'FACTORY',
    ownerId: 'site',
    assetIds: [m10],
    boundAssetIds: [],
  };
  const rows = [
    { ...base, id: 'allowed' },
    { ...base, id: 'foreign-scope', assetIds: [m11] },
    { ...base, id: 'foreign-source', boundAssetIds: [m11] },
  ];
  assert.deepEqual(
    visibleLibraryEntries(
      rows,
      true,
      (id) => id === m10,
      () => true,
    ).map((d) => d.id),
    ['allowed'],
  );
});
