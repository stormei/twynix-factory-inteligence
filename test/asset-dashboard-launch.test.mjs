import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assetDashboardLaunch,
  launchHref,
  parseAssetDashboardLaunch,
  savedDashboardChoices,
} from '../dist/app/factory/model/asset-dashboard-launch.js';
const ownerId = '11111111-1111-4111-8111-111111111111';
const ref = { schemaVersion: 1, ownerType: 'FACTORY', ownerId, dashboardId: 'dashboard-one' };
test('launch references round trip without copying dashboard layouts', () => {
  assert.deepEqual(parseAssetDashboardLaunch(JSON.parse(JSON.stringify(ref))), ref);
  assert.equal(launchHref(ref), `/dashboards/${ownerId}/dashboard-one`);
  assert.equal(
    launchHref({ ...ref, ownerType: 'MACHINE' }),
    `/machines/${ownerId}/dashboard/dashboard-one`,
  );
});
test('no automatic destination; existing saved custom default preserved until explicitly cleared', () => {
  assert.equal(
    assetDashboardLaunch({ dashboards: [], defaultDashboardId: '__automatic' }, ownerId),
    null,
  );
  const p = { dashboards: [{ id: 'saved' }], defaultDashboardId: 'saved' };
  assert.equal(assetDashboardLaunch(p, ownerId).dashboardId, 'saved');
  assert.equal(assetDashboardLaunch({ ...p, launchDashboard: null }, ownerId), null);
  assert.deepEqual(assetDashboardLaunch({ ...p, launchDashboard: ref }, ownerId), ref);
});
test('malformed links, generated destinations, unsupported versions and extra keys fail closed', () => {
  for (const bad of [
    { ...ref, schemaVersion: 2 },
    { ...ref, ownerId: '../bad' },
    { ...ref, dashboardId: '__automatic' },
    { ...ref, ownerType: 'DEVICE' },
    { ...ref, href: '/configuration' },
  ])
    assert.throws(() => parseAssetDashboardLaunch(bad));
});
test('directory choices contain saved dashboards only and preserve native owners', () => {
  assert.deepEqual(
    savedDashboardChoices({
      id: ownerId,
      type: 'FACTORY',
      name: 'Site',
      presentation: JSON.stringify({
        siteDashboards: { dashboards: [{ id: 'dashboard-one', name: 'Production' }] },
      }),
    }),
    [{ name: 'Production — Site', ref }],
  );
  assert.deepEqual(
    savedDashboardChoices({ id: ownerId, type: 'MACHINE', name: 'M1', presentation: null }),
    [],
  );
});

test('strict Factory parser preserves links and explicit None, rejects malformed references', async () => {
  const { parseFactoryModel } =
    await import('../dist/app/factory/model/factory-model-validator.js');
  const base = {
    schemaVersion: 1,
    identity: {},
    telemetry: [],
    capabilities: {},
    presentation: { dashboards: [], launchDashboard: ref },
  };
  assert.deepEqual(parseFactoryModel(base).presentation.launchDashboard, ref);
  assert.equal(
    parseFactoryModel({ ...base, presentation: { dashboards: [], launchDashboard: null } })
      .presentation.launchDashboard,
    null,
  );
  assert.throws(() =>
    parseFactoryModel({
      ...base,
      presentation: { dashboards: [], launchDashboard: { ...ref, schemaVersion: 2 } },
    }),
  );
  const legacy = {
    ...base,
    presentation: {
      dashboard: { schemaVersion: 1, columns: 12, widgets: [] },
      launchDashboard: ref,
    },
  };
  assert.deepEqual(parseFactoryModel(legacy).presentation.launchDashboard, ref);
});
