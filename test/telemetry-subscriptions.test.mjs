import assert from 'node:assert/strict';
import test from 'node:test';
import { planTelemetrySubscriptions } from '../dist/app/core/realtime/telemetry-subscriptions.js';

const definitions = [
  { id: 'machineActive', key: 'machineActive', name: 'Machine active', dataType: 'boolean' },
  { id: 'spindleSpeed', entityId: 'kepware', key: 'Channel1.CNC07.Spindle.Speed', name: 'Spindle speed', dataType: 'number' },
  { id: 'temperature', entityId: 'kepware', key: 'Channel1.CNC07.Temperature', name: 'Temperature', dataType: 'number' },
];
const entities = [{ entityType: 'DEVICE', id: 'kepware' }];

test('resolves machine-derived and Kepware raw signals to separate entities', () => {
  assert.deepEqual(planTelemetrySubscriptions('machine', definitions, ['machineActive', 'spindleSpeed'], entities), [
    { entity: { entityType: 'ASSET', id: 'machine' }, keys: ['machineActive'], signals: [{ id: 'machineActive', key: 'machineActive' }] },
    { entity: { entityType: 'DEVICE', id: 'kepware' }, keys: ['Channel1.CNC07.Spindle.Speed'], signals: [{ id: 'spindleSpeed', key: 'Channel1.CNC07.Spindle.Speed' }] },
  ]);
});

test('groups signals on one source and deduplicates repeated signal requests', () => {
  const groups = planTelemetrySubscriptions('machine', definitions, ['spindleSpeed', 'temperature', 'spindleSpeed'], entities);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].keys.length, 2);
  assert.equal(groups[0].signals.length, 2);
});

test('does not subscribe to raw signals that the view did not request', () => {
  const groups = planTelemetrySubscriptions('machine', definitions, ['machineActive']);
  assert.equal(groups.length, 1);
  assert.deepEqual(groups[0].keys, ['machineActive']);
  assert.deepEqual(planTelemetrySubscriptions('machine', definitions, []), []);
});

test('supports external ASSET sources without assuming every external ID is a device', () => {
  const groups = planTelemetrySubscriptions('machine', definitions, ['spindleSpeed'], [{ entityType: 'ASSET', id: 'kepware' }]);
  assert.equal(groups[0].entity.entityType, 'ASSET');
});

test('keeps logical aliases while subscribing to a physical key once', () => {
  const aliases = [definitions[0], { ...definitions[0], id: 'activity' }];
  const groups = planTelemetrySubscriptions('machine', aliases, ['machineActive', 'activity']);
  assert.deepEqual(groups[0].keys, ['machineActive']);
  assert.equal(groups[0].signals.length, 2);
});

test('fails explicitly on unresolved metadata, unknown signals, or duplicate definitions', () => {
  assert.throws(() => planTelemetrySubscriptions('machine', definitions, ['spindleSpeed']), /Unresolved telemetry entity/);
  assert.throws(() => planTelemetrySubscriptions('machine', definitions, ['missing']), /Unknown telemetry ID/);
  assert.throws(() => planTelemetrySubscriptions('machine', [definitions[0], definitions[0]], []), /Duplicate telemetry ID/);
});

test('rejects conflicting entity metadata and empty source IDs', () => {
  assert.throws(() => planTelemetrySubscriptions('machine', definitions, [], [{ entityType: 'DEVICE', id: 'machine' }]), /Conflicting entity types/);
  assert.throws(() => planTelemetrySubscriptions('', definitions, []), /MACHINE asset ID/);
  assert.throws(() => planTelemetrySubscriptions('machine', [{ ...definitions[0], entityId: '' }], ['machineActive']), /Unresolved telemetry entity/);
});

test('planning does not mutate source definitions or entity metadata', () => {
  const snapshot = structuredClone({ definitions, entities });
  const groups = planTelemetrySubscriptions('machine', definitions, ['spindleSpeed'], entities);
  groups[0].entity.id = 'changed';
  assert.deepEqual({ definitions, entities }, snapshot);
});

test('uses the resolved key-limited Entity View rather than falling back to its raw device', () => {
  const groups = planTelemetrySubscriptions('machine', definitions, ['spindleSpeed'], [
    { entityType: 'ENTITY_VIEW', id: 'kepware' },
  ]);
  assert.deepEqual(groups[0].entity, { entityType: 'ENTITY_VIEW', id: 'kepware' });
  assert.deepEqual(groups[0].keys, ['Channel1.CNC07.Spindle.Speed']);
});
