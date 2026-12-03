import test from 'node:test';
import assert from 'node:assert/strict';
import { parseDailyAvailability, reportCsv } from '../dist/app/factory/model/daily-availability.js';
import { buildDailyChain } from '../tools/availability-rule-chain/build-daily.mjs';
const end = Date.parse('2026-10-01T00:00:00+02:00');
const report = {
  schemaVersion: 1,
  periodId: '2026-09-30',
  timezone: 'Europe/Oslo',
  periodStart: end - 86400000,
  periodEnd: end,
  calculatedAt: end + 300000,
  finalizedAt: end + 300000,
  calendarRevision: 'r1',
  finalizerVersion: 1,
  finalized: true,
  reportRevision: 1,
  scheduledSeconds: 3600,
  uptimeSeconds: 2700,
  downtimeSeconds: 900,
  unknownSeconds: 0,
  pendingSeconds: 0,
  status: 'COMPLETE',
  availabilityValid: true,
  availabilityPercent: 75,
  coveragePercent: 100,
  stateSeconds: { RUNNING: 2700, IDLE: 0, STOPPED: 900, SETUP: 0, FAULT: 0 },
};
const parse = (changes = {}, timestamp = end - 1) =>
  parseDailyAvailability({ value: { ...report, ...changes }, timestamp });
test('Finalized report remains usable after its calculation day without freshness recalculation', () =>
  assert.equal(parse().availabilityPercent, 75));
test('Provisional, malformed, boundary mismatched and checkpoint snapshots fail closed', () => {
  for (const change of [
    { finalized: false },
    { checkpoint: {} },
    { pendingSeconds: 1 },
    { finalizedAt: end },
    { periodEnd: end - 1000 },
    { stateSeconds: {} },
    { periodStart: end - 1000 },
  ])
    assert.equal(parse(change), null);
  assert.equal(parse({}, end), null);
});
test('Incomplete finalized coverage is reportable without a percentage', () =>
  assert.ok(
    parse({
      uptimeSeconds: 0,
      downtimeSeconds: 0,
      unknownSeconds: 3600,
      status: 'INCOMPLETE',
      availabilityValid: false,
      availabilityPercent: undefined,
      stateSeconds: { RUNNING: 0, IDLE: 0, STOPPED: 0, SETUP: 0, FAULT: 0 },
    }),
  ));
test('CSV exports authoritative seconds and escapes user supplied names', () => {
  const csv = reportCsv([parse()], '=bad,"name"');
  assert.ok(csv.includes('"\'=bad,""name"""'));
  assert.ok(csv.includes('"2700"'));
  assert.ok(csv.includes('"75"'));
});
test('Daily finalizer is bounded and independent of the current-day telemetry', () => {
  const spec = buildDailyChain('00000000-0000-0000-0000-000000000000');
  assert.equal(spec.metadata.nodes.length, 9);
  assert.equal(spec.metadata.nodes[4].configuration.limit, 1000);
  assert.deepEqual(spec.metadata.nodes[1].configuration.latestTsKeyNames, [
    'availabilityDailyCheckpoint',
  ]);
  assert.ok(
    spec.metadata.nodes[5].configuration.tbelScript.includes(
      'dailyValues.availabilityDailyReport = report',
    ),
  );
  assert.ok(spec.metadata.nodes[2].configuration.tbelScript.includes('FACTORY_REPORT_WAIT'));
});
