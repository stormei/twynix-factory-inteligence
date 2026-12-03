import test from 'node:test';
import assert from 'node:assert/strict';
import {
  withoutAssetDashboard,
  withAssetDashboardDefault,
  dashboardsLinkedToAsset,
} from '../dist/app/factory/model/asset-dashboard-management.js';
import { parseFactoryModel } from '../dist/app/factory/model/factory-model-validator.js';
import { resolveMachineDashboard } from '../dist/app/factory/model/automatic-dashboard.js';
import { destinationActive } from '../dist/app/core/layout/navigation-model.js';
const p = {
  dashboards: [
    { id: 'operations', name: 'Operations', schemaVersion: 2, widgets: [] },
    { id: 'cameras', name: 'Cameras', schemaVersion: 2, widgets: [] },
  ],
  defaultDashboardId: 'cameras',
};
test('moving dashboard management leaves saved definitions and explicit defaults intact', () => {
  const input = {
    schemaVersion: 1,
    identity: { manufacturer: 'Vendor' },
    telemetry: [],
    capabilities: {},
    presentation: structuredClone(p),
  };
  const loaded = parseFactoryModel(input);
  assert.deepEqual(loaded.presentation, p);
  assert.equal(resolveMachineDashboard(loaded).id, 'cameras');
  assert.deepEqual(input.presentation, p);
  assert.equal(destinationActive('/dashboards', '/dashboards/assets/id/cameras/edit'), true);
  assert.equal(destinationActive('/machines', '/dashboards/assets/id/cameras/edit'), false);
});
test('default selection and removal preserve unrelated dashboards without mutating saved data', () => {
  const original = structuredClone(p);
  assert.deepEqual(withoutAssetDashboard(p, 'operations'), { ...p, dashboards: [p.dashboards[1]] });
  assert.equal(withoutAssetDashboard(p, 'cameras').defaultDashboardId, '__automatic');
  assert.equal(withAssetDashboardDefault(p, '__automatic').defaultDashboardId, '__automatic');
  assert.equal(withAssetDashboardDefault(p, 'operations').defaultDashboardId, 'operations');
  assert.throws(() => withAssetDashboardDefault(p, 'missing'), /existing/);
  assert.throws(() => withoutAssetDashboard(p, 'missing'), /not found/);
  assert.deepEqual(p, original);
});
test('linked dashboard discovery includes relevant Site scopes and excludes other assets without retargeting', () => {
  const entries = [
    { id: 'own', assetIds: ['m10'] },
    { id: 'site', assetIds: ['m10', 'm11'] },
    { id: 'elsewhere', assetIds: ['m12'] },
  ];
  const before = structuredClone(entries);
  assert.deepEqual(
    dashboardsLinkedToAsset(entries, 'm10').map((d) => d.id),
    ['own', 'site'],
  );
  assert.deepEqual(dashboardsLinkedToAsset(entries, 'missing'), []);
  assert.deepEqual(entries, before);
});
