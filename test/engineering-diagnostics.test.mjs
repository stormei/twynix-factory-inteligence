import test from 'node:test';
import assert from 'node:assert/strict';
import {
  readingDiagnostic,
  availabilityDiagnostic,
  failedDiagnostic,
} from '../dist/app/factory/model/engineering-diagnostics.js';
test('diagnostics report freshness separately from industrial state', () => {
  assert.equal(
    readingDiagnostic('State', { value: 'RUNNING', timestamp: 1000 }, 400000).status,
    'attention',
  );
  assert.equal(
    readingDiagnostic('State', { value: 'FAULT', timestamp: 400000 }, 400001).status,
    'ok',
  );
  assert.equal(readingDiagnostic('State', null, 400001).detail, 'No source reading');
  assert.equal(
    readingDiagnostic('State', { value: 'RUNNING', timestamp: 500000 }, 400001).detail,
    'Source timestamp is in the future',
  );
});
test('missing availability and failed access remain explicit, not successful verification', () => {
  assert.equal(availabilityDiagnostic(null, Date.now()).status, 'attention');
  assert.equal(failedDiagnostic('Read', new Error('Denied')).status, 'unavailable');
  assert.equal(failedDiagnostic('Read', new Error('Denied')).detail, 'Denied');
});
