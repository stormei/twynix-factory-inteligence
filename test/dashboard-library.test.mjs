import test from 'node:test';
import assert from 'node:assert/strict';
import {
  dashboardDirectoryQuery,
  libraryEntries,
  libraryInLocation,
  visibleLibraryEntries,
} from '../dist/app/factory/model/dashboard-library.js';
import {
  dashboardAssetIds,
  parseSitePresentation,
  validateSiteBindings,
} from '../dist/app/factory/model/site-dashboards.js';
const site = '11111111-1111-4111-8111-111111111111',
  area = '22222222-2222-4222-8222-222222222222',
  a = '33333333-3333-4333-8333-333333333333',
  b = '44444444-4444-4444-8444-444444444444',
  other = '55555555-5555-4555-8555-555555555555';
const h = {
  assets: [
    { id: site, name: 'Workshop', type: 'FACTORY' },
    { id: area, name: 'Machining', type: 'AREA' },
    { id: a, name: 'Mill', type: 'MACHINE' },
    { id: b, name: 'Lathe', type: 'MACHINE' },
    { id: other, name: 'Outside', type: 'MACHINE' },
  ],
  links: [
    { parent: site, child: area },
    { parent: area, child: a },
    { parent: site, child: b },
  ],
};
const dashboard = (scope) => ({
  id: 'custom',
  name: 'Conditions',
  schemaVersion: 2,
  scope,
  widgets: [],
});
const presentation = (d) => ({ schemaVersion: 1, dashboards: [d], defaultDashboardId: 'custom' });
test('metadata directory uses grouped caller-authorized attribute reads without telemetry subscriptions', () => {
  const q = dashboardDirectoryQuery('MACHINE', 2);
  assert.deepEqual(q.latestValues, [{ type: 'SERVER_ATTRIBUTE', key: 'presentation' }]);
  assert.equal(q.pageLink.page, 2);
  assert.equal(q.pageLink.pageSize, 25);
  assert.deepEqual(dashboardDirectoryQuery('MACHINE', 0, [a]).entityFilter, {
    type: 'entityList',
    entityType: 'ASSET',
    entityList: [a],
  });
});
test('existing asset dashboards are indexed without migration, including automatic and legacy defaults', () => {
  const raw = { dashboards: [{ id: 'custom', name: 'Details' }], defaultDashboardId: 'custom' };
  const original = structuredClone(raw);
  const rows = libraryEntries({ id: a, name: 'Mill', type: 'MACHINE', presentation: raw }, h);
  assert.equal(rows.length, 2);
  assert.equal(rows.find((r) => r.id === 'custom').isDefault, true);
  assert.equal(rows[0].siteId, site);
  assert.deepEqual(raw, original);
  const legacy = libraryEntries(
    { id: a, name: 'Mill', type: 'MACHINE', presentation: { dashboard: { widgets: [] } } },
    h,
  );
  assert.equal(legacy[1].id, 'default-dashboard');
  assert.equal(legacy[1].isDefault, true);
});
test('library exposes independent site dashboards and preserves fixed scope across location filtering', () => {
  const rows = libraryEntries(
    {
      id: site,
      name: 'Workshop',
      type: 'FACTORY',
      presentation: { siteDashboards: presentation(dashboard({ kind: 'assets', assetIds: [b] })) },
    },
    h,
  );
  const selected = rows.find((r) => r.id === 'custom');
  assert.equal(selected.ownerId, site);
  assert.deepEqual(selected.assetIds, [b]);
  assert.equal(libraryInLocation(selected, h, area), false);
  assert.equal(libraryInLocation(selected, h, site), true);
  assert.equal(libraryInLocation(rows[0], h, area), true);
  assert.deepEqual(selected.assetIds, [b]);
  assert.equal(libraryInLocation(selected, h, 'unavailable'), false);
});
test('viewer library respects both asset and dashboard assignments and never admits foreign widget bindings', () => {
  const asset = libraryEntries(
    {
      id: a,
      name: 'Mill',
      type: 'MACHINE',
      presentation: { dashboards: [{ id: 'custom', name: 'Private' }] },
    },
    h,
  );
  const siteRows = libraryEntries(
    { id: site, name: 'Workshop', type: 'FACTORY', presentation: null },
    h,
  );
  const scoped = { ...siteRows[0], key: 'scoped', boundAssetIds: [b] };
  const result = visibleLibraryEntries(
    [...asset, ...siteRows, scoped],
    true,
    (id) => id === a,
    (_asset, id) => id === '__automatic',
  );
  assert.equal(
    result.some((r) => r.id === 'custom'),
    false,
  );
  assert.equal(
    result.some((r) => r.key === 'scoped'),
    false,
  );
  assert.equal(
    result.some((r) => r.ownerId === a && r.automatic),
    true,
  );
});
test('versioned area and selected-asset scopes constrain every summary/binding without mutating legacy dashboards', () => {
  const legacy = { id: 'old', name: 'Old', schemaVersion: 1, widgets: [] };
  assert.deepEqual([...dashboardAssetIds(h, site, legacy)], [a, b]);
  assert.deepEqual([...dashboardAssetIds(h, site, dashboard({ kind: 'area', areaId: area }))], [a]);
  assert.deepEqual(
    [...dashboardAssetIds(h, site, dashboard({ kind: 'assets', assetIds: [b] }))],
    [b],
  );
  const p = { schemaVersion: 1, dashboards: [legacy], defaultDashboardId: 'old' };
  assert.deepEqual(parseSitePresentation(p), p);
  assert.deepEqual(
    parseSitePresentation(presentation(dashboard({ kind: 'area', areaId: area }))),
    presentation(dashboard({ kind: 'area', areaId: area })),
  );
});
test('missing, duplicate, unknown and inaccessible scopes fail closed', () => {
  for (const scope of [
    undefined,
    { kind: 'assets', assetIds: [] },
    { kind: 'assets', assetIds: [a, a] },
    { kind: 'area', areaId: 'bad' },
    { kind: 'all' },
    { kind: 'site', extra: true },
  ])
    assert.throws(() => parseSitePresentation(presentation(dashboard(scope))));
  assert.throws(() => dashboardAssetIds(h, site, dashboard({ kind: 'assets', assetIds: [other] })));
  assert.throws(() => dashboardAssetIds(h, site, dashboard({ kind: 'area', areaId: other })));
  assert.throws(() =>
    parseSitePresentation(presentation({ ...dashboard({ kind: 'site' }), schemaVersion: 1 })),
  );
  assert.throws(() =>
    parseSitePresentation(presentation({ ...dashboard({ kind: 'site' }), schemaVersion: '2' })),
  );
});
test('a widget outside an explicitly selected asset scope cannot be saved', () => {
  const d = dashboard({ kind: 'assets', assetIds: [a] });
  d.widgets = [
    {
      id: 'w',
      type: 'value',
      title: 'Value',
      assetId: b,
      measurementId: 'temp',
      appearance: 'standard',
      layout: { x: 0, y: 0, cols: 8, rows: 6 },
    },
  ];
  assert.throws(() =>
    validateSiteBindings(
      presentation(d),
      dashboardAssetIds(h, site, d),
      new Map([
        [
          b,
          {
            id: b,
            type: 'MACHINE',
            model: { telemetry: [{ id: 'temp', dataType: 'number' }], capabilities: {} },
          },
        ],
      ]),
    ),
  );
});

test('absent Entity Data presentation values expose automatic dashboards without false failures', () => {
  const rows = libraryEntries({ id: site, name: 'Workshop', type: 'FACTORY', presentation: '' }, h);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].id, '__automatic');
  assert.throws(
    () => libraryEntries({ id: site, name: 'Workshop', type: 'FACTORY', presentation: '{' }, h),
    /not valid JSON/,
  );
});

test('custom dashboard discovery hides generated overviews without mutating metadata or saved defaults', async () => {
  const { customDashboardEntries, dashboardScopeContext } =
    await import('../dist/app/factory/model/dashboard-library.js');
  const owner = {
    id: a,
    name: 'Mill',
    type: 'MACHINE',
    presentation: {
      dashboards: [{ id: 'custom', name: 'Operations' }],
      defaultDashboardId: 'custom',
    },
  };
  const indexed = libraryEntries(owner, h);
  const before = structuredClone(indexed);
  const custom = customDashboardEntries(indexed);
  assert.deepEqual(
    custom.map((d) => d.id),
    ['custom'],
  );
  assert.equal(custom[0].isDefault, true);
  assert.equal(dashboardScopeContext(custom[0], h), 'Asset · Mill');
  assert.deepEqual(indexed, before);
  const empty = libraryEntries({ ...owner, presentation: null }, h);
  assert.deepEqual(customDashboardEntries(empty), []);
});

test('library scope names describe Site, Area and selected assets rather than a separate owner column', async () => {
  const { customDashboardEntries, dashboardScopeContext } =
    await import('../dist/app/factory/model/dashboard-library.js');
  const label = (scope) =>
    dashboardScopeContext(
      customDashboardEntries(
        libraryEntries(
          {
            id: site,
            name: 'Workshop',
            type: 'FACTORY',
            presentation: { siteDashboards: presentation(dashboard(scope)) },
          },
          h,
        ),
      )[0],
      h,
    );
  assert.equal(label({ kind: 'site' }), 'Site · Workshop');
  assert.equal(label({ kind: 'area', areaId: area }), 'Area · Machining');
  assert.equal(label({ kind: 'assets', assetIds: [a] }), 'Asset · Mill');
  assert.equal(label({ kind: 'assets', assetIds: [a, b] }), '2 assets');
});
