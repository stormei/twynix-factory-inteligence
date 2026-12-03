import test from 'node:test';
import assert from 'node:assert/strict';
import {
  measurementAlarmPayload,
  validateMeasurementAlarm,
  sameAlarmConfiguration,
} from '../dist/app/factory/model/measurement-alarm.js';
const id = '9e4d14c0-bef6-11f1-9ed8-e7987367a071',
  device = '986a0300-bef7-11f1-9ed8-e7987367a071';
const signal = { id: 'temp', key: 'raw.temperature', name: 'Temperature', dataType: 'number' };
const alarm = {
  schemaVersion: 1,
  measurementId: 'temp',
  direction: 'above',
  threshold: 80,
  clearAt: 75,
  delaySeconds: 30,
  severity: 'MAJOR',
};
test('native alarm belongs to machine while reading its registered external source', () => {
  const p = measurementAlarmPayload(id, signal, { id: device, entityType: 'DEVICE' }, alarm);
  assert.equal(p.entityId.id, id);
  assert.equal(p.configuration.type, 'ALARM');
  assert.deepEqual(p.configuration.arguments.reading, {
    refEntityId: { id: device, entityType: 'DEVICE' },
    refEntityKey: { key: signal.key, type: 'TS_LATEST' },
  });
  assert.equal(p.configuration.arguments.reading.defaultValue, undefined);
  assert.equal(
    p.configuration.createRules.MAJOR.condition.expression.expression,
    'return reading > 80;',
  );
  assert.equal(p.configuration.clearRule.condition.expression.expression, 'return reading <= 75;');
  assert.equal(p.configuration.createRules.MAJOR.condition.type, 'DURATION');
  assert.equal(p.configuration.createRules.MAJOR.condition.unit, 'SECONDS');
  assert.equal(p.configuration.propagate, false);
  assert.deepEqual(p.additionalInfo.factoryMeasurementAlarm, alarm);
});
test('low alarms invert trigger/clear without a frontend runtime evaluator', () => {
  const p = measurementAlarmPayload(
    id,
    signal,
    { id, entityType: 'ASSET' },
    { ...alarm, direction: 'below', threshold: 10, clearAt: 12, delaySeconds: 0 },
  );
  assert.equal(
    p.configuration.createRules.MAJOR.condition.expression.expression,
    'return reading < 10;',
  );
  assert.equal(p.configuration.clearRule.condition.expression.expression, 'return reading >= 12;');
  assert.equal(p.configuration.createRules.MAJOR.condition.type, 'SIMPLE');
  assert.equal(p.configuration.createRules.MAJOR.condition.value, undefined);
});
test('rejects invalid hysteresis, delay, threshold and severity', () => {
  for (const patch of [
    { clearAt: 81 },
    { threshold: NaN },
    { threshold: Infinity },
    { delaySeconds: -1 },
    { delaySeconds: 3601 },
    { delaySeconds: 0.5 },
    { severity: 'UNKNOWN' },
    { schemaVersion: 2 },
  ])
    assert.throws(() => validateMeasurementAlarm({ ...alarm, ...patch }));
  assert.throws(() =>
    validateMeasurementAlarm({ ...alarm, direction: 'below', threshold: 10, clearAt: 9 }),
  );
});
test('unregistered, nonnumeric and entity-view sources cannot create native machine alarms', () => {
  for (const [s, src, a] of [
    [{ ...signal, dataType: 'string' }, { id, entityType: 'ASSET' }, alarm],
    [signal, { id, entityType: 'ENTITY_VIEW' }, alarm],
    [signal, { id: 'wrong', entityType: 'DEVICE' }, alarm],
    [signal, { id, entityType: 'ASSET' }, { ...alarm, measurementId: 'other' }],
  ])
    assert.throws(() => measurementAlarmPayload(id, s, src, a));
});
test('readback ignores native null defaults but detects changed rules and source bindings', () => {
  const config = measurementAlarmPayload(
    id,
    signal,
    { id, entityType: 'ASSET' },
    alarm,
  ).configuration;
  const native = structuredClone(config);
  native.output = null;
  native.propagateRelationTypes = [];
  native.clearRule.alarmDetails = null;
  assert.equal(sameAlarmConfiguration(config, native), true);
  native.clearRule.condition.expression.expression = 'return true;';
  assert.equal(sameAlarmConfiguration(config, native), false);
});
