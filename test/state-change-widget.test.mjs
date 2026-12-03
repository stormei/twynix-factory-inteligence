import assert from 'node:assert/strict';
import test from 'node:test';
import { parseFactoryModel } from '../dist/app/factory/model/factory-model-validator.js';
import { observeStateChange } from '../dist/app/factory/model/state-change-observation.js';
import { stateHistoryPoints, stateHistorySamples, stateHistorySegments, stateHistoryTransitions } from '../dist/app/factory/model/state-history.js';
import { normalizeDashboardLayout } from '../dist/app/factory/model/dashboard-layout.js';

const widget = {
  id: 'changes',
  type: 'stateChanges',
  signalId: 'machineState',
  title: 'State changes',
  size: 'wide',
  appearance: 'standard',
  layout: { x: 0, y: 0, cols: 24, rows: 6 },
};
const model = (value = widget) => ({
  schemaVersion: 1,
  identity: {},
  telemetry: [
    { id: 'machineState', key: 'machineState', name: 'Machine state', dataType: 'string' },
  ],
  capabilities: { stateMonitoring: { enabled: true, signal: 'machineState' } },
  presentation: {
    dashboards: [{ id: 'main', name: 'Main', schemaVersion: 2, widgets: [value] }],
    defaultDashboardId: 'main',
  },
});

test('state-change widget persists with the configured normalized signal and layout', () => {
  const parsed = parseFactoryModel(JSON.parse(JSON.stringify(model())));
  assert.deepEqual(parsed.presentation.dashboards[0].widgets[0], widget);
});

test('a newly added state timeline starts with enough vertical space', () => {
  const [placed] = normalizeDashboardLayout([{ ...widget, layout: undefined }]);
  assert.equal(placed.layout.rows, 6);
});

test('state-change widget cannot bind arbitrary raw or unconfigured telemetry', () => {
  assert.throws(
    () => parseFactoryModel(model({ ...widget, signalId: 'other' })),
    /not configured|machine state signal/,
  );
  assert.throws(
    () => parseFactoryModel({ ...model(), capabilities: {} }),
    /configured machine state signal|enabled StateMonitoring/,
  );
  assert.throws(() => parseFactoryModel(model({ ...widget, type: 'unknown' })), /invalid widget/);
});

test('records only new canonical ThingsBoard transitions with their source timestamps', () => {
  const previous = { value: 'RUNNING', timestamp: 100 };
  assert.deepEqual(observeStateChange(previous, { value: 'STOPPED', timestamp: 200 }), {
    state: 'STOPPED',
    timestamp: 200,
  });
  assert.equal(observeStateChange(previous, { value: 'RUNNING', timestamp: 200 }), null);
  assert.equal(observeStateChange(previous, { value: 'FAULT', timestamp: 100 }), null);
  assert.equal(observeStateChange(previous, { value: 'FAULT', timestamp: 99 }), null);
  assert.equal(observeStateChange(previous, { value: 'OFFLINE', timestamp: 200 }), null);
  assert.equal(observeStateChange(previous, { value: 1, timestamp: 200 }), null);
  assert.equal(observeStateChange(null, { value: 'STOPPED', timestamp: 200 }), null);
  assert.equal(
    observeStateChange({ value: 'UNKNOWN', timestamp: 100 }, { value: 'RUNNING', timestamp: 200 }),
    null,
  );
});

test('historical state observations preserve source timestamps and ignore malformed or repeated values', () => {
  assert.deepEqual(stateHistoryPoints([
    { ts: 30, value: 'STOPPED' }, { ts: 20, value: 'RUNNING' },
    { ts: 10, value: 'RUNNING' }, { ts: 25, value: 'RUNNING' },
    { ts: 40, value: 'OFFLINE' }, { ts: 50, value: 'FAULT' },
    { ts: 60, value: 'SETUP' },
  ], 15, 55), [
    { state: 'RUNNING', timestamp: 20 },
    { state: 'STOPPED', timestamp: 30 },
    { state: 'FAULT', timestamp: 50 },
  ]);
  assert.deepEqual(stateHistoryPoints(null, 0, 10), []);
});

test('timeline uses one state at a time and leaves missing sample intervals unassigned', () => {
  const samples = stateHistorySamples([
    { ts: 101000, value: 'RUNNING' }, { ts: 2000, value: 'STOPPED' },
    { ts: 100000, value: 'STOPPED' }, { ts: 1000, value: 'RUNNING' },
    { ts: 0, value: 'RUNNING' },
  ], 0, 102000);
  assert.deepEqual(stateHistorySegments(samples, 0, 102000), [
    { start: 0, end: 2000, state: 'RUNNING' },
    { start: 2000, end: 100000, state: null },
    { start: 100000, end: 101000, state: 'STOPPED' },
    { start: 101000, end: 102000, state: 'RUNNING' },
  ]);
  assert.deepEqual(stateHistorySegments([], 0, 1000), [{ start: 0, end: 1000, state: null }]);
  assert.deepEqual(stateHistorySegments([{ state: 'RUNNING', timestamp: 1000 }], 0, 62_000), [
    { start: 0, end: 62_000, state: null },
  ]);
  assert.deepEqual(stateHistoryTransitions(samples, 0, 102000), [
    { from: 'RUNNING', to: 'STOPPED', timestamp: 2000 },
    { from: 'STOPPED', to: 'RUNNING', timestamp: 101000 },
  ]);
});
