import assert from 'node:assert/strict';
import test from 'node:test';
import { parseFactoryModel } from '../dist/app/factory/model/factory-model-validator.js';

const telemetry = [
  { id: 'machineStateSignal', key: 'machineState', name: 'Machine state', dataType: 'string' },
];

function model(signal = 'machineStateSignal', definitions = telemetry) {
  return {
    schemaVersion: 1,
    identity: {},
    telemetry: definitions,
    capabilities: { stateMonitoring: { enabled: true, signal } },
    presentation: {},
  };
}

test('accepts a StateMonitoring capability that references a string telemetry definition', () => {
  const parsed = parseFactoryModel(model());
  assert.deepEqual(parsed.capabilities.stateMonitoring, {
    enabled: true,
    signal: 'machineStateSignal',
  });
});

test('rejects a StateMonitoring capability with an unknown signal', () => {
  assert.throws(
    () => parseFactoryModel(model('missing')),
    /StateMonitoring references an unknown telemetry signal/,
  );
});

test('rejects a StateMonitoring signal that is not string telemetry', () => {
  assert.throws(
    () =>
      parseFactoryModel(model('machineStateSignal', [{ ...telemetry[0], dataType: 'boolean' }])),
    /must use string telemetry/,
  );
});

test('rejects raw or external state telemetry instead of the MACHINE machineState output', () => {
  assert.throws(
    () => parseFactoryModel(model('machineStateSignal', [{ ...telemetry[0], key: 'rawStatus' }])),
    /must reference machineState telemetry/,
  );
  assert.throws(
    () =>
      parseFactoryModel(
        model('machineStateSignal', [{ ...telemetry[0], entityId: 'kepware-device' }]),
      ),
    /must reference machineState telemetry/,
  );
});

test('accepts a dashboard bound to a configured numeric machine measurement', () => {
  const parsed = parseFactoryModel({
    ...model(),
    telemetry: [
      ...telemetry,
      {
        id: 'temperature',
        key: 'temperature',
        name: 'Temperature',
        dataType: 'number',
        quantity: { kind: 'temperature', unit: '°C' },
      },
    ],
    presentation: {
      dashboards: [
        {
          id: 'operations',
          name: 'Operations',
          schemaVersion: 1,
          widgets: [
            {
              id: 'w1',
              type: 'gauge',
              signalId: 'temperature',
              title: 'Bearing temperature',
              size: 'wide',
              appearance: 'accent',
              min: 0,
              max: 100,
            },
          ],
        },
      ],
      defaultDashboardId: 'operations',
    },
  });
  assert.equal(parsed.presentation.dashboards[0].widgets[0].signalId, 'temperature');
  assert.equal(parsed.presentation.defaultDashboardId, 'operations');
});

test('migrates the previous single-dashboard presentation to a default machine dashboard', () => {
  const parsed = parseFactoryModel({
    ...model(),
    telemetry: [
      ...telemetry,
      { id: 'temperature', key: 'temperature', name: 'Temperature', dataType: 'number' },
    ],
    presentation: {
      dashboard: {
        schemaVersion: 1,
        widgets: [
          {
            id: 'w1',
            type: 'value',
            signalId: 'temperature',
            title: 'Temperature',
            size: 'standard',
            appearance: 'standard',
          },
        ],
      },
    },
  });
  assert.equal(parsed.presentation.dashboards.length, 1);
  assert.equal(parsed.presentation.defaultDashboardId, 'default-dashboard');
});

test('supports multiple machine dashboards with exactly one valid default reference', () => {
  const emptyDashboard = (id, name) => ({ id, name, schemaVersion: 1, widgets: [] });
  const parsed = parseFactoryModel({
    ...model(),
    presentation: {
      dashboards: [
        emptyDashboard('operations', 'Operations'),
        emptyDashboard('maintenance', 'Maintenance'),
      ],
      defaultDashboardId: 'maintenance',
    },
  });
  assert.equal(parsed.presentation.dashboards.length, 2);
  assert.equal(parsed.presentation.defaultDashboardId, 'maintenance');
  assert.throws(
    () =>
      parseFactoryModel({
        ...model(),
        presentation: {
          dashboards: [emptyDashboard('operations', 'Operations')],
          defaultDashboardId: 'missing',
        },
      }),
    /default dashboard must reference a dashboard on this machine/,
  );
});

test('rejects dashboard widgets that reference an unconfigured signal', () => {
  assert.throws(
    () =>
      parseFactoryModel({
        ...model(),
        presentation: {
          dashboard: {
            schemaVersion: 1,
            widgets: [
              {
                id: 'w1',
                type: 'value',
                signalId: 'not-configured',
                title: 'Unknown',
                size: 'standard',
                appearance: 'standard',
              },
            ],
          },
        },
      }),
    /not configured on this machine/,
  );
});

test('rejects nonnumeric gauge bindings and state widgets that bypass normalized state', () => {
  const numericTelemetry = [
    ...telemetry,
    { id: 'numeric', key: 'speed', name: 'Speed', dataType: 'number' },
  ];
  assert.throws(
    () =>
      parseFactoryModel({
        ...model(),
        presentation: {
          dashboard: {
            schemaVersion: 1,
            widgets: [
              {
                id: 'w1',
                type: 'gauge',
                signalId: 'machineStateSignal',
                title: 'Gauge',
                size: 'standard',
                appearance: 'standard',
                min: 0,
                max: 100,
              },
            ],
          },
        },
      }),
    /gauge widgets must use numeric/,
  );
  assert.throws(
    () =>
      parseFactoryModel({
        ...model(),
        telemetry: numericTelemetry,
        presentation: {
          dashboard: {
            schemaVersion: 1,
            widgets: [
              {
                id: 'w1',
                type: 'state',
                signalId: 'numeric',
                title: 'State',
                size: 'standard',
                appearance: 'standard',
              },
            ],
          },
        },
      }),
    /configured machine state signal/,
  );
});

test('preserves typed custom machine attributes through ThingsBoard JSON serialization', () => {
  const attributes = { location: 'Bay 2', ratedPower: 18.5, commissioned: true };
  const parsed = parseFactoryModel({
    ...model(),
    identity: JSON.stringify({ manufacturer: 'Example', attributes }),
  });
  assert.deepEqual(parsed.identity.attributes, attributes);
  assert.deepEqual(parseFactoryModel(JSON.parse(JSON.stringify(parsed))).identity, parsed.identity);
});

test('rejects unsafe custom attribute keys, nested values, and nonfinite numbers', () => {
  for (const attributes of [
    { 'invalid key': 'value' },
    { location: { nested: true } },
    { power: Infinity },
    { available: null },
  ]) {
    assert.throws(
      () => parseFactoryModel({ ...model(), identity: { attributes } }),
      /Machine attributes/,
    );
  }
  const attributes = Object.fromEntries(Array.from({ length: 51 }, (_, i) => [`property${i}`, i]));
  assert.throws(() => parseFactoryModel({ ...model(), identity: { attributes } }), /at most 50/);
});

test('availability targets round trip and reject values outside percentage bounds', () => {
  const configured = (availabilityTarget) => ({
    ...model(),
    presentation: {
      dashboards: [
        {
          id: 'main',
          name: 'Main',
          schemaVersion: 1,
          widgets: [
            {
              id: 'kpi',
              type: 'availability',
              signalId: 'machineStateSignal',
              title: 'Availability',
              size: 'wide',
              appearance: 'standard',
              availabilityTarget,
            },
          ],
        },
      ],
    },
  });
  for (const target of [0, 85.5, 100]) {
    const parsed = parseFactoryModel(configured(target));
    assert.equal(
      parseFactoryModel(JSON.parse(JSON.stringify(parsed))).presentation.dashboards[0].widgets[0]
        .availabilityTarget,
      target,
    );
  }
  for (const target of [-1, 101, '85', Infinity])
    assert.throws(() => parseFactoryModel(configured(target)), /invalid widget/);
});


test('equipment classification is optional metadata and survives structured identity round trips', () => {
  for (const equipmentType of ['Machine', 'Robot', 'Assembly cell', 'Test bench', 'Other']) {
    const input = model();
    input.identity = { equipmentType, category: 'CNC', attributes: { position: 'North' } };
    const parsed = parseFactoryModel(input);
    const roundTrip = parseFactoryModel({ ...input, identity: JSON.stringify(parsed.identity) });
    assert.deepEqual(roundTrip.identity, input.identity);
  }
  assert.equal(parseFactoryModel(model()).identity.equipmentType, undefined);
  assert.throws(() => parseFactoryModel({ ...model(), identity: { equipmentType: 'Unsupported' } }), /equipment type/);
});

test('equipment classification does not require a state signal or calendar', () => {
  const input = { schemaVersion: 1, identity: { equipmentType: 'Robot' }, telemetry: [], capabilities: {}, presentation: {} };
  const parsed = parseFactoryModel(input);
  assert.deepEqual(parsed.capabilities, {});
  assert.equal(parsed.productionCalendar, undefined);
});
