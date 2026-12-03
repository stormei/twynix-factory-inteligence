import assert from 'node:assert/strict';
import test from 'node:test';
import { Units } from '@qudtlib/allunits';
import {
  ASSET_STARTERS,
  MEASUREMENT_PRESETS,
  usesMachineMonitoring,
  configuredMachineMonitoring,
  monitoringIdentity,
  measurementOnlyOverview,
} from '../dist/app/factory/model/monitoring-profile.js';
import { parseFactoryModel } from '../dist/app/factory/model/factory-model-validator.js';
import { automaticDashboard } from '../dist/app/factory/model/automatic-dashboard.js';
import { machineTemplateModel } from '../dist/app/factory/model/machine-template.js';
import { viewerAssetPresentation } from '../dist/app/factory/model/viewer-asset-presentation.js';
const base = () => ({
  schemaVersion: 1,
  identity: { monitoringPurpose: 'measurements', equipmentType: 'Tank' },
  capabilities: {},
  telemetry: [],
  presentation: { dashboards: [] },
});

test('measurement-only asset types round-trip without any machine state or calendar', () => {
  for (const starter of ASSET_STARTERS) {
    const m = base();
    m.identity = { monitoringPurpose: starter.purpose, equipmentType: starter.equipmentType };
    assert.deepEqual(parseFactoryModel(m).identity, m.identity);
    assert.equal(usesMachineMonitoring(m), starter.purpose === 'machine');
  }
  assert.throws(
    () => parseFactoryModel({ ...base(), identity: { monitoringPurpose: 'invented' } }),
    /monitoring purpose/,
  );
});

test('measurement-only dashboards use registered metadata without inventing activity or availability', () => {
  const m = base();
  m.telemetry = [
    {
      id: 'level',
      entityId: 'device',
      key: 'level',
      name: 'Level',
      dataType: 'number',
      range: { min: 0, max: 100 },
      decimals: 1,
    },
    {
      id: 'temp',
      entityId: 'device',
      key: 'temp',
      name: 'Temperature',
      dataType: 'number',
      historize: true,
    },
    { id: 'text', key: 'batch', name: 'Batch', dataType: 'string' },
  ];
  const before = structuredClone(m);
  const widgets = automaticDashboard(parseFactoryModel(m)).widgets;
  assert.deepEqual(
    widgets.map((w) => w.type),
    ['gauge', 'trend', 'value'],
  );
  assert.deepEqual(
    widgets.map((w) => w.signalId),
    ['level', 'temp', 'text'],
  );
  assert.deepEqual(m, before);
  const preset = machineTemplateModel(m);
  assert.equal(preset.identity.monitoringPurpose, 'measurements');
  assert.equal(preset.identity.equipmentType, 'Tank');
  assert.equal(preset.telemetry[0].entityId, undefined);
  assert.deepEqual(preset.telemetry[0].range, { min: 0, max: 100 });
});

test('legacy assets and configured machine features cannot be hidden by a setup preference', () => {
  assert.equal(usesMachineMonitoring({ ...base(), identity: {} }), true);
  const configured = {
    ...base(),
    capabilities: { stateMonitoring: { enabled: true, signal: 'state' } },
  };
  assert.equal(configuredMachineMonitoring(configured), true);
  assert.equal(usesMachineMonitoring(configured), true);
  assert.equal(usesMachineMonitoring({ ...base(), productionCalendar: { revisions: [{}] } }), true);
});

test('presets refer to supported QUDT unit/kind pairs and contain no data sources or industrial thresholds', () => {
  for (const preset of MEASUREMENT_PRESETS.filter((p) => p.quantity)) {
    const unit = Object.values(Units).find((u) => u.iri === preset.quantity.unit);
    assert.ok(unit, preset.id);
    assert.ok(
      unit.quantityKinds.some((q) => q.iri === preset.quantity.kind),
      preset.id,
    );
    assert.equal('entityId' in preset, false);
    assert.equal('key' in preset, false);
    assert.equal('operatingBand' in preset, false);
  }
});

test('grouped metadata and viewer tiles distinguish deliberate measurement monitoring from a missing state', () => {
  const asset = { id: 'tank', ...monitoringIdentity(JSON.stringify(base().identity)) };
  assert.equal(measurementOnlyOverview(asset), true);
  assert.equal(viewerAssetPresentation(asset, Date.now()).stale, false);
  assert.equal(viewerAssetPresentation(asset, Date.now()).state, 'Tank');
  assert.equal(
    measurementOnlyOverview({ ...asset, machineState: { value: 'FAULT', timestamp: 1 } }),
    false,
  );
  assert.equal(
    viewerAssetPresentation(
      { ...asset, machineState: { value: 'FAULT', timestamp: 1 } },
      Date.now(),
    ).stale,
    true,
  );
  assert.deepEqual(monitoringIdentity('{invalid'), {});
  assert.deepEqual(monitoringIdentity({ monitoringPurpose: 'invented' }), {});
});
