import { readFileSync, writeFileSync } from 'node:fs';
const read = (name) =>
  readFileSync(new URL(`../availability-rule-chain/scripts/${name}.tbel`, import.meta.url), 'utf8');
const calendar = {
  schemaVersion: 1,
  revisions: [
    {
      id: 'fixture-r1',
      effectiveFrom: '2026-01-01',
      timezone: 'Europe/Oslo',
      shifts: [
        {
          id: 'fixture-s1',
          name: 'Day',
          days: [1, 2, 3, 4, 5],
          start: '08:00',
          end: '16:00',
          breaks: [{ start: '12:00', end: '12:30' }],
        },
      ],
      exceptions: [],
    },
  ],
};
const ts = (time) => Date.parse('2026-09-30T' + time + ':00+02:00');
const row = (time, value) => ({ ts: ts(time), value });
const closed = structuredClone(calendar);
closed.revisions[0].exceptions = [
  { id: 'fixture-closure', date: '2026-09-30', reason: 'Fixture holiday', windows: [] },
];
const cases = [
  {
    name: 'Complete scheduled day',
    calendar,
    runTs: ts('16:00'),
    maxSampleAgeSeconds: 3600,
    rows: [
      ...['08:00', '09:00', '10:00', '11:00', '12:00', '12:30', '13:30'].map((t) =>
        row(t, 'RUNNING'),
      ),
      row('14:30', 'STOPPED'),
      row('15:30', 'STOPPED'),
    ],
    expected: {
      scheduledSeconds: 27000,
      uptimeSeconds: 21600,
      downtimeSeconds: 5400,
      unknownSeconds: 0,
      availabilityPercent: 80,
      availabilityValid: true,
    },
  },
  {
    name: 'Missing observations stay unknown',
    calendar,
    runTs: ts('16:00'),
    maxSampleAgeSeconds: 300,
    rows: [row('08:00', 'RUNNING')],
    expected: {
      uptimeSeconds: 300,
      unknownSeconds: 26700,
      downtimeSeconds: 0,
      availabilityValid: false,
    },
  },
  {
    name: 'Holiday excludes scheduled production',
    calendar: closed,
    runTs: ts('16:00'),
    maxSampleAgeSeconds: 300,
    rows: [],
    expected: { scheduledSeconds: 0, status: 'NO_PLANNED_TIME', availabilityValid: false },
  },
];
writeFileSync(
  new URL('../../public/monitoring-validation-v1.json', import.meta.url),
  JSON.stringify({
    schemaVersion: 1,
    prepare: read('prepare'),
    integrate: read('integrate'),
    cases,
  }),
);
