import test from 'node:test';
import assert from 'node:assert/strict';
import {
  fixtures,
  roles,
  inventory,
  authorize,
  activeDestination,
  assetLink,
  switchAsset,
  reportLink,
  investigationLink,
  editorLink,
  returnTarget,
  parse,
} from './model.mjs';
const data = fixtures();
test('viewer sees exactly assigned assets and fixed-scope dashboards', () => {
  assert.deepEqual(
    inventory('viewer', data).assets.map((a) => a.id),
    ['m10', 'm11'],
  );
  assert.deepEqual(
    inventory('viewer', data).dashboards.map((d) => d.id),
    ['m10', 'm11'],
  );
  for (const path of [
    '#/assets/m12',
    '#/dashboards/workshop',
    '#/reports?asset=m12',
    '#/configure',
    '#/dashboards/m10/edit',
    '#/settings',
  ])
    assert.equal(authorize(path, 'viewer', data), false, path);
});
test('management is read only; engineer has no app settings or hierarchy editing', () => {
  assert.equal(authorize('#/dashboards/m10/edit', 'management', data), false);
  assert.equal(authorize('#/configure/assets/m10', 'management', data), false);
  assert.equal(authorize('#/configure/assets/m10', 'engineer', data), true);
  assert.equal(authorize('#/settings', 'engineer', data), false);
  assert.equal(authorize('#/configure/locations', 'engineer', data), false);
  assert.equal(authorize('#/configure/locations', 'admin', data), true);
});
test('one primary destination per route, independent of previous page', () => {
  assert.equal(activeDestination('#/assets/m10?section=alarms'), 'monitor');
  assert.equal(activeDestination('#/dashboards/m10'), 'dashboards');
  assert.equal(activeDestination('#/dashboards/m10/edit'), 'dashboards');
  assert.equal(activeDestination('#/configure/assets/m10'), 'configure');
  assert.equal(activeDestination('#/reports?asset=m10'), 'reports');
});
test('asset switching preserves investigation section; dashboard resolves per asset', () => {
  assert.equal(switchAsset('#/assets/m10?section=trends', 'm11'), assetLink('m11', 'trends'));
  assert.equal(switchAsset('#/assets/m10', 'm12'), assetLink('m12'));
  assert.equal(data.assets.find((a) => a.id === 'm12').dashboard, '');
});
test('report investigation returns exact asset, period and type', () => {
  const report = reportLink('m11', 'downtime', '31');
  const link = investigationLink(report);
  assert.equal(parse(link).query.return, report);
  assert.equal(parse(link).query.section, 'trends');
  assert.equal(returnTarget(parse(link).query.return), report);
});
test('edit origins preserve canonical read route and reject external redirects', () => {
  const origin = '#/assets/m10?section=alarms';
  assert.equal(returnTarget(parse(editorLink('asset', 'm10', origin)).query.return), origin);
  for (const bad of ['https://example.com', '//example.com', '#/dashboards/m10/edit', '#/login'])
    assert.equal(returnTarget(bad), '#/monitor');
});
test('dashboard inventory is independent of monitoring location and fixed bindings remain unchanged', () => {
  const before = structuredClone(data.dashboards);
  inventory('engineer', data);
  switchAsset('#/assets/m10', 'm11');
  assert.deepEqual(data.dashboards, before);
  assert.equal(inventory('engineer', data).dashboards.length, 4);
});
test('all preview role destinations respect their explicit grants', () => {
  for (const role of Object.keys(roles)) {
    for (const a of inventory(role, data).assets)
      assert.equal(authorize(assetLink(a.id), role, data), true);
    for (const d of inventory(role, data).dashboards)
      assert.equal(authorize('#/dashboards/' + d.id, role, data), true);
  }
});

test('different stop rows retain their exact investigation interval', () => {
  const source = reportLink('m11', 'downtime', '31');
  assert.equal(parse(investigationLink(source, '08:42–09:06')).query.interval, '08:42–09:06');
  assert.equal(parse(investigationLink(source, '08:42–09:06')).query.return, source);
});
