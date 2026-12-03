import test from 'node:test';
import assert from 'node:assert/strict';
import {
  fixtures,
  roles,
  inventory,
  parse,
  authorize,
  reportLink,
  investigationLink,
  assetSectionLink,
  dashboardForAsset,
  chooseAssetDashboard,
  sectionsFor,
  sourceOptions,
} from './model.mjs';
import { beginDraft, draftChanged, validateDraft, commitDraft, moveWidget } from './drafts.mjs';
const data = fixtures();
test('report return survives local sections and selected dashboard remains local', () => {
  const origin = reportLink('m11', 'downtime', '31');
  const start = investigationLink(origin);
  const alarm = assetSectionLink(start, 'alarms');
  assert.equal(parse(alarm).query.return, origin);
  const timeline = assetSectionLink(alarm, 'timeline');
  assert.equal(parse(timeline).query.return, origin);
});
test('switching dashboard keeps asset context without rewriting its opening selection', () => {
  const before = structuredClone(data);
  const next = chooseAssetDashboard('#/assets/m10', 'workshop');
  assert.equal(parse(next).parts[1], 'm10');
  assert.equal(parse(next).query.dashboard, 'workshop');
  assert.equal(dashboardForAsset(next, 'engineer', data).id, 'workshop');
  assert.equal(data.assets.find((a) => a.id === 'm10').dashboard, 'm10');
  assert.deepEqual(data, before);
});
test('unavailable explicit dashboard never silently becomes saved default', () => {
  assert.equal(dashboardForAsset('#/assets/m10?dashboard=room', 'viewer', data), undefined);
});
test('measurement-only assets have relevant sections and registered sources only', () => {
  assert.deepEqual(sectionsFor(data.assets.find((a) => a.id === 'room')), [
    'dashboard',
    'trends',
    'alarms',
    'notes',
  ]);
  const choices = sourceOptions(
    data.dashboards.find((d) => d.id === 'room'),
    data,
  );
  assert.ok(choices.length > 0);
  assert.ok(choices.every((s) => s.assetId === 'room' && s.kind === 'measurement'));
});
test('new dashboard remains a draft until explicit save; cancel leaves no catalogue entry or grant', () => {
  const before = structuredClone(data),
    grants = structuredClone(roles);
  const draft = beginDraft('#/dashboards/new?name=Room&assets=room', data);
  assert.equal(draft.isNew, true);
  assert.equal(inventory('engineer', data).dashboards.length, 4);
  assert.ok(draft.widgets.every((w) => w.kind === 'measurement'));
  assert.deepEqual(data, before);
  assert.deepEqual(roles, grants);
});
test('saving a valid new dashboard persists preview memory once, without changing role definitions', () => {
  const copy = fixtures(),
    grants = structuredClone(roles);
  const draft = beginDraft('#/dashboards/new?name=Room&assets=room', copy);
  const result = commitDraft(copy, draft, 'engineer');
  assert.equal(result.ok, true);
  assert.equal(copy.dashboards.length, 5);
  assert.equal(copy.dashboards.at(-1).assets[0], 'room');
  assert.equal(inventory('engineer', copy).dashboards.length, 5);
  assert.equal(inventory('viewer', copy).dashboards.length, 2);
  assert.deepEqual(roles, grants);
});
test('widget title and source are independent; invalid bindings prevent save', () => {
  const draft = beginDraft('#/dashboards/m10/edit', data);
  draft.widgets[0].title = 'Machine state';
  assert.equal(validateDraft(draft, 'engineer', data), '');
  assert.equal(draft.widgets[0].kind, 'state');
  draft.widgets[0].assetId = 'room';
  assert.ok(validateDraft(draft, 'engineer', data));
});
test('blank names and unchanged drafts do not save; dirty comparison restores exactly', () => {
  const copy = fixtures(),
    draft = beginDraft('#/configure/assets/m10?section=details', copy);
  assert.equal(draftChanged(draft), false);
  draft.name = '';
  assert.ok(validateDraft(draft, 'engineer', copy));
  assert.equal(commitDraft(copy, draft, 'engineer').ok, false);
  draft.name = 'Temporary';
  assert.equal(draftChanged(draft), true);
  draft.name = 'Maskinsenter M10';
  assert.equal(draftChanged(draft), false);
});
test('widget reordering is bounded and keeps bindings attached to widgets', () => {
  const draft = beginDraft('#/dashboards/m10/edit', data),
    original = structuredClone(draft.widgets);
  moveWidget(draft, 0, -1);
  assert.deepEqual(draft.widgets, original);
  moveWidget(draft, 0, 1);
  assert.deepEqual(draft.widgets[1], original[0]);
  moveWidget(draft, 1, 0);
  assert.deepEqual(draft.widgets, original);
});
test('write permissions are checked by preview commit as well as presentation', () => {
  const copy = fixtures(),
    draft = beginDraft('#/dashboards/m10/edit', copy);
  draft.name = 'Changed';
  assert.equal(commitDraft(copy, draft, 'viewer').ok, false);
  assert.equal(commitDraft(copy, draft, 'management').ok, false);
  assert.equal(copy.dashboards[1].name, 'M10 · Production');
  assert.equal(authorize('#/dashboards/new?assets=m12', 'viewer', copy), false);
});
