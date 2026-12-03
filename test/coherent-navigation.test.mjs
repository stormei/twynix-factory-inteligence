import test from 'node:test';
import assert from 'node:assert/strict';
import {
  primaryDestinations,
  destinationActive,
  configurationDestination,
  assetSectionQuery,
  assetSwitchQuery,
  standaloneDashboardHref,
  workspaceReturnUrl,
} from '../dist/app/core/layout/navigation-model.js';
const id = '11111111-1111-4111-8111-111111111111';
test('viewing has one asset entry; engineering is a separate explicit utility', () => {
  assert.deepEqual(
    primaryDestinations(false).map((d) => d.label),
    ['Monitor', 'Dashboards', 'Reports'],
  );
  assert.deepEqual(
    primaryDestinations(true).map((d) => d.path),
    ['/my-assets', '/dashboards', '/reports'],
  );
  assert.equal(configurationDestination(false), null);
  assert.equal(configurationDestination(true).path, '/configure');
});
test('asset reads belong to Monitor, standalone dashboards to Dashboards, edits to Configure', () => {
  for (const url of [
    '/overview',
    '/machines',
    '/machines/' + id,
    '/machines/' + id + '/dashboard/custom',
  ])
    assert.equal(destinationActive('/overview', url), true, url);
  assert.equal(destinationActive('/dashboards', '/dashboards/assets/' + id + '/custom'), true);
  assert.equal(destinationActive('/overview', '/dashboards/assets/' + id + '/custom'), false);
  for (const url of ['/configure', '/organization', '/machines/new', '/machines/' + id + '/edit'])
    assert.equal(destinationActive('/configure', url), true, url);
  assert.equal(destinationActive('/overview', '/machines/' + id + '/edit'), false);
  assert.equal(destinationActive('/dashboards', '/dashboards/assets/' + id + '/custom/edit'), true);
});
test('standalone catalogue links preserve native dashboard identity and source ownership', () => {
  const entry = { ownerType: 'MACHINE', ownerId: id, id: 'saved view', href: '/old' };
  assert.equal(standaloneDashboardHref(entry), '/dashboards/assets/' + id + '/saved%20view');
  assert.equal(
    standaloneDashboardHref({ ...entry, ownerType: 'FACTORY', href: '/dashboards/site/view' }),
    '/dashboards/site/view',
  );
});
test('local sections keep report/alarm return scope without retaining engineering or external redirects', () => {
  const q = {
    view: 'trends',
    reviewDay: '2026-11-30',
    reviewDays: '31',
    reviewMachine: id,
    reviewReason: 'setup',
    reviewSelectionDay: 'all',
    from: '100',
    to: '200',
    returnMeasurement: 'power',
    measurementOrigin: '/configure',
    unknown: 'ignore',
  };
  const next = assetSectionQuery(q, 'alarms');
  assert.equal(next.view, 'alarms');
  assert.equal(next.reviewDay, q.reviewDay);
  assert.equal(next.reviewMachine, id);
  assert.equal(next.reviewDays, '31');
  assert.equal(next.unknown, undefined);
  assert.equal(assetSectionQuery(q, 'dashboard').view, null);
  assert.equal(assetSectionQuery(q, 'dashboard').reviewReason, 'setup');
});
test('asset switching preserves the section and original report machine but drops source-specific bindings', () => {
  const q = {
    view: 'trends',
    from: '100',
    to: '200',
    signals: '["power"]',
    reviewDay: '2026-11-30',
    reviewDays: '31',
  };
  const next = assetSwitchQuery(q, id);
  assert.equal(next.view, 'trends');
  assert.equal(next.reviewMachine, id);
  assert.equal(next.signals, undefined);
  assert.equal(next.from, undefined);
  assert.equal(next.reviewDays, '31');
});
test('safe returns accept Configure and canonical dashboard readers but reject their editor loops', () => {
  for (const value of [
    '/configure',
    '/dashboards/assets/' + id + '/custom',
    '/reports?machine=' + id + '&days=31',
  ])
    assert.equal(workspaceReturnUrl(value, '/overview'), value);
  for (const value of [
    '/dashboards/assets/' + id + '/custom/edit',
    '/machines/' + id + '/edit',
    'https://evil.invalid',
  ])
    assert.equal(workspaceReturnUrl(value, '/overview'), '/overview');
});
