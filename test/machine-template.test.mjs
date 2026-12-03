import test from 'node:test';
import assert from 'node:assert/strict';
import {
  machineTemplateModel,
  instantiateMachineTemplate,
} from '../dist/app/factory/model/machine-template.js';
import { parseFactoryModel } from '../dist/app/factory/model/factory-model-validator.js';
const source = () => ({
  schemaVersion: 1,
  identity: {
    manufacturer: 'Test',
    model: 'CNC',
    serialNumber: 'unique',
    equipmentContext: { site: 'Private site' },
    externalReferences: [{ system: 'ERP', id: '1', scope: 'physicalAsset' }],
  },
  telemetry: [
    { id: 'state', key: 'machineState', name: 'State', dataType: 'string' },
    {
      id: 'power',
      entityId: 'old',
      key: 'Old.Power',
      name: 'Power',
      dataType: 'number',
      range: { min: 0, max: 50 },
      decimals: 2,
    },
  ],
  capabilities: { stateMonitoring: { enabled: true, signal: 'state' } },
  presentation: {
    dashboards: [
      {
        id: 'main',
        name: 'Main',
        schemaVersion: 2,
        widgets: [
          {
            id: 'w',
            type: 'gauge',
            signalId: 'power',
            title: 'Power',
            size: 'standard',
            appearance: 'standard',
          },
        ],
      },
    ],
    defaultDashboardId: 'main',
  },
});
test('template preserves measurement presentation but strips machine-specific identity and bindings', () => {
  const input = source();
  const snapshot = JSON.stringify(input);
  const template = machineTemplateModel(input);
  assert.equal(template.telemetry[0].entityId, undefined);
  assert.equal(template.telemetry[0].key, 'power');
  assert.deepEqual(template.telemetry[0].range, { min: 0, max: 50 });
  assert.equal(template.telemetry[0].decimals, 2);
  assert.equal(template.identity.serialNumber, undefined);
  assert.equal(template.identity.equipmentContext, undefined);
  assert.equal(template.identity.externalReferences, undefined);
  assert.deepEqual(template.capabilities, {});
  assert.equal(template.presentation.dashboards[0].widgets[0].signalId, 'power');
  assert.equal(JSON.stringify(input), snapshot);
});
test('template requires explicit complete bindings and isolates instantiated copies', () => {
  const template = machineTemplateModel(source());
  assert.throws(() => instantiateMachineTemplate(template, []), /every measurement/);
  const bindings = [
    { id: 'power', entityId: '00000000-0000-0000-0000-000000000001', key: 'New.Power' },
  ];
  const instance = instantiateMachineTemplate(template, bindings);
  assert.equal(instance.telemetry[0].key, 'New.Power');
  instance.telemetry[0].range.max = 100;
  assert.equal(template.telemetry[0].range.max, 50);
  assert.throws(
    () => instantiateMachineTemplate(template, [...bindings, ...bindings]),
    /every measurement/,
  );
  assert.throws(
    () => instantiateMachineTemplate(template, [{ ...bindings[0], entityId: 'not-an-id' }]),
    /Choose a source/,
  );
});
test('measurement defaults reject inverted ranges and invalid precision', () => {
  for (const decimals of [-1, 1.5, 11]) {
    const input = source();
    input.telemetry[1].decimals = decimals;
    assert.throws(() => parseFactoryModel(input), /decimals/);
  }
  const input = source();
  input.telemetry[1].range = { min: 50, max: 0 };
  assert.throws(() => parseFactoryModel(input), /minimum/);
});

test('portable template round trip strips bindings and rejects unsupported imports', async () => {
  const { exportMachineTemplate, parsePortableMachineTemplate } =
    await import('../dist/app/factory/model/machine-template.js');
  const file = exportMachineTemplate('CNC', source());
  assert.deepEqual(parsePortableMachineTemplate(JSON.parse(JSON.stringify(file))), file);
  assert.throws(() => parsePortableMachineTemplate({ ...file, version: 2 }), /Unsupported/);
  assert.throws(() => parsePortableMachineTemplate({ format: 'other' }), /Unsupported/);
  assert.equal(JSON.stringify(file).includes('Old.Power'), false);
});


test('equipment type and detailed category carry through commissioning templates', () => {
  const input = source();
  input.identity.equipmentType = 'Robot';
  input.identity.category = 'Welding';
  const template = machineTemplateModel(input);
  assert.equal(template.identity.equipmentType, 'Robot');
  assert.equal(template.identity.category, 'Welding');
});
