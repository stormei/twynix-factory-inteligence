import assert from 'node:assert/strict';
import test from 'node:test';
import {
  measurementInvestigationId,
  measurementInvestigationQuery,
} from '../dist/app/factory/model/measurement-investigation.js';
const signals = [
  { id: 'spindle', name: 'Spindle', key: 'rpm', dataType: 'number' },
  { id: 'count', name: 'Count', key: 'count', dataType: 'integer' },
  { id: 'active', name: 'Active', key: 'active', dataType: 'boolean' },
];
test('engineering investigations accept only registered numeric measurements', () => {
  assert.equal(measurementInvestigationId('spindle', signals), 'spindle');
  assert.equal(measurementInvestigationId('count', signals), 'count');
  for (const id of ['unregistered', 'active', null, '', 'https://example.com', {}])
    assert.equal(measurementInvestigationId(id, signals), null);
  assert.throws(() => measurementInvestigationQuery('unregistered', signals, 1000000));
});
test('measurement links carry a bounded source range and a single explicit registered selection', () => {
  const query = measurementInvestigationQuery('spindle', signals, 1000000);
  assert.deepEqual(query, {
    view: 'trends',
    signals: '["spindle"]',
    from: 100000,
    to: 1000000,
    returnMeasurement: 'spindle',
  });
  assert.equal(measurementInvestigationQuery('count', signals, 100).from, 0);
  for (const now of [NaN, Infinity, -1, 0, 1.5])
    assert.throws(() => measurementInvestigationQuery('count', signals, now));
});
test('investigation round-trips retain only safe existing workflow origins', () => {
  const origin = '/reports?machine=asset&days=7&view=downtime';
  assert.equal(
    measurementInvestigationQuery('spindle', signals, 1000000, origin).measurementOrigin,
    origin,
  );
  for (const input of [
    'https://example.com',
    '//example.com',
    '/machines/asset/edit',
    '/dashboards/assets/asset/view/edit',
    '/../configuration',
  ])
    assert.equal(
      measurementInvestigationQuery('spindle', signals, 1000000, input).measurementOrigin,
      '/machines',
    );
});
