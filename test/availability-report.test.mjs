import test from 'node:test';
import assert from 'node:assert/strict';
import {
  availabilityPresentation,
  parseAvailabilityReport,
} from '../dist/app/factory/model/availability-report.js';
const now = Date.parse('2026-10-01T10:00:00+02:00');
const base = {
  schemaVersion: 1,
  periodId: '2026-10-01',
  timezone: 'Europe/Oslo',
  periodStart: Date.parse('2026-10-01T00:00:00+02:00'),
  periodEnd: now,
  calculatedAt: now,
  scheduledSeconds: 7200,
  uptimeSeconds: 5400,
  downtimeSeconds: 1800,
  unknownSeconds: 0,
  pendingSeconds: 0,
  status: 'COMPLETE',
  availabilityValid: true,
  availabilityPercent: 75,
  coveragePercent: 100,
};
const show = (overrides = {}, timestamp = now, clock = now) =>
  availabilityPresentation({ value: JSON.stringify({ ...base, ...overrides }), timestamp }, clock);
test('today displays the ThingsBoard percentage without recalculating it', () => {
  assert.equal(show().percentage, 75);
  assert.equal(show().report.uptimeSeconds, 5400);
});
test('incomplete and catching-up snapshots never display a retained percentage', () => {
  assert.equal(show({ availabilityValid: false, status: 'INCOMPLETE' }).percentage, null);
  assert.equal(show({ availabilityValid: false, status: 'CATCHING_UP' }).label, 'Calculating');
});
test('stale, timestamp-mismatched and previous-day snapshots cannot masquerade as today', () => {
  assert.equal(show({}, now, now + 181000).percentage, null);
  assert.equal(show({}, now - 1000).label, 'Outdated data');
  assert.equal(show({ periodId: '2026-09-30' }).report, null);
});
test('calendar timezone determines today at midnight independently of browser timezone', () => {
  const end = Date.parse('2026-10-01T00:01:00+02:00');
  assert.equal(show({ calculatedAt: end, periodEnd: end }, end, end).percentage, 75);
});
test('malformed JSON, unsupported status and invalid coverage fail closed', () => {
  for (const value of [
    'broken',
    { ...base, timezone: 'bogus' },
    { ...base, status: 'FAULT' },
    { ...base, uptimeSeconds: -1 },
    { ...base, unknownSeconds: 200 },
    { ...base, availabilityPercent: 101 },
  ])
    assert.equal(parseAvailabilityReport(value), null);
});
test('zero scheduled time omits a percentage', () => {
  assert.equal(
    show({
      status: 'NO_PLANNED_TIME',
      availabilityValid: false,
      scheduledSeconds: 0,
      uptimeSeconds: 0,
      downtimeSeconds: 0,
      availabilityPercent: undefined,
    }).label,
    'No scheduled time',
  );
  assert.equal(availabilityPresentation(null, now).percentage, null);
});
