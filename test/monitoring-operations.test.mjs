import test from 'node:test';
import assert from 'node:assert/strict';
import { parseMachineNotes } from '../dist/app/factory/model/machine-notes.js';
import { parseMachineAlarm } from '../dist/app/factory/model/machine-alarms.js';
import {
  parseShiftAvailability,
  shiftComparison,
} from '../dist/app/factory/model/shift-availability.js';
import { buildShiftChain } from '../tools/availability-rule-chain/build-shift.mjs';
const id = '11111111-1111-1111-1111-111111111111';
const note = {
  id,
  text: 'Check coolant',
  kind: 'HANDOVER',
  actorId: id,
  actorLabel: 'Operator',
  at: 1000,
};
test('Notes preserve immutable content and reject duplicate IDs or malformed resolution', () => {
  assert.equal(
    parseMachineNotes({ schemaVersion: 1, revision: 1, notes: [note] }).notes[0].text,
    'Check coolant',
  );
  for (const notes of [
    [note, note],
    [{ ...note, resolvedAt: 999, resolvedBy: 'Operator' }],
    [{ ...note, text: '' }],
  ])
    assert.throws(() => parseMachineNotes({ schemaVersion: 1, revision: 1, notes }));
});
test('Alarms retain native status and severity; unknown values are rejected', () => {
  const alarm = {
    id: { id },
    type: 'Temperature high',
    severity: 'CRITICAL',
    status: 'ACTIVE_UNACK',
    startTs: 1000,
    endTs: 0,
    createdTime: 1000,
  };
  assert.equal(parseMachineAlarm(alarm).status, 'ACTIVE_UNACK');
  for (const change of [{ severity: 'FAKE' }, { status: 'RUNNING' }, { startTs: -1 }])
    assert.throws(() => parseMachineAlarm({ ...alarm, ...change }));
});
const start = Date.parse('2026-10-01T08:00:00+02:00'),
  end = start + 28800000;
const shift = {
  schemaVersion: 1,
  periodId: '2026-10-01',
  timezone: 'Europe/Oslo',
  periodStart: start,
  periodEnd: end,
  calculatedAt: end + 300000,
  finalizedAt: end + 300000,
  calendarRevision: 'revision',
  shiftFinalizerVersion: 1,
  shiftId: 'day',
  shiftName: 'Day shift',
  comparisonBasis: JSON.stringify({
    shift: { id: 'day' },
    timezone: 'Europe/Oslo',
    maxSampleAgeSeconds: 300,
    calculationVersion: 2,
    shiftFinalizerVersion: 1,
    calendar: { schemaVersion: 1, revisions: [] },
  }),
  calculationVersion: 2,
  maxSampleAgeSeconds: 300,
  finalized: true,
  reportRevision: 1,
  scheduledSeconds: 27000,
  uptimeSeconds: 18000,
  downtimeSeconds: 9000,
  unknownSeconds: 0,
  pendingSeconds: 0,
  status: 'COMPLETE',
  availabilityValid: true,
  availabilityPercent: 66.6666667,
  coveragePercent: 100,
  stateSeconds: { RUNNING: 18000, IDLE: 0, STOPPED: 9000, SETUP: 0, FAULT: 0 },
};
test('Shift report accepts finalized server result and refuses provisional or inconsistent data', () => {
  const parse = (r = shift, t = end - 1) => parseShiftAvailability({ value: r, timestamp: t });
  assert.equal(parse().shiftName, 'Day shift');
  for (const change of [
    { finalized: false },
    { finalizedAt: end },
    { shiftId: '' },
    { pendingSeconds: 1 },
    { stateSeconds: { ...shift.stateSeconds, STOPPED: 0 } },
  ])
    assert.equal(parse({ ...shift, ...change }), null);
  assert.equal(parse(shift, end), null);
});
test('Shift comparisons exclude missing data and changed reporting basis', () => {
  const previous = {
    ...shift,
    periodStart: start - 86400000,
    periodEnd: end - 86400000,
    availabilityPercent: 60,
  };
  assert.ok(shiftComparison(shift, previous) > 6);
  for (const change of [
    { availabilityValid: false },
    { comparisonBasis: 'different' },
    { shiftId: 'night' },
    { periodStart: start },
  ])
    assert.equal(shiftComparison(shift, { ...previous, ...change }), null);
});
test('Shift calculator stays bounded and does not replace daily or current telemetry', () => {
  const spec = buildShiftChain(id);
  assert.equal(spec.metadata.nodes.length, 9);
  assert.deepEqual(spec.metadata.nodes[1].configuration.latestTsKeyNames, [
    'availabilityShiftCheckpoint',
  ]);
  assert.equal(spec.metadata.nodes[4].configuration.limit, 1000);
  assert.match(spec.metadata.nodes[2].configuration.tbelScript, /weekday == 0/);
  assert.match(spec.metadata.nodes[2].configuration.tbelScript, /dayWindows/);
  assert.match(
    spec.metadata.nodes[5].configuration.tbelScript,
    /shiftValues.availabilityShiftReport/,
  );
  assert.equal(spec.ruleChain.root, false);
});

test('Alarm query uses native pre-pagination search and supported timestamp/severity sorting', async () => {
  const { alarmQueryParameters } = await import('../dist/app/factory/model/machine-alarms.js');
  assert.deepEqual(alarmQueryParameters(), {
    textSearch: '',
    sortProperty: 'startTs',
    sortOrder: 'DESC',
  });
  assert.deepEqual(alarmQueryParameters({ search: '  CRITICAL  ', sort: 'severity' }), {
    textSearch: 'CRITICAL',
    sortProperty: 'severity',
    sortOrder: 'ASC',
  });
  assert.equal(alarmQueryParameters({ sort: 'oldest' }).sortOrder, 'ASC');
  assert.throws(() => alarmQueryParameters({ search: 'x'.repeat(257) }));
  assert.throws(() => alarmQueryParameters({ sort: 'guessed' }));
});
test('Alarm details remain bounded text, including markup and nested server data', async () => {
  const { alarmDetailsText } = await import('../dist/app/factory/model/machine-alarms.js');
  assert.deepEqual(alarmDetailsText(undefined), { text: '', truncated: false });
  assert.deepEqual(alarmDetailsText({}), { text: '', truncated: false });
  const preview = alarmDetailsText({ message: '<script>alert(1)</script>', reading: 0 });
  assert.equal(preview.truncated, false);
  assert.equal(JSON.parse(preview.text).reading, 0);
  const long = alarmDetailsText('a'.repeat(40000));
  assert.equal(long.text.length, 32768);
  assert.equal(long.truncated, true);
});
test('Alarm investigation provides bounded context around the original source timestamp', async () => {
  const { alarmInvestigationRange } = await import('../dist/app/factory/model/machine-alarms.js');
  const alarm = { startTs: 1000000 };
  assert.deepEqual(alarmInvestigationRange(alarm, 2000000), {
    view: 'timeline',
    from: 700000,
    to: 2000000,
  });
  assert.equal(alarmInvestigationRange(alarm, 9000000).to, 4600000);
  assert.equal(alarmInvestigationRange({ startTs: 1000 }, 2000).from, 0);
});

test('Timeline markers use native creation timestamps, deduplicate IDs and preserve statuses', async () => {
  const { alarmTimelineEvents } = await import('../dist/app/factory/model/machine-alarms.js');
  const a = { id: { id }, createdTime: 1500, startTs: 10, status: 'CLEARED_UNACK' };
  const b = { ...a, id: { id: '22222222-2222-2222-2222-222222222222' }, createdTime: 1100 };
  const c = { ...a, id: { id: '33333333-3333-3333-3333-333333333333' }, createdTime: 2000 };
  const source = [a, b, a, c];
  const rows = alarmTimelineEvents(source, 1000, 2000);
  assert.deepEqual(
    rows.map((row) => row.createdTime),
    [1100, 1500],
  );
  assert.equal(rows[0].status, 'CLEARED_UNACK');
  assert.equal(source.length, 4);
  assert.equal(rows[1].startTs, 10);
});

test('Alarm URL scope is bounded and preserves an explicitly unavailable asset without fallback', async () => {
  const { alarmViewScope } = await import('../dist/app/factory/model/machine-alarms.js');
  const read = (query) => alarmViewScope(new URLSearchParams(query));
  assert.deepEqual(read(''), {
    assetId: null,
    invalidAsset: false,
    status: 'ACTIVE',
    search: '',
    sort: 'newest',
    page: 0,
  });
  const valid = read(`asset=${id}&status=UNACK&search=high&sort=severity&page=2`);
  assert.equal(valid.assetId, id);
  assert.equal(valid.page, 2);
  assert.equal(valid.search, 'high');
  assert.equal(read('asset=not-a-uuid').invalidAsset, true);
  assert.equal(read('asset=').invalidAsset, true);
  assert.equal(read('status=HACK&sort=sql&page=-1').status, 'ACTIVE');
  assert.equal(read('status=HACK&sort=sql&page=-1').sort, 'newest');
  assert.equal(read('page=999999999').page, 0);
  assert.equal(read('search=' + 'x'.repeat(300)).search.length, 256);
});

test('Alarm summary presents zero/false and leaves nested diagnostics to the technical disclosure', async () => {
  const { alarmDetailRows } = await import('../dist/app/factory/model/machine-alarms.js');
  assert.deepEqual(
    alarmDetailRows({ sensorValue: 0, acknowledged: false, more: { privateValue: 1 } }),
    [
      { label: 'Sensor Value', value: '0' },
      { label: 'Acknowledged', value: 'false' },
    ],
  );
  assert.deepEqual(alarmDetailRows(null), []);
  assert.deepEqual(alarmDetailRows('native message'), []);
  assert.equal(alarmDetailRows({ message: 'x'.repeat(1000) })[0].value.length, 513);
});

test('Alarm investigation return preserves both inbox and asset-local filters and clears old optional fields', async () => {
  const { alarmScopeQuery, alarmViewScope } =
    await import('../dist/app/factory/model/machine-alarms.js');
  const expected = {
    assetId: id,
    invalidAsset: false,
    status: 'UNACK',
    search: 'temperature',
    sort: 'severity',
    page: 3,
  };
  const fromQuery = (query, nested = false) =>
    alarmViewScope({
      get: (key) => {
        const value = query[nested ? 'alarm' + key[0].toUpperCase() + key.slice(1) : key];
        return value === null || value === undefined ? null : String(value);
      },
    });
  assert.deepEqual(fromQuery(alarmScopeQuery(expected)), expected);
  assert.deepEqual(fromQuery(alarmScopeQuery(expected, true), true), expected);
  const reset = alarmScopeQuery(
    { ...expected, status: 'ACTIVE', search: '', sort: 'newest', page: 0 },
    true,
  );
  for (const key of ['alarmStatus', 'alarmSearch', 'alarmSort', 'alarmPage'])
    assert.equal(reset[key], null);
  assert.equal(reset.alarmAsset, id);
});
