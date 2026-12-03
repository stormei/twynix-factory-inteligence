import assert from 'node:assert/strict';
import test from 'node:test';
import { parseAssetImage } from '../dist/app/factory/model/asset-image.js';
import { parseFactoryModel } from '../dist/app/factory/model/factory-model-validator.js';
import { machineTemplateModel } from '../dist/app/factory/model/machine-template.js';

const png =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
const model = {
  schemaVersion: 1,
  identity: { description: 'Existing asset' },
  telemetry: [],
  capabilities: {},
  presentation: { dashboards: [], launchDashboard: null },
};

test('asset image round-trips in presentation without changing dashboard launch or identity', () => {
  const saved = parseFactoryModel({
    ...model,
    presentation: { ...model.presentation, image: png },
  });
  assert.equal(saved.presentation.image, png);
  assert.equal(saved.presentation.launchDashboard, null);
  assert.deepEqual(saved.identity, model.identity);
  const { image, ...rest } = saved.presentation;
  assert.deepEqual(
    parseFactoryModel({ ...saved, presentation: rest }).presentation,
    model.presentation,
  );
  assert.equal(machineTemplateModel(saved).presentation.image, undefined);
});
test('legacy dashboard normalization preserves an optional asset image', () => {
  const result = parseFactoryModel({
    ...model,
    presentation: { image: png, dashboard: { schemaVersion: 2, widgets: [] } },
  });
  assert.equal(result.presentation.image, png);
  assert.equal(result.presentation.defaultDashboardId, 'default-dashboard');
});
test('asset images reject URLs, active content, invalid raster headers and oversized data', () => {
  assert.equal(parseAssetImage(png), png);
  for (const value of [
    null,
    '',
    'https://example.com/image.png',
    'data:image/svg+xml;base64,PHN2Zz4=',
    png.replace('image/png', 'image/jpeg'),
    'data:image/png;base64,invalid=',
    png + 'A'.repeat(100000),
  ]) {
    assert.throws(() => parseAssetImage(value));
    assert.throws(() =>
      parseFactoryModel({ ...model, presentation: { ...model.presentation, image: value } }),
    );
  }
});
