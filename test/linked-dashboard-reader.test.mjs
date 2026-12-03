import test from 'node:test';
import assert from 'node:assert/strict';
import { readLinkedSiteDashboard } from '../dist/app/factory/model/linked-dashboard.js';
const site = '11111111-1111-4111-8111-111111111111',
  a = '22222222-2222-4222-8222-222222222222',
  b = '33333333-3333-4333-8333-333333333333';
const hierarchy = {
  assets: [
    { id: site, name: 'Site', type: 'FACTORY' },
    { id: a, name: 'M10', type: 'MACHINE' },
    { id: b, name: 'M11', type: 'MACHINE' },
  ],
  links: [
    { parent: site, child: a },
    { parent: site, child: b },
  ],
};
const presentation = {
  schemaVersion: 1,
  dashboards: [
    {
      id: 'fixed',
      name: 'Workshop',
      schemaVersion: 2,
      scope: { kind: 'assets', assetIds: [a, b] },
      widgets: [
        {
          id: 'p',
          type: 'value',
          title: 'Power',
          assetId: b,
          measurementId: 'power',
          appearance: 'standard',
          layout: { x: 0, y: 0, cols: 8, rows: 6 },
        },
      ],
    },
  ],
  defaultDashboardId: 'fixed',
};
test('linked site reader preserves exact saved layout, defaults and fixed source bindings', () => {
  const before = structuredClone(presentation);
  const result = readLinkedSiteDashboard(
    presentation,
    hierarchy,
    site,
    'fixed',
    false,
    () => true,
    () => true,
  );
  assert.equal(result.dashboard.name, 'Workshop');
  assert.deepEqual([...result.allowed], [a, b]);
  assert.deepEqual(result.dashboard.widgets, presentation.dashboards[0].widgets);
  assert.deepEqual(presentation, before);
});
test('a missing explicit linked view never becomes another saved or automatic dashboard', () => {
  assert.throws(
    () =>
      readLinkedSiteDashboard(
        presentation,
        hierarchy,
        site,
        'missing',
        false,
        () => true,
        () => true,
      ),
    /unavailable/,
  );
});
test('viewer cannot read a fixed dashboard that binds an unassigned source', () => {
  assert.throws(
    () =>
      readLinkedSiteDashboard(
        presentation,
        hierarchy,
        site,
        'fixed',
        true,
        (id) => id === a,
        () => true,
      ),
    /unavailable/,
  );
});
test('viewer uses the same visibility rule as the standalone library without gaining foreign sources', () => {
  const p = structuredClone(presentation);
  p.dashboards[0].widgets[0].assetId = a;
  const result = readLinkedSiteDashboard(
    p,
    hierarchy,
    site,
    'fixed',
    true,
    (id) => id === a,
    () => true,
  );
  assert.deepEqual([...result.allowed], [a, b]);
  assert.equal(result.dashboard.widgets[0].assetId, a);
});
test('inaccessible or invalid native site containment is not replaced with an arbitrary site', () => {
  assert.throws(() =>
    readLinkedSiteDashboard(
      presentation,
      { assets: [], links: [] },
      site,
      'fixed',
      false,
      () => true,
      () => true,
    ),
  );
});
