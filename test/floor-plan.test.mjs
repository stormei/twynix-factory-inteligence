import test from 'node:test';
import assert from 'node:assert/strict';
import {
  emptyFloorPlan,
  parseFloorPlan,
  moveFloorItem,
} from '../dist/app/factory/model/floor-plan.js';
const id = '11111111-1111-1111-1111-111111111111',
  machineId = '22222222-2222-2222-2222-222222222222';
const marker = {
  id,
  kind: 'machine',
  machineId,
  x: 0,
  y: 0,
  width: 180,
  height: 72,
  label: '',
  color: '#64748b',
};
test('Floor layouts round-trip independently of machine telemetry or model', () => {
  const input = { ...emptyFloorPlan(), items: [marker] };
  const plan = parseFloorPlan(JSON.stringify(input));
  assert.deepEqual(plan, input);
  assert.notEqual(plan.items[0], marker);
});
test('Floor objects reject malformed geometry, duplicate placements and arbitrary markup', () => {
  for (const change of [
    { x: -1 },
    { x: 1500 },
    { height: 40 },
    { color: 'url(https://example.test)' },
    { machineId: 'invalid' },
    { kind: 'script' },
  ])
    assert.throws(() => parseFloorPlan({ ...emptyFloorPlan(), items: [{ ...marker, ...change }] }));
  assert.throws(() =>
    parseFloorPlan({
      ...emptyFloorPlan(),
      items: [marker, { ...marker, id: '33333333-3333-3333-3333-333333333333' }],
    }),
  );
  assert.throws(() => parseFloorPlan({ ...emptyFloorPlan(), items: [{ ...marker, width: NaN }] }));
});
test('Canvas movement snaps and clamps without modifying original geometry', () => {
  const plan = emptyFloorPlan();
  const moved = moveFloorItem(marker, 54, -20, plan);
  assert.equal(moved.x, 50);
  assert.equal(moved.y, 0);
  assert.equal(marker.x, 0);
  const edge = moveFloorItem(marker, 5000, 5000, plan);
  assert.equal(edge.x, 1420);
  assert.equal(edge.y, 928);
  assert.equal(moveFloorItem(marker, 51, 62, plan, 1).x, 51);
});
test('Static labels remain plain text and unsupported fields are discarded', () => {
  const label = { ...marker, kind: 'label', label: '<script>alert(1)</script>' };
  delete label.machineId;
  const result = parseFloorPlan({
    ...emptyFloorPlan(),
    items: [{ ...label, onclick: 'alert(1)' }],
  });
  assert.equal(result.items[0].label, label.label);
  assert.equal(result.items[0].onclick, undefined);
});

test('Floor layouts reject payloads exceeding the bounded attribute budget', () => {
  assert.throws(() => parseFloorPlan(' '.repeat(180001)));
  const items = Array.from({ length: 500 }, (_, n) => ({
    ...marker,
    kind: 'label',
    machineId: undefined,
    id: '11111111-1111-1111-1111-' + n.toString(16).padStart(12, '0'),
    label: '界'.repeat(120),
  }));
  assert.throws(() => parseFloorPlan({ ...emptyFloorPlan(), items }), /storage limit/);
});

test('Floor measurement widgets persist logical bindings without copying telemetry', () => {
  const widget = {
    ...marker,
    kind: 'ringGauge',
    width: 300,
    height: 240,
    signalId: 'temperature',
    point: { value: 42 },
  };
  const result = parseFloorPlan({
    ...emptyFloorPlan(),
    items: [widget, { ...widget, id: '44444444-4444-4444-4444-444444444444', kind: 'value' }],
  });
  assert.equal(result.items[0].signalId, 'temperature');
  assert.equal(result.items[0].point, undefined);
  for (const change of [{ machineId: '' }, { signalId: '' }, { width: 50 }])
    assert.throws(() => parseFloorPlan({ ...emptyFloorPlan(), items: [{ ...widget, ...change }] }));
});

test('Floor graphics accept only bounded embedded raster data, never SVG or remote URLs', () => {
  const image = {
    ...marker,
    kind: 'image',
    machineId: undefined,
    imageFit: 'contain',
    imageSrc: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB',
  };
  assert.equal(
    parseFloorPlan({ ...emptyFloorPlan(), items: [image] }).items[0].imageFit,
    'contain',
  );
  for (const imageSrc of [
    'https://example.test/x.png',
    'data:image/svg+xml;base64,PHN2Zz4=',
    'javascript:alert(1)',
    'data:image/png;base64,PHN2Zz4=',
    'data:image/webp;base64,' + 'A'.repeat(120000),
  ])
    assert.throws(() => parseFloorPlan({ ...emptyFloorPlan(), items: [{ ...image, imageSrc }] }));
  assert.throws(() =>
    parseFloorPlan({ ...emptyFloorPlan(), items: [{ ...image, imageFit: 'stretch' }] }),
  );
});

test('machine image markers store only an opt-in reference and preserve legacy appearance', () => {
  const legacy = parseFloorPlan({ ...emptyFloorPlan(), items: [marker] });
  assert.equal(legacy.items[0].showAssetImage, undefined);
  const pictured = parseFloorPlan({
    ...emptyFloorPlan(),
    items: [{ ...marker, showAssetImage: true }],
  });
  assert.equal(pictured.items[0].showAssetImage, true);
  assert.equal(pictured.items[0].imageSrc, undefined);
  assert.deepEqual(parseFloorPlan(JSON.stringify(pictured)), pictured);
  for (const change of [
    { showAssetImage: 'true' },
    { showAssetImage: true, imageSrc: 'data:image/png;base64,iVBORw0KGgo=' },
  ])
    assert.throws(() => parseFloorPlan({ ...emptyFloorPlan(), items: [{ ...marker, ...change }] }));
  assert.throws(() =>
    parseFloorPlan({
      ...emptyFloorPlan(),
      items: [{ ...marker, kind: 'label', machineId: undefined, showAssetImage: true }],
    }),
  );
});
