import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildMachineStateCalculatedField,
  findMachineStateCalculatedField,
  buildMachineStateScript,
  buildMachineStateTestExpression,
  machineStateTestOutputMatches,
  machineStateTestValue,
  parseMachineStateCalculatedField,
  parseMachineStateCalculatedFieldSource,
  parseMachineStateScript,
  validateMachineStateMapping,
} from '../dist/app/factory/model/machine-state-calculation.js';

const base = {
  source: { entityId: 'device-1', entityType: 'DEVICE', key: 'status', dataType: 'string' },
  mappings: [
    { rawValue: 'RUN', state: 'RUNNING' },
    { rawValue: '3', state: 'STOPPED' },
  ],
};

test('generates a ThingsBoard script with fixed canonical outputs and no free-form TBEL input', () => {
  const script = buildMachineStateScript(base);
  assert.match(script, /rawState == "RUN"/);
  assert.match(script, /"machineState": "RUNNING"/);
  assert.match(script, /"machineState": "STOPPED"/);
  assert.match(script, /"machineActive": true/);
  assert.match(script, /"machineActive": false/);
  assert.match(script, /return \{\};/);
  assert.match(script, /factory-machine-state-map:v1/);
  assert.doesNotMatch(script, /function calculate|function_prototype|ctx\.latestTs/);
  assert.match(script, /return \{ "machineState": "RUNNING", "machineActive": true \};/);
  assert.equal(script.split('\n').slice(1).join('\n'), buildMachineStateTestExpression(base));
});

test('builds a MACHINE calculated field that subscribes to an external telemetry source', () => {
  const field = buildMachineStateCalculatedField('machine-1', base);
  assert.equal(field.entityId.id, 'machine-1');
  assert.deepEqual(field.configuration.arguments['rawState'], {
    refEntityId: { id: 'device-1', entityType: 'DEVICE' },
    refEntityKey: { key: 'status', type: 'TS_LATEST' },
  });
  assert.equal(field.configuration.type, 'SCRIPT');
  assert.equal(typeof field.configuration.expression, 'string');
  assert.match(field.configuration.expression, /factory-machine-state-map:v1/);
  assert.equal('script' in field.configuration, false);
  assert.equal(field.configuration.output.type, 'TIME_SERIES');
  assert.equal(field.configuration.output.strategy.sendWsUpdate, true);
});

test('builds a testScript expression body using scalar ThingsBoard SINGLE_VALUE arguments', () => {
  const expression = buildMachineStateTestExpression(base);
  assert.match(expression, /if \(rawState == "RUN"\)/);
  assert.match(expression, /"machineState": "RUNNING"/);
  assert.match(expression, /"machineActive": true/);
  assert.doesNotMatch(expression, /function calculate/);
  assert.doesNotMatch(expression, /factory-machine-state-map:v1/);
  assert.match(expression, /return \{\};/);
});

test('preserves mapping choices in the generated calculated field for later editing', () => {
  const restored = parseMachineStateScript(buildMachineStateScript(base));
  assert.deepEqual(restored, { dataType: 'string', mappings: base.mappings });
});

test('reconstructs expression-body mappings when the metadata marker is absent', () => {
  const script = buildMachineStateScript(base).split('\n').slice(1).join('\n');
  assert.deepEqual(parseMachineStateScript(script), {
    dataType: 'string',
    mappings: base.mappings,
  });
});

test('still reconstructs mappings from old calculate-function scripts', () => {
  const script = [
    'function calculate(ctx, rawState) {',
    '  if (rawState == "RUN") { return { "ts": ctx.latestTs, "values": { "machineState": "RUNNING", "machineActive": true } }; }',
    '  if (rawState == "3") { return { "ts": ctx.latestTs, "values": { "machineState": "STOPPED", "machineActive": false } }; }',
    '  return {};',
    '}',
  ].join('\n');
  assert.deepEqual(parseMachineStateScript(script), {
    dataType: 'string',
    mappings: base.mappings,
  });
});

test('reopens a legacy ThingsBoard field from its expression and source arguments', () => {
  const field = buildMachineStateCalculatedField('machine-1', base, 'calculated-field-1');
  field.configuration.expression = field.configuration.expression.split('\n').slice(1).join('\n');
  assert.deepEqual(parseMachineStateCalculatedField(field), {
    id: 'calculated-field-1',
    mapping: base,
  });
});

test('preserves string typing for numeric-looking raw values during legacy import', () => {
  const stringMapping = { ...base, mappings: [{ rawValue: '001', state: 'RUNNING' }] };
  const script = buildMachineStateScript(stringMapping).split('\n').slice(1).join('\n');
  assert.deepEqual(parseMachineStateScript(script), {
    dataType: 'string',
    mappings: stringMapping.mappings,
  });
});

test('restores the source and visual rows from a ThingsBoard Calculated Field response', () => {
  const field = buildMachineStateCalculatedField('machine-1', base, 'calculated-field-1');
  assert.deepEqual(parseMachineStateCalculatedField(field), {
    id: 'calculated-field-1',
    mapping: base,
  });
});

test('restores a saved field when ThingsBoard omits the nested configuration discriminator', () => {
  const field = buildMachineStateCalculatedField('machine-1', base, 'calculated-field-1');
  delete field.configuration.type;
  assert.deepEqual(parseMachineStateCalculatedField(field), {
    id: 'calculated-field-1',
    mapping: base,
  });
});

test('retains the source reference from a ThingsBoard field whose expression was not stored', () => {
  const field = buildMachineStateCalculatedField('machine-1', base, 'calculated-field-1');
  field.configuration.expression = null;
  assert.deepEqual(parseMachineStateCalculatedFieldSource(field), {
    entityId: 'device-1',
    entityType: 'DEVICE',
    key: 'status',
  });
  assert.equal(parseMachineStateCalculatedField(field), null);
});

test('does not treat a saved field without its visual mapping metadata as restorable', () => {
  const field = buildMachineStateCalculatedField('machine-1', base);
  field.configuration.expression = 'function calculate(ctx, rawState) { return {}; }';
  assert.equal(parseMachineStateCalculatedField(field), null);
});

test('rejects duplicate, blank, invalid, and noncanonical mappings', () => {
  assert.match(validateMachineStateMapping({ ...base, mappings: [] }) ?? '', /at least one/);
  assert.match(
    validateMachineStateMapping({
      ...base,
      source: { ...base.source, dataType: 'number' },
      mappings: [
        { rawValue: '1', state: 'RUNNING' },
        { rawValue: '1.0', state: 'STOPPED' },
      ],
    }) ?? '',
    /more than once/,
  );
  assert.match(
    validateMachineStateMapping({ ...base, mappings: [{ rawValue: '', state: 'RUNNING' }] }) ?? '',
    /Enter a raw value/,
  );
  assert.match(
    validateMachineStateMapping({ ...base, mappings: [{ rawValue: '1', state: 'OFFLINE' }] }) ?? '',
    /supported machine state/,
  );
});

test('uses source data type when producing representative ThingsBoard test values', () => {
  assert.equal(machineStateTestValue('true', 'boolean'), true);
  assert.equal(machineStateTestValue('001', 'integer'), 1);
  assert.equal(machineStateTestValue('1.25', 'number'), 1.25);
  assert.equal(machineStateTestValue('RUN', 'string'), 'RUN');
  assert.throws(() => machineStateTestValue('1.1', 'integer'), /not a valid integer/);
});

test('matches direct Calculated Field testScript outputs after API output unwrapping', () => {
  assert.equal(
    machineStateTestOutputMatches({ machineState: 'RUNNING', machineActive: true }, 'RUNNING'),
    true,
  );
  assert.equal(
    machineStateTestOutputMatches(
      JSON.stringify({ machineState: 'IDLE', machineActive: false }),
      'IDLE',
    ),
    true,
  );
  assert.equal(
    machineStateTestOutputMatches(
      [{ ts: 123, values: { machineState: 'FAULT', machineActive: false } }],
      'FAULT',
    ),
    true,
  );
  assert.equal(
    machineStateTestOutputMatches({ machineState: 'STOPPED', machineActive: true }, 'STOPPED'),
    false,
  );
  assert.equal(
    machineStateTestOutputMatches(
      { output: { machineState: 'SETUP', machineActive: false } },
      'SETUP',
    ),
    true,
  );
});

test('reopens generated state settings and reuses their native ID on update', () => {
  const saved = buildMachineStateCalculatedField('machine-1', base, 'existing-field');
  const fields = [{ name: 'Unrelated calculated field' }, saved];
  const existing = findMachineStateCalculatedField(fields);
  assert.equal(existing, saved);
  const restored = parseMachineStateCalculatedField(existing);
  assert.deepEqual(restored.mapping, base);
  const update = buildMachineStateCalculatedField('machine-1', restored.mapping, restored.id);
  assert.equal(update.id.id, 'existing-field');
  assert.deepEqual(parseMachineStateCalculatedField(update).mapping, base);
});

test('recognizes the asset terminology alias without selecting unrelated scripts', () => {
  const saved = {
    ...buildMachineStateCalculatedField('machine-1', base, 'legacy-field'),
    name: 'Factory asset state',
  };
  assert.equal(findMachineStateCalculatedField([{ name: 'Custom script' }, saved]), saved);
  assert.equal(findMachineStateCalculatedField([{ name: 'Custom script' }]), undefined);
  assert.deepEqual(
    parseMachineStateCalculatedField(findMachineStateCalculatedField([saved])).mapping,
    base,
  );
});

test('ambiguous native state calculations require review instead of picking or overwriting one', () => {
  const saved = buildMachineStateCalculatedField('machine-1', base, 'first');
  assert.throws(
    () => findMachineStateCalculatedField([saved, { ...saved, id: { id: 'second' } }]),
    /Multiple Factory state calculations/,
  );
  assert.throws(
    () => findMachineStateCalculatedField([saved, { ...saved, name: 'Factory asset state' }]),
    /Multiple Factory state calculations/,
  );
});
