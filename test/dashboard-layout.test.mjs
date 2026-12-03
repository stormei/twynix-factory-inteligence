import assert from 'node:assert/strict';
import test from 'node:test';
import {
  normalizeDashboardLayout,
  expandAvailabilityLayout,
} from '../dist/app/factory/model/dashboard-layout.js';
import { parseFactoryModel } from '../dist/app/factory/model/factory-model-validator.js';

const widget = (id, extra = {}) => ({
  id,
  type: 'value',
  signalId: 'temperature',
  title: 'Temperature',
  size: 'standard',
  appearance: 'standard',
  ...extra,
});
const model = (widgets) => ({
  schemaVersion: 1,
  identity: {},
  telemetry: [{ id: 'temperature', key: 'temp', name: 'Temperature', dataType: 'number' }],
  capabilities: {},
  presentation: {
    dashboards: [{ id: 'main', name: 'Main', schemaVersion: 1, widgets }],
    defaultDashboardId: 'main',
  },
});

test('migrates legacy widths into deterministic nonoverlapping positions without mutation', () => {
  const original = [widget('a'), widget('b'), widget('c', { size: 'wide' })];
  const before = structuredClone(original);
  const migrated = normalizeDashboardLayout(original);
  assert.deepEqual(
    migrated.map((item) => item.layout),
    [
      { x: 0, y: 0, cols: 12, rows: 4 },
      { x: 12, y: 0, cols: 12, rows: 4 },
      { x: 0, y: 4, cols: 24, rows: 4 },
    ],
  );
  assert.deepEqual(original, before);
  assert.deepEqual(normalizeDashboardLayout(migrated), migrated);
});

test('preserves saved positions while placing legacy widgets into unoccupied space', () => {
  const saved = { x: 0, y: 0, cols: 12, rows: 6 };
  const mixed = normalizeDashboardLayout([widget('legacy'), widget('saved', { layout: saved })]);
  assert.deepEqual(mixed[0].layout, { x: 12, y: 0, cols: 12, rows: 4 });
  assert.deepEqual(mixed[1].layout, saved);
  assert.notEqual(mixed[1].layout, saved);
});

test('preserves layout and signal bindings through ThingsBoard JSON round trip', () => {
  const configured = model([widget('a', { layout: { x: 3, y: 4, cols: 8, rows: 3 } })]);
  const parsed = parseFactoryModel(JSON.parse(JSON.stringify(configured)));
  assert.equal(parsed.presentation.dashboards[0].schemaVersion, 2);
  assert.deepEqual(parsed.presentation.dashboards[0].widgets[0].layout, {
    x: 6,
    y: 8,
    cols: 16,
    rows: 6,
  });
  assert.equal(parsed.presentation.dashboards[0].widgets[0].signalId, 'temperature');
  assert.deepEqual(
    parseFactoryModel(JSON.parse(JSON.stringify(parsed))).presentation,
    parsed.presentation,
  );
});

test('rejects malformed, out-of-grid and overlapping saved layouts', () => {
  for (const layout of [
    { x: -1, y: 0, cols: 6, rows: 2 },
    { x: 8, y: 0, cols: 6, rows: 2 },
    { x: 0.5, y: 0, cols: 6, rows: 2 },
    { x: 0, y: 0, cols: 0, rows: 2 },
    { x: 0, y: 999, cols: 6, rows: 2 },
    { x: 0, y: 0, cols: 6 },
  ])
    assert.throws(() => parseFactoryModel(model([widget('a', { layout })])), /layout/);
  const layout = { x: 0, y: 0, cols: 6, rows: 2 };
  assert.throws(
    () => parseFactoryModel(model([widget('a', { layout }), widget('b', { layout })])),
    /overlap/,
  );
});

test('fine grid accepts single-cell positioning and preserves geometry on reopening', () => {
  const configured = model([widget('a', { layout: { x: 1, y: 1, cols: 7, rows: 5 } })]);
  configured.presentation.dashboards[0].schemaVersion = 2;
  const parsed = parseFactoryModel(configured);
  assert.deepEqual(parsed.presentation, configured.presentation);
  assert.deepEqual(
    parseFactoryModel(JSON.parse(JSON.stringify(parsed))).presentation,
    parsed.presentation,
  );
});

test('availability expansion preserves saved geometry and moves overlapping widgets temporarily', () => {
  const saved = [
    widget('kpi', { type: 'availability', layout: { x: 0, y: 0, cols: 24, rows: 6 } }),
    widget('next', { layout: { x: 0, y: 6, cols: 12, rows: 4 } }),
  ];
  const before = structuredClone(saved);
  const expanded = expandAvailabilityLayout(saved, ['kpi']);
  assert.equal(expanded[0].layout.rows, 10);
  assert.equal(expanded[1].layout.y, 10);
  assert.deepEqual(saved, before);
  assert.deepEqual(expandAvailabilityLayout(saved, []), before);
});

test('empty automatic availability shrinks and moves following widgets without mutating saved geometry', async () => {
  const { compactEmptyAvailabilityLayout } =
    await import('../dist/app/factory/model/dashboard-layout.js');
  const widgets = [
    { id: 'availability', type: 'availability', layout: { x: 0, y: 0, cols: 24, rows: 6 } },
    { id: 'state', type: 'stateChanges', layout: { x: 0, y: 6, cols: 24, rows: 6 } },
    { id: 'measurement', type: 'value', layout: { x: 0, y: 12, cols: 12, rows: 4 } },
  ];
  const original = structuredClone(widgets);
  const result = compactEmptyAvailabilityLayout(widgets);
  assert.equal(result[0].layout.rows, 3);
  assert.equal(result[1].layout.y, 3);
  assert.equal(result[2].layout.y, 9);
  assert.deepEqual(widgets, original);
});
