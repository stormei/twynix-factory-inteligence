import test from 'node:test';
import assert from 'node:assert/strict';
import {
  comparisonRange,
  comparisonRow,
  comparisonCsv,
  sortComparison,
} from '../dist/app/factory/model/asset-comparison.js';
import { lossPareto } from '../dist/app/factory/model/loss-pareto.js';
import { DraftHistory } from '../dist/app/factory/model/draft-history.js';
import { assetComparisonPdfDefinition } from '../dist/app/factory/model/asset-comparison-pdf.js';
import { DEFAULT_REPORT_TEMPLATE } from '../dist/app/factory/model/report-template.js';
const day = '2026-09-30';
const end = Date.parse('2026-10-01T00:00:00+02:00');
const asset = { id: 'a1', name: 'Mill 1' };
const report = {
  schemaVersion: 1,
  periodId: day,
  timezone: 'Europe/Oslo',
  periodStart: end - 86400000,
  periodEnd: end,
  calculatedAt: end + 300000,
  finalizedAt: end + 300000,
  calendarRevision: 'r1',
  finalizerVersion: 1,
  finalized: true,
  reportRevision: 1,
  scheduledSeconds: 3600,
  uptimeSeconds: 2700,
  downtimeSeconds: 900,
  unknownSeconds: 0,
  pendingSeconds: 0,
  status: 'COMPLETE',
  availabilityValid: true,
  availabilityPercent: 75,
  coveragePercent: 100,
  stateSeconds: { RUNNING: 2700, IDLE: 0, STOPPED: 900, SETUP: 0, FAULT: 0 },
};
const reading = (changes = {}) => ({ value: { ...report, ...changes }, timestamp: end - 1 });
test('Comparison preserves genuine zero and uses the authoritative percentage', () => {
  const row = comparisonRow(asset, day, [
    reading({
      uptimeSeconds: 0,
      downtimeSeconds: 3600,
      availabilityPercent: 0,
      stateSeconds: { RUNNING: 0, IDLE: 0, STOPPED: 3600, SETUP: 0, FAULT: 0 },
    }),
  ]);
  assert.equal(row.status, 'Complete');
  assert.equal(row.report.availabilityPercent, 0);
  assert.equal(comparisonRow(asset, day, [reading()]).report.availabilityPercent, 75);
});
test('Comparison distinguishes no report, invalid evidence and read failure', () => {
  assert.equal(comparisonRow(asset, day, []).status, 'No report');
  assert.equal(comparisonRow(asset, day, null).status, 'Read failed');
  assert.equal(comparisonRow(asset, day, [reading({ finalized: false })]).status, 'Invalid report');
  assert.equal(comparisonRow(asset, '2026-10-02', [reading()]).status, 'No report');
  assert.equal(
    comparisonRow(asset, day, [reading(), reading({ reportRevision: 2 })]).status,
    'Invalid report',
  );
});
test('Incomplete coverage is visible and never rendered as a percentage', () => {
  const row = comparisonRow(asset, day, [
    reading({
      status: 'INCOMPLETE',
      availabilityValid: false,
      availabilityPercent: undefined,
      uptimeSeconds: 0,
      downtimeSeconds: 0,
      unknownSeconds: 3600,
      coveragePercent: 0,
      stateSeconds: { RUNNING: 0, IDLE: 0, STOPPED: 0, SETUP: 0, FAULT: 0 },
    }),
  ]);
  assert.equal(row.status, 'Incomplete data');
  assert.equal(row.report.coveragePercent, 0);
  assert.equal(row.report.availabilityPercent, undefined);
});
test('Comparison bounds include extreme-zone and DST local days and reject invalid dates', () => {
  const range = comparisonRange('2026-03-29');
  for (const value of [
    Date.parse('2026-03-29T00:00:00+14:00'),
    Date.parse('2026-03-30T00:00:00-12:00') - 1,
  ])
    assert.ok(value >= range.start && value <= range.end);
  assert.equal(range.end - range.start, 3 * 86400000);
  assert.equal(comparisonRange('2026-02-30'), null);
  assert.equal(comparisonRange('garbage'), null);
});
test('Comparison sorting keeps missing values last without mutating source order', () => {
  const missing = comparisonRow({ id: 'missing', name: 'A' }, day, []),
    valid = comparisonRow(asset, day, [reading()]);
  const rows = [missing, valid];
  assert.equal(sortComparison(rows, 'availability')[0].id, asset.id);
  assert.equal(rows[0].id, 'missing');
  assert.equal(sortComparison(rows, 'name')[0].id, 'missing');
});
test('Comparison CSV retains missing rows, identity and calendar provenance and escapes formulas', () => {
  const csv = comparisonCsv(
    [
      comparisonRow({ ...asset, name: '=unsafe,"name"' }, day, [reading()]),
      comparisonRow({ id: 'm2', name: 'Missing' }, day, []),
    ],
    day,
  );
  assert.ok(csv.includes('"\'=unsafe,""name"""'));
  assert.ok(csv.includes('"r1"'));
  assert.ok(csv.includes('"No report"'));
  assert.equal(csv.split('\r\n').length, 3);
});
test('Pareto ranks all recorded loss including unassigned, ends at 100 and preserves source', () => {
  const groups = [
    { reasonId: null, label: 'Unassigned', seconds: 30, count: 1 },
    { reasonId: 'BREAKDOWN', label: 'Breakdown', seconds: 70, count: 2 },
  ];
  const rows = lossPareto(groups);
  assert.equal(rows[0].reasonId, 'BREAKDOWN');
  assert.equal(rows[0].cumulativePercent, 70);
  assert.equal(rows[1].cumulativePercent, 100);
  assert.equal(groups[0].reasonId, null);
  assert.deepEqual(lossPareto([{ reasonId: null, label: 'Zero', seconds: 0, count: 0 }]), []);
  assert.deepEqual(lossPareto([]), []);
});
test('Editor undo restores removed widgets and nested geometry without sharing references', () => {
  const history = new DraftHistory();
  const initial = { name: 'Main', widgets: [{ id: 'w1', layout: { x: 0, y: 0 } }] };
  history.reset(initial);
  initial.widgets[0].layout.x = 99;
  history.record({ name: 'Main', widgets: [] });
  const restored = history.undo();
  assert.equal(restored.widgets[0].layout.x, 0);
  restored.widgets[0].layout.x = 7;
  assert.deepEqual(history.redo().widgets, []);
  assert.equal(history.undo().widgets[0].layout.x, 0);
});
test('Editor history branches, coalesces typing and bounds memory', () => {
  const history = new DraftHistory(3);
  history.reset('');
  history.record('a', 'title', 1000);
  history.record('ab', 'title', 1100);
  assert.equal(history.undo(), '');
  assert.equal(history.redo(), 'ab');
  history.record('c', '', 2000);
  history.record('d', '', 3000);
  assert.equal(history.undo(), 'c');
  assert.equal(history.undo(), 'ab');
  assert.equal(history.undo(), null);
  history.record('branch');
  assert.equal(history.canRedo, false);
  assert.equal(history.undo(), 'ab');
  history.reset('saved');
  assert.equal(history.canUndo, false);
  assert.equal(history.canRedo, false);
});
test('No-op editor changes do not erase redo history', () => {
  const history = new DraftHistory();
  history.reset({ x: 1 });
  history.record({ x: 2 });
  history.undo();
  history.record({ x: 1 });
  assert.equal(history.canRedo, true);
});

test('Dashboard readings reject replayed, older and malformed timestamps without converting freshness into state', async () => {
  const { acceptsCurrentReading } = await import('../dist/app/factory/model/current-reading.js');
  assert.equal(acceptsCurrentReading(null, 100), true);
  assert.equal(acceptsCurrentReading(100, 101), true);
  assert.equal(acceptsCurrentReading(100, 100), false);
  assert.equal(acceptsCurrentReading(100, 99), false);
  for (const ts of [NaN, Infinity, 0, -1]) assert.equal(acceptsCurrentReading(null, ts), false);
  // Preserve a reported source timestamp even when a source clock is ahead.
  assert.equal(acceptsCurrentReading(100, Date.now() + 600000), true);
});

test('Widget copying preserves bindings and custom size, occupies free space and leaves originals unchanged', async () => {
  const { duplicateWidget } = await import('../dist/app/factory/model/dashboard-copy.js');
  const widget = {
    id: 'w1',
    type: 'gauge',
    signalId: 'temperature',
    title: 'Temperature',
    size: 'standard',
    appearance: 'accent',
    min: 0,
    max: 100,
    layout: { x: 0, y: 0, cols: 8, rows: 5 },
  };
  const items = duplicateWidget([widget], 'w1', 'w2');
  assert.equal(items.length, 2);
  assert.equal(items[1].signalId, 'temperature');
  assert.equal(items[1].layout.cols, 8);
  assert.equal(items[1].layout.rows, 5);
  assert.equal(items[1].layout.x, 8);
  items[1].layout.x = 16;
  assert.equal(widget.layout.x, 0);
  assert.equal(items[0].layout.x, 0);
  assert.equal(duplicateWidget([widget], 'w1', 'w1'), null);
});
test('Dashboard copy keeps same-asset registered sources, fresh widget IDs and bounded unique names', async () => {
  const { duplicateDashboard, dashboardCopyName } =
    await import('../dist/app/factory/model/dashboard-copy.js');
  const source = {
    id: 'd1',
    name: 'Operations',
    schemaVersion: 2,
    widgets: [
      {
        id: 'w1',
        type: 'camera',
        signalId: '',
        cameraSourceId: 'camera1',
        title: 'Camera',
        size: 'wide',
        appearance: 'standard',
        layout: { x: 0, y: 0, cols: 24, rows: 6 },
      },
    ],
  };
  const copy = duplicateDashboard(source, 'd2', 'Operations copy', () => 'w2');
  assert.equal(copy.widgets[0].cameraSourceId, 'camera1');
  assert.equal(copy.widgets[0].id, 'w2');
  copy.widgets[0].layout.y = 7;
  assert.equal(source.widgets[0].layout.y, 0);
  assert.equal(dashboardCopyName('Operations', ['operations copy']), 'Operations copy 2');
  assert.equal(dashboardCopyName('a'.repeat(80), []).length, 80);
});

test('Comparison CSV also guards formulas preceded by whitespace', () => {
  const csv = comparisonCsv(
    [comparisonRow({ id: 'a', name: '  =HYPERLINK("bad")' }, day, [])],
    day,
  );
  assert.ok(csv.includes('"\'  =HYPERLINK(""bad"")"'));
});

test('Comparison PDF preserves zero, missing assets and provenance without inventing a fleet percentage', () => {
  const zero = {
    ...report,
    availabilityPercent: 0,
    uptimeSeconds: 0,
    downtimeSeconds: 3600,
    stateSeconds: { RUNNING: 0, IDLE: 0, STOPPED: 3600, SETUP: 0, FAULT: 0 },
  };
  const rows = [
    comparisonRow(asset, day, [{ value: zero, timestamp: end - 1 }]),
    comparisonRow({ id: 'a2', name: 'Lathe 2' }, day, []),
  ];
  const definition = assetComparisonPdfDefinition(
    rows,
    day,
    { ...DEFAULT_REPORT_TEMPLATE, showEvidence: true },
    { machine: 'Selected assets', organization: 'Factory', product: 'Monitor', generatedAt: end },
  );
  const text = JSON.stringify(definition.content);
  assert.ok(text.includes('0.0%'));
  assert.ok(text.includes('No report'));
  assert.ok(text.includes('Calendar revision: r1'));
  assert.ok(text.includes('Asset ID: a2'));
  assert.ok(text.includes('these results are not averaged'));
  assert.equal(definition.pageOrientation, 'landscape');
  assert.equal(rows[0].report.availabilityPercent, 0);
});

test('Comparison PDF rejects stale, duplicate and unbounded scopes', () => {
  const row = comparisonRow(asset, day, [{ value: report, timestamp: end - 1 }]);
  const context = {
    machine: 'Assets',
    organization: 'Factory',
    product: 'Monitor',
    generatedAt: end,
  };
  const pdf = (rows, date = day) =>
    assetComparisonPdfDefinition(rows, date, DEFAULT_REPORT_TEMPLATE, context);
  assert.throws(() => pdf([row], '2026-09-29'));
  assert.throws(() => pdf([row, row]));
  assert.throws(() => pdf([]));
  assert.throws(() => pdf(Array.from({ length: 21 }, (_, i) => ({ ...row, id: 'a' + i }))));
  assert.throws(() => pdf([{ ...row, status: 'No report' }]));
  assert.throws(() => pdf([{ ...row, report: null }]));
});

test('Comparison chart preserves true zero and excludes incomplete percentages, never imputing missing data', async () => {
  const { comparisonChartRows, comparisonChartUnavailable } =
    await import('../dist/app/factory/model/asset-comparison.js');
  const zero = {
    ...comparisonRow(asset, day, [reading()]),
    report: { ...report, availabilityPercent: 0 },
  };
  const incomplete = {
    ...zero,
    id: 'partial',
    status: 'Incomplete data',
    report: {
      ...report,
      availabilityValid: false,
      availabilityPercent: undefined,
      unknownSeconds: 900,
    },
  };
  const missing = comparisonRow({ id: 'missing', name: 'Missing' }, day, []);
  const unscheduled = {
    ...zero,
    id: 'unscheduled',
    status: 'Not scheduled',
    report: { ...report, availabilityValid: false, scheduledSeconds: 0 },
  };
  const rows = [zero, incomplete, missing, unscheduled];
  assert.deepEqual(
    comparisonChartRows(rows, 'availability').map((row) => row.id),
    ['a1'],
  );
  assert.equal(comparisonChartRows(rows, 'availability')[0].report.availabilityPercent, 0);
  assert.deepEqual(
    comparisonChartUnavailable(rows, 'availability').map((row) => row.id),
    ['partial', 'missing', 'unscheduled'],
  );
  assert.deepEqual(
    comparisonChartRows(rows, 'scheduledTime').map((row) => row.id),
    ['a1', 'partial'],
  );
  assert.equal(rows.length, 4);
});
