import test from 'node:test';
import assert from 'node:assert/strict';
import { emptySummaryScope } from '../dist/app/factory/model/dashboard-read-presentation.js';
const summary = [
  { type: 'statusGrid' },
  { type: 'availabilityTable' },
  { type: 'downtimeRanking' },
];
test('empty scope has one recovery state rather than repeated empty summary widgets', () => {
  assert.equal(emptySummaryScope(summary, new Set()), true);
});
test('a declared source with no received readings is never labelled an empty configuration', () => {
  assert.equal(emptySummaryScope(summary, new Set(['native-source'])), false);
});
test('fixed widgets, empty canvases and editor previews keep their existing renderer', () => {
  assert.equal(emptySummaryScope([{ type: 'value', assetId: 'a' }], new Set()), false);
  assert.equal(emptySummaryScope([], new Set()), false);
  assert.equal(emptySummaryScope(summary, new Set(), true), false);
});
