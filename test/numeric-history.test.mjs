import test from 'node:test';
import assert from 'node:assert/strict';
import {
  numericHistorySamples,
  numericTrendBounds,
} from '../dist/app/factory/model/numeric-history.js';
import { parseFactoryModel } from '../dist/app/factory/model/factory-model-validator.js';

test('trends keep above and below scale observations visible without changing measurement metadata', () => {
  const range = { min: 0, max: 1000 };
  const points = [
    { timestamp: 100, value: -10 },
    { timestamp: 200, value: 8000 },
  ];
  assert.deepEqual(numericTrendBounds(points, range), { min: -10, max: 8000 });
  assert.deepEqual(range, { min: 0, max: 1000 });
  assert.deepEqual(numericTrendBounds([{ timestamp: 100, value: 250 }], range), range);
});

test('trend scale does not turn missing or nonfinite observations into zero', () => {
  const points = [
    { timestamp: 100, value: null },
    { timestamp: 200, value: Infinity },
  ];
  assert.deepEqual(numericTrendBounds(points, { min: 100, max: 200 }), { min: 100, max: 200 });
  assert.deepEqual(numericTrendBounds(points), {});
  assert.deepEqual(numericTrendBounds([{ timestamp: 100, value: -5 }], { max: 2 }), { max: 2 });
  assert.deepEqual(numericTrendBounds(points, { min: 200, max: 100 }), {});
});

test('numeric history preserves timestamps, sorts, deduplicates and excludes missing values', () => {
  assert.deepEqual(
    numericHistorySamples(
      [
        { ts: 200, value: '12.3' },
        { ts: 100, value: 0 },
        { ts: 150, value: null },
        { ts: 160, value: '' },
        { ts: 170, value: true },
        { ts: 180, value: 'Infinity' },
        { ts: 200, value: 14 },
        { ts: 300, value: 22 },
      ],
      100,
      250,
    ),
    [
      { timestamp: 100, value: 0 },
      { timestamp: 200, value: 14 },
    ],
  );
});
for (const type of ['gauge', 'ringGauge', 'linearGauge', 'trend', 'areaTrend', 'barChart']) {
  test(`${type} binds numeric machine measurements and supports inherited settings`, () => {
    const model = {
      schemaVersion: 1,
      identity: {},
      telemetry: [
        {
          id: 'power',
          key: 'power',
          name: 'Power',
          dataType: 'number',
          range: { min: 0, max: 50 },
          decimals: 2,
        },
      ],
      capabilities: {},
      presentation: {
        dashboards: [
          {
            id: 'main',
            name: 'Main',
            schemaVersion: 1,
            widgets: [
              {
                id: 'w',
                type,
                signalId: 'power',
                title: 'Power',
                size: 'standard',
                appearance: 'standard',
              },
            ],
          },
        ],
      },
    };
    assert.equal(parseFactoryModel(model).presentation.dashboards[0].widgets[0].type, type);
    model.telemetry[0].dataType = 'boolean';
    assert.throws(() => parseFactoryModel(model), /numeric telemetry/);
  });
}
