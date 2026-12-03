import assert from 'node:assert/strict';
import test from 'node:test';
import {
  automaticDashboard,
  resolveMachineDashboard,
  AUTOMATIC_DASHBOARD_ID,
} from '../dist/app/factory/model/automatic-dashboard.js';
import { layoutsOverlap } from '../dist/app/factory/model/dashboard-layout.js';
import { parseFactoryModel } from '../dist/app/factory/model/factory-model-validator.js';
const model = () => ({
  schemaVersion: 1,
  identity: {},
  telemetry: [
    { id: 'state', key: 'machineState', name: 'State', dataType: 'string' },
    { id: 'active', key: 'machineActive', name: 'Active', dataType: 'boolean' },
    {
      id: 'temp',
      entityId: 'source-device',
      key: 'temperature',
      name: 'Temperature',
      dataType: 'number',
      range: { min: 0, max: 100 },
      decimals: 1,
    },
    { id: 'power', key: 'power', name: 'Power', dataType: 'number', historize: true },
    { id: 'mode', key: 'mode', name: 'Mode', dataType: 'string' },
  ],
  capabilities: {
    stateMonitoring: { enabled: true, signal: 'state' },
    activityMonitoring: { enabled: true, active: 'active', label: 'Activity' },
  },
  presentation: { dashboards: [] },
});
test('automatic view uses configured signals and inherited metadata without changing persisted model', () => {
  const m = model();
  const before = structuredClone(m);
  const d = automaticDashboard(m);
  assert.deepEqual(
    d.widgets.map((w) => [w.type, w.signalId]),
    [
      ['state', 'state'],
      ['gauge', 'temp'],
      ['trend', 'power'],
      ['value', 'mode'],
      ['stateChanges', 'state'],
    ],
  );
  assert.equal(d.widgets[1].min, undefined);
  assert.equal(d.widgets[1].max, undefined);
  for (const [index, w] of d.widgets.entries())
    for (const other of d.widgets.slice(index + 1))
      assert.equal(layoutsOverlap(w.layout, other.layout), false);
  assert.deepEqual(m, before);
  m.telemetry[2].name = 'Bearing temperature';
  m.telemetry[2].range.max = 200;
  assert.equal(automaticDashboard(m).widgets[1].title, 'Bearing temperature');
  m.telemetry.splice(3, 1);
  assert.equal(
    automaticDashboard(m).widgets.some((w) => w.signalId === 'power'),
    false,
  );
});
test('availability requires configured local state and calendar; activity is a fallback capability', () => {
  const m = model();
  m.productionCalendar = { revisions: [{}] };
  assert.equal(automaticDashboard(m).widgets[0].type, 'availability');
  m.capabilities.stateMonitoring.enabled = false;
  const widgets = automaticDashboard(m).widgets;
  assert.equal(
    widgets.some((w) => w.type === 'availability'),
    false,
  );
  assert.equal(widgets[0].type, 'activity');
});
test('custom dashboard defaults remain intact and automatic view can be selected explicitly', () => {
  const m = model();
  const custom = { id: 'custom', name: 'Operations', schemaVersion: 2, widgets: [] };
  m.presentation = { dashboards: [custom], defaultDashboardId: 'custom' };
  assert.equal(resolveMachineDashboard(m).id, 'custom');
  assert.equal(resolveMachineDashboard(m, AUTOMATIC_DASHBOARD_ID).id, AUTOMATIC_DASHBOARD_ID);
  assert.deepEqual(m.presentation.dashboards, [custom]);
  m.presentation.defaultDashboardId = AUTOMATIC_DASHBOARD_ID;
  assert.equal(parseFactoryModel(m).presentation.defaultDashboardId, AUTOMATIC_DASHBOARD_ID);
  m.presentation.dashboards = [];
  assert.equal(parseFactoryModel(m).presentation.defaultDashboardId, AUTOMATIC_DASHBOARD_ID);
});

test('automatic overview gives availability a full-width instrument row above state, measurements and timeline', () => {
  const m = model();
  m.productionCalendar = { revisions: [{}] };
  const d = automaticDashboard(m);
  assert.deepEqual(d.widgets.find((w) => w.type === 'availability').layout, {
    x: 0,
    y: 0,
    cols: 24,
    rows: 4,
  });
  const top = d.widgets.filter((w) => w.layout.y === 4);
  assert.deepEqual(
    top.map((w) => w.type),
    ['state', 'gauge', 'trend'],
  );
  assert.ok(top.every((w) => w.layout.cols === 8 && w.layout.rows === 5));
  assert.equal(d.widgets.find((w) => w.type === 'stateChanges').layout.y, 9);
  for (const [i, w] of d.widgets.entries())
    for (const other of d.widgets.slice(i + 1))
      assert.equal(layoutsOverlap(w.layout, other.layout), false);
});

test('automatic overview fills the first row for one or two configured readings without changing saved layouts', () => {
  const m = model();
  m.telemetry = m.telemetry.slice(0, 2);
  const custom = { id: 'custom', name: 'Custom', schemaVersion: 2, widgets: [] };
  m.presentation.dashboards = [custom];
  const before = structuredClone(m);
  assert.deepEqual(automaticDashboard(m).widgets[0].layout, { x: 0, y: 0, cols: 24, rows: 2 });
  m.productionCalendar = { revisions: [{}] };
  const top = automaticDashboard(m).widgets.filter((widget) => widget.layout.y === 0);
  assert.deepEqual(
    top.map((widget) => widget.layout.cols),
    [24],
  );
  assert.deepEqual(automaticDashboard(m).widgets.find((w) => w.type === 'state').layout, {
    x: 0,
    y: 4,
    cols: 24,
    rows: 2,
  });
  assert.deepEqual(m.presentation, before.presentation);
});

test('automatic monitoring workspace places normalized state in its header without leaving a blank canvas row', () => {
  const m = model();
  m.productionCalendar = { revisions: [{}] };
  const before = structuredClone(m);
  const d = automaticDashboard(m, { stateInHeader: true });
  assert.equal(
    d.widgets.some((w) => w.type === 'state'),
    false,
  );
  assert.deepEqual(d.widgets.find((w) => w.type === 'stateChanges').layout, {
    x: 0,
    y: 9,
    cols: 24,
    rows: 7,
  });
  assert.deepEqual(
    d.widgets.filter((w) => w.layout.y === 4).map((w) => w.type),
    ['gauge', 'trend', 'value'],
  );
  const stateOnly = model();
  stateOnly.telemetry = stateOnly.telemetry.slice(0, 2);
  stateOnly.productionCalendar = { revisions: [{}] };
  const simple = automaticDashboard(stateOnly, { stateInHeader: true });
  assert.equal(simple.widgets.find((w) => w.type === 'stateChanges').layout.y, 4);
  assert.deepEqual(m, before);
  for (const [i, w] of d.widgets.entries())
    for (const other of d.widgets.slice(i + 1))
      assert.equal(layoutsOverlap(w.layout, other.layout), false);
});
