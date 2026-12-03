import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceReplay,
  replayNumeric,
  replayObservation,
  replayEvent,
  replayState,
} from '../dist/app/factory/model/machine-replay.js';
import { numericTimelineSeries } from '../dist/app/factory/model/synchronized-timeline.js';
import { stateHistorySegments } from '../dist/app/factory/model/state-history.js';

test('replay selects recorded observations, including zero, without looking ahead or filling gaps', () => {
  const samples = [
    { timestamp: 1000, value: 0 },
    { timestamp: 2000, value: 5 },
    { timestamp: 3000, value: 10 },
    { timestamp: 100000, value: 99 },
  ];
  const series = numericTimelineSeries(samples);
  assert.equal(replayNumeric(series, 999), null);
  assert.deepEqual(replayNumeric(series, 1000), samples[0]);
  assert.deepEqual(replayNumeric(series, 1500), samples[0]);
  assert.equal(replayNumeric(series, 50000), null);
  assert.deepEqual(replayNumeric(series, 100000), samples[3]);
  assert.equal(replayNumeric(series, 100001), null);
  assert.equal(replayNumeric(series, NaN), null);
  assert.equal(replayObservation(samples, 999), null);
  assert.deepEqual(replayObservation(samples, 1999), samples[0]);
  assert.equal(replayObservation([], 1000), null);
});
test('replay state uses the same missing-history segments as the chart', () => {
  const samples = [
    { timestamp: 1000, state: 'RUNNING' },
    { timestamp: 2000, state: 'IDLE' },
    { timestamp: 100000, state: 'STOPPED' },
  ];
  const segments = stateHistorySegments(samples, 0, 200000);
  assert.equal(replayState(segments, 999), null);
  assert.equal(replayState(segments, 1500), 'RUNNING');
  assert.equal(replayState(segments, 50000), null);
  assert.equal(replayState(segments, 190000), null);
});
test('playback respects speed, range boundaries and invalid timing without wrapping', () => {
  assert.equal(advanceReplay(1000, 100, 1, 1000, 10000), 1100);
  assert.equal(advanceReplay(1000, 100, 10, 1000, 10000), 2000);
  assert.equal(advanceReplay(1000, 100, 60, 1000, 10000), 7000);
  assert.equal(advanceReplay(9999, 100, 60, 1000, 10000), 10000);
  assert.equal(advanceReplay(0, 0, 1, 1000, 10000), 1000);
  for (const args of [
    [1000, -1, 10, 1000, 10000],
    [NaN, 100, 10, 1000, 10000],
    [1000, 100, 999, 1000, 10000],
  ])
    assert.equal(advanceReplay(...args), 1000);
});
test('event stepping is strict, bounded and independent of input ordering', () => {
  const events = [5000, 1000, 3000, 3000, NaN, 20000];
  assert.equal(replayEvent(events, 3000, 1, 1000, 10000), 5000);
  assert.equal(replayEvent(events, 3000, -1, 1000, 10000), 1000);
  assert.equal(replayEvent(events, 5000, 1, 1000, 10000), null);
  assert.equal(replayEvent(events, 1000, -1, 1000, 10000), null);
});
