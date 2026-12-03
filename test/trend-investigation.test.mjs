import assert from 'node:assert/strict';
import test from 'node:test';
import { mergeTrendSamples, trendCsv } from '../dist/app/factory/model/trend-investigation.js';
test('trend buffer preserves source order, accepts late samples, merges duplicate timestamps and bounds memory', () => {
  const original = [
    { timestamp: 20, value: 1 },
    { timestamp: 40, value: 4 },
  ];
  const result = mergeTrendSamples(
    original,
    [
      { timestamp: 20, value: 2 },
      { timestamp: 30, value: 3 },
      { timestamp: 999, value: 9 },
      { timestamp: NaN, value: 0 },
    ],
    10,
    40,
    2,
  );
  assert.deepEqual(result, [
    { timestamp: 30, value: 3 },
    { timestamp: 40, value: 4 },
  ]);
  assert.equal(original[0].value, 1);
  assert.equal(mergeTrendSamples(original, [{ timestamp: 20, value: 2 }], 10, 40, 10)[0].value, 2);
});
test('CSV exports exact per-signal timestamps only within the viewport, with truncation evidence and safe metadata', () => {
  const csv = trendCsv(
    [
      {
        name: '=CMD("x")',
        unit: 'kW',
        limited: true,
        samples: [
          { timestamp: 1000, value: -2.45 },
          { timestamp: 3000, value: 12 },
          { timestamp: 4000, value: Infinity },
        ],
      },
      { name: 'Second', unit: '', limited: false, samples: [{ timestamp: 2000, value: 0 }] },
    ],
    1500,
    4000,
  );
  assert.match(csv, /"'=CMD\(""x""\)","kW",1970-01-01T00:00:03.000Z,12,true/);
  assert.match(csv, /"Second","",1970-01-01T00:00:02.000Z,0,false/);
  assert.doesNotMatch(csv, /Infinity|2\.45/);
  assert.equal(csv.split('\r\n').length, 3);
});
