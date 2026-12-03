import {
  floorMarkerLabel,
  floorContentView,
} from '../dist/app/factory/model/floor-presentation.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { reportPeriodSeries } from '../dist/app/factory/model/report-period-series.js';
import { parseFactoryModel } from '../dist/app/factory/model/factory-model-validator.js';

const model = (band) => ({
  schemaVersion: 1,
  identity: {},
  telemetry: [
    {
      id: 'power',
      key: 'power',
      name: 'Power',
      dataType: 'number',
      range: { min: 0, max: 100 },
      ...(band ? { operatingBand: band } : {}),
    },
  ],
  capabilities: {},
  presentation: { dashboards: [] },
});
test('display operating band remains explicit and survives model parsing', () => {
  assert.equal(parseFactoryModel(model()).telemetry[0].operatingBand, undefined);
  assert.deepEqual(parseFactoryModel(model({ min: 20, max: 70 })).telemetry[0].operatingBand, {
    min: 20,
    max: 70,
  });
  for (const band of [{ min: 20 }, { min: 70, max: 20 }, { min: 20, max: Infinity }])
    assert.throws(() => parseFactoryModel(model(band)), /Operating band/);
});
test('period trend preserves missing and incomplete days without averaging results', () => {
  const reports = [
    {
      periodId: '2026-10-03',
      timezone: 'Europe/Oslo',
      availabilityValid: true,
      availabilityPercent: 0,
    },
    {
      periodId: '2026-10-02',
      timezone: 'Europe/Oslo',
      availabilityValid: false,
      availabilityPercent: 85,
    },
  ];
  const series = reportPeriodSeries(reports, 7, Date.parse('2026-10-04T05:00:00Z'));
  assert.equal(series.length, 7);
  assert.deepEqual(series.at(-1), { date: '2026-10-03', value: 0 });
  assert.deepEqual(series.at(-2), { date: '2026-10-02', value: null });
  assert.equal(series.at(-3).value, null);
  assert.equal(
    series.some((p) => p.date === '2026-10-04'),
    false,
  );
});
test('report day boundaries use machine timezone rather than browser date', () => {
  const series = reportPeriodSeries(
    [
      {
        timezone: 'America/New_York',
        periodId: '2026-10-02',
        availabilityValid: true,
        availabilityPercent: 80,
      },
    ],
    31,
    Date.parse('2026-10-04T01:00:00Z'),
  );
  assert.equal(series.at(-1).date, '2026-10-02');
  assert.equal(series.length, 31);
});

test('floor labels retain distinguishing identifiers and meaningful name tails', () => {
  assert.equal(floorMarkerLabel('Maskinsenter M12', 'M12', 15), 'Maskinsent… M12');
  assert.ok(floorMarkerLabel('Bearing temperature sensor 19', undefined, 12).endsWith('or 19'));
  assert.equal(floorMarkerLabel('M12', 'M12', 4), 'M12');
});
test('fit content includes all objects with padding and preserves aspect ratio', () => {
  const view = floorContentView({
    width: 1600,
    height: 1000,
    items: [
      { x: 500, y: 300, width: 240, height: 100 },
      { x: 800, y: 400, width: 200, height: 100 },
    ],
  });
  assert.ok(view.x < 500 && view.y < 300);
  assert.ok(view.x + view.w > 1000 && view.y + view.h > 500);
  assert.equal(view.w / view.h, 1.6);
  assert.deepEqual(floorContentView({ width: 1600, height: 1000, items: [] }), {
    x: 0,
    y: 0,
    w: 1600,
    h: 1000,
  });
});

test('attention order separates stale readings from authoritative faults', async () => {
  const { monitoringPriority } = await import('../dist/app/factory/model/monitoring-order.js');
  const now = 1_000_000;
  assert.equal(monitoringPriority('FAULT', now, now), 0);
  assert.equal(monitoringPriority('STOPPED', now, now), 1);
  assert.equal(monitoringPriority('FAULT', now - 180_001, now), 2);
  assert.equal(monitoringPriority('RUNNING', null, now), 2);
  assert.equal(monitoringPriority('RUNNING', now + 60_001, now), 2);
  assert.equal(monitoringPriority('RUNNING', now, now), 3);
  assert.equal(monitoringPriority('CUSTOM', now, now), 3);
});
