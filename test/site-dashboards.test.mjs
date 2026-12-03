import assert from 'node:assert/strict';
import test from 'node:test';
import {
  parseSitePresentation,
  siteAssetIds,
  validateSiteBindings,
  automaticSiteDashboard,
  siteWidgetAdapter,
} from '../dist/app/factory/model/site-dashboards.js';
const site = '11111111-1111-4111-8111-111111111111',
  asset = '22222222-2222-4222-8222-222222222222',
  other = '33333333-3333-4333-8333-333333333333';
const model = {
  id: asset,
  type: 'MACHINE',
  name: 'Mill',
  model: {
    schemaVersion: 1,
    identity: {},
    telemetry: [
      {
        id: 'power',
        key: 'kW',
        name: 'Power',
        dataType: 'number',
        quantity: { unit: 'kW', kind: 'Power' },
        range: { min: 0, max: 10 },
        decimals: 2,
      },
      { id: 'state', key: 'machineState', name: 'State', dataType: 'string' },
    ],
    capabilities: {
      stateMonitoring: { enabled: true, signal: 'state' },
      cameraMonitoring: { cameras: [{ id: 'camera1' }] },
    },
    presentation: { dashboards: [] },
  },
};
const widget = () => ({
  id: 'one',
  type: 'gauge',
  title: 'Power',
  assetId: asset,
  measurementId: 'power',
  appearance: 'standard',
  layout: { x: 0, y: 0, cols: 8, rows: 6 },
});
const presentation = () => ({
  schemaVersion: 1,
  dashboards: [{ id: 'dash', name: 'Workshop', schemaVersion: 1, widgets: [widget()] }],
  defaultDashboardId: 'dash',
});
test('site setup is required and nested native containment scopes assets', () => {
  const h = {
    assets: [
      { id: site, name: 'Site', type: 'FACTORY' },
      { id: 'area', name: 'Area', type: 'AREA' },
      { id: asset, name: 'Machine', type: 'MACHINE' },
      { id: other, name: 'Other', type: 'MACHINE' },
    ],
    links: [
      { parent: site, child: 'area' },
      { parent: 'area', child: asset },
    ],
  };
  assert.deepEqual([...siteAssetIds(h, site)], [asset]);
  assert.throws(() => siteAssetIds(h, asset), /configured site/);
});
test('automatic site overview needs no persisted dashboard or duplicate telemetry', () => {
  const d = automaticSiteDashboard();
  assert.equal(d.id, '__automatic');
  assert.deepEqual(
    d.widgets.map((w) => w.type),
    ['statusGrid', 'availabilityTable', 'downtimeRanking'],
  );
  assert.ok(d.widgets.every((w) => w.assetId === undefined));
  assert.deepEqual(parseSitePresentation(undefined), {
    schemaVersion: 1,
    dashboards: [],
    defaultDashboardId: '__automatic',
  });
});
test('site presentation round trips while preserving bindings and inherited display metadata', () => {
  const p = presentation();
  const before = structuredClone(p);
  assert.deepEqual(parseSitePresentation(JSON.stringify(p)), p);
  validateSiteBindings(p, new Set([asset]), new Map([[asset, model]]));
  const w = siteWidgetAdapter(widget());
  assert.equal(w.signalId, 'power');
  assert.equal(w.min, undefined);
  assert.equal(w.max, undefined);
  assert.deepEqual(p, before);
});
test('site dashboard visibility does not authorize an asset or unregistered measurement', () => {
  const p = presentation();
  assert.throws(() => validateSiteBindings(p, new Set(), new Map([[asset, model]])), /outside/);
  assert.throws(() => validateSiteBindings(p, new Set([asset]), new Map()), /unavailable/);
  p.dashboards[0].widgets[0].measurementId = 'not-registered';
  assert.throws(
    () => validateSiteBindings(p, new Set([asset]), new Map([[asset, model]])),
    /no longer registered/,
  );
});
test('kind compatibility, managed state and registered cameras are validated', () => {
  const p = presentation();
  const w = p.dashboards[0].widgets[0];
  w.measurementId = 'state';
  assert.throws(
    () => validateSiteBindings(p, new Set([asset]), new Map([[asset, model]])),
    /numeric/,
  );
  w.type = 'state';
  w.measurementId = 'power';
  assert.throws(
    () => validateSiteBindings(p, new Set([asset]), new Map([[asset, model]])),
    /state signal/,
  );
  w.type = 'camera';
  delete w.measurementId;
  w.cameraId = 'unknown';
  assert.throws(
    () => validateSiteBindings(p, new Set([asset]), new Map([[asset, model]])),
    /camera registered/,
  );
  w.cameraId = 'camera1';
  validateSiteBindings(p, new Set([asset]), new Map([[asset, model]]));
});
test('names, defaults, layout bounds and overlap reject ambiguous or broken configurations', () => {
  for (const mutate of [
    (p) => (p.defaultDashboardId = 'missing'),
    (p) => p.dashboards.push({ ...p.dashboards[0], id: 'other' }),
    (p) => p.dashboards[0].widgets.push({ ...widget(), id: 'two' }),
    (p) => (p.dashboards[0].widgets[0].layout.x = 23),
    (p) => (p.dashboards[0].widgets[0].layout.rows = 1),
    (p) => (p.dashboards[0].widgets[0].min = Infinity),
    (p) => (p.dashboards[0].id = '__automatic'),
  ]) {
    const p = presentation();
    mutate(p);
    assert.throws(() => parseSitePresentation(p));
  }
});
test('bounded storage cannot silently exceed site dashboard quotas', () => {
  const p = presentation();
  p.dashboards = Array.from({ length: 21 }, (_, i) => ({
    id: 'd' + i,
    name: 'D' + i,
    schemaVersion: 1,
    widgets: [],
  }));
  assert.throws(() => parseSitePresentation(p));
  const tooLarge = presentation();
  tooLarge.description = 'x'.repeat(180000);
  assert.throws(() => parseSitePresentation(tooLarge), /180 KB/);
});
