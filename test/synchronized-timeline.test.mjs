import assert from 'node:assert/strict';
import test from 'node:test';
import {
  scheduleTimelineBands,
  numericTimelineSeries,
} from '../dist/app/factory/model/synchronized-timeline.js';
const revision = (overrides = {}) => ({
  id: 'r1',
  effectiveFrom: '2026-01-01',
  timezone: 'Europe/Oslo',
  shifts: [
    {
      id: 'day',
      name: 'Day',
      days: [1, 2, 3, 4, 5, 6, 7],
      start: '08:00',
      end: '16:00',
      breaks: [{ start: '12:00', end: '12:30' }],
    },
  ],
  exceptions: [],
  ...overrides,
});
const calendar = (r) => ({ schemaVersion: 1, revisions: [r] });
test('schedule projection uses saved timezone and preserves the excluded break without mutating configuration', () => {
  const source = calendar(revision());
  const before = structuredClone(source);
  const bands = scheduleTimelineBands(
    source,
    Date.parse('2026-10-01T05:00Z'),
    Date.parse('2026-10-01T15:00Z'),
  );
  assert.deepEqual(
    bands.map((b) => [new Date(b.start).toISOString(), new Date(b.end).toISOString()]),
    [
      ['2026-10-01T06:00:00.000Z', '2026-10-01T10:00:00.000Z'],
      ['2026-10-01T10:30:00.000Z', '2026-10-01T14:00:00.000Z'],
    ],
  );
  assert.deepEqual(source, before);
});
test('whole-day exceptions replace saved shifts and bounds clip the visible projection', () => {
  const source = calendar(
    revision({ exceptions: [{ id: 'closed', date: '2026-10-01', reason: 'Closed', windows: [] }] }),
  );
  assert.deepEqual(
    scheduleTimelineBands(source, Date.parse('2026-10-01T00:00Z'), Date.parse('2026-10-01T20:00Z')),
    [],
  );
  const bands = scheduleTimelineBands(
    calendar(revision()),
    Date.parse('2026-10-01T07:00Z'),
    Date.parse('2026-10-01T08:00Z'),
  );
  assert.equal(bands[0].start, Date.parse('2026-10-01T07:00Z'));
  assert.equal(bands[0].end, Date.parse('2026-10-01T08:00Z'));
});
test('DST and overnight calendar projection use absolute instants rather than browser wall time', () => {
  const source = calendar(
    revision({
      shifts: [
        {
          id: 'night',
          name: 'Night',
          days: [1, 2, 3, 4, 5, 6, 7],
          start: '22:00',
          end: '04:00',
          breaks: [],
        },
      ],
    }),
  );
  const spring = scheduleTimelineBands(
    source,
    Date.parse('2026-03-28T21:00Z'),
    Date.parse('2026-03-29T04:00Z'),
  );
  assert.equal(spring[0].start, Date.parse('2026-03-28T21:00Z'));
  assert.equal(spring.at(-1).end, Date.parse('2026-03-29T02:00Z'));
});
test('missing numeric observation intervals break lines without zero filling or conversion', () => {
  const points = [
    { timestamp: 0, value: 5 },
    { timestamp: 1000, value: 0 },
    { timestamp: 2000, value: 7 },
    { timestamp: 60000, value: 12 },
  ];
  const series = numericTimelineSeries(points);
  assert.deepEqual(series, [
    [0, 5],
    [1000, 0],
    [2000, 7],
    [2001, null],
    [60000, 12],
  ]);
  assert.deepEqual(points[1], { timestamp: 1000, value: 0 });
});
test('missing calendars and unbounded requests never invent planned windows', () => {
  assert.deepEqual(scheduleTimelineBands(undefined, 0, 3600000), []);
  assert.deepEqual(scheduleTimelineBands(calendar(revision()), 0, 86400001), []);
});

test('Timeline preferences retain explicit empty selection, reject unknown measurement IDs and bound lanes', async () => {
  const { timelineViewPreferences } =
    await import('../dist/app/factory/model/synchronized-timeline.js');
  assert.deepEqual(timelineViewPreferences(null, ['a', 'b', 'c']), {
    selected: ['a', 'b'],
    minutes: 60,
    alarms: false,
  });
  assert.deepEqual(
    timelineViewPreferences({ selected: [], minutes: 15, alarms: true }, ['a', 'b']),
    { selected: [], minutes: 15, alarms: true },
  );
  const prefs = timelineViewPreferences(
    { selected: ['unknown', 'c', 'c', 'a', 'b', 'd'], minutes: 999999, alarms: 'yes' },
    ['a', 'b', 'c', 'd'],
  );
  assert.deepEqual(prefs.selected, ['c', 'a', 'b']);
  assert.equal(prefs.minutes, 60);
  assert.equal(prefs.alarms, false);
});

test('Interval focus keeps short events visible with context and never zooms beyond loaded history', async () => {
  const { timelineFocusWindow } =
    await import('../dist/app/factory/model/synchronized-timeline.js');
  const interval = { start: 60000, end: 68000 };
  assert.deepEqual(timelineFocusWindow(interval, 0, 3600000), { start: 45000, end: 83000 });
  assert.deepEqual(timelineFocusWindow({ start: 0, end: 8000 }, 0, 60000), {
    start: 0,
    end: 23000,
  });
  assert.deepEqual(timelineFocusWindow({ start: 59000, end: 61000 }, 0, 60000), {
    start: 44000,
    end: 60000,
  });
  assert.deepEqual(interval, { start: 60000, end: 68000 });
  assert.equal(timelineFocusWindow({ start: -10, end: 0 }, 0, 60000), null);
  assert.equal(timelineFocusWindow({ start: NaN, end: 1 }, 0, 60000), null);
  assert.equal(timelineFocusWindow({ start: 10, end: 9 }, 0, 60000), null);
});
