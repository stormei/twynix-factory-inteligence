import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  viewerAssetPresentation,
  mergeViewerAssets,
} from '../dist/app/factory/model/viewer-asset-presentation.js';
test('a stale state remains the supplied state with separate freshness', () => {
  const view = viewerAssetPresentation(
    { id: 'a', machineState: { value: 'RUNNING', timestamp: 1 } },
    200000,
  );
  assert.equal(view.state, 'RUNNING');
  assert.equal(view.stale, true);
  assert.equal(view.freshness, 'Last known state');
});
test('missing and future timestamps never fabricate an industrial state', () => {
  assert.equal(viewerAssetPresentation({ id: 'a' }, 1).state, 'No state data');
  const view = viewerAssetPresentation(
    { id: 'a', machineState: { value: 'FAULT', timestamp: 100000 } },
    1,
  );
  assert.equal(view.state, 'FAULT');
  assert.equal(view.freshness, 'Check timestamp');
});
test('snapshot removes absent assets but preserves a newer reading over replay', () => {
  const old = [
    { id: 'a', label: 'Old', machineState: { value: 'RUNNING', timestamp: 20 } },
    { id: 'b' },
  ];
  const next = mergeViewerAssets(
    old,
    [{ id: 'a', label: 'New', machineState: { value: 'FAULT', timestamp: 10 } }],
    true,
  );
  assert.equal(next.length, 1);
  assert.equal(next[0].label, 'New');
  assert.equal(next[0].machineState.value, 'RUNNING');
  assert.equal(old[0].label, 'Old');
});
test('incremental metadata updates retain readings and other assets', () => {
  const next = mergeViewerAssets(
    [{ id: 'a', machineState: { value: 'IDLE', timestamp: 20 } }, { id: 'b' }],
    [{ id: 'a', label: 'A' }],
    false,
  );
  assert.equal(next.length, 2);
  assert.equal(next.find((a) => a.id === 'a').machineState.value, 'IDLE');
});

test('equal-timestamp replay and invalid timestamps cannot change current readings', () => {
  const previous = [{ id: 'a', machineState: { value: 'RUNNING', timestamp: 20 } }];
  for (const timestamp of [20, Number.NaN, 0]) {
    const result = mergeViewerAssets(
      previous,
      [{ id: 'a', machineState: { value: 'FAULT', timestamp } }],
      false,
    );
    assert.equal(result[0].machineState.value, 'RUNNING');
  }
});
