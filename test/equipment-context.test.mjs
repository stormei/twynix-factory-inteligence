import assert from 'node:assert/strict';
import test from 'node:test';
import { parseFactoryModel } from '../dist/app/factory/model/factory-model-validator.js';
import {
  equipmentMetadataFromDraft,
  readEquipmentContext,
  validateExternalReferences,
  matchesOrganization,
  organizationPath,
  organizationOptions,
} from '../dist/app/factory/model/equipment-context.js';

const model = (identity) => ({
  schemaVersion: 1,
  identity,
  telemetry: [],
  capabilities: {},
  presentation: {},
});

test('old machine identities remain valid without organization or integration metadata', () => {
  assert.deepEqual(parseFactoryModel(model({ serialNumber: 'M-001' })).identity, {
    serialNumber: 'M-001',
  });
  assert.deepEqual(readEquipmentContext(undefined), {});
});

test('equipment roles and physical assets retain separate references through ThingsBoard serialization', () => {
  const metadata = equipmentMetadataFromDraft(
    {
      enterprise: ' Company ',
      site: ' Plant A ',
      area: ' Machining ',
      workCenter: ' Line 1 ',
      workUnit: ' CNC-07 ',
    },
    [
      { system: ' SAP ', scope: 'equipment', id: ' CNC-POSITION-07 ' },
      { system: 'SAP', scope: 'physicalAsset', id: 'SERIAL-2026' },
    ],
  );
  const identity = {
    manufacturer: 'Example',
    serialNumber: 'SERIAL-2026',
    attributes: { commissioned: true },
    ...metadata,
  };
  const parsed = parseFactoryModel(model(JSON.stringify(identity)));
  assert.deepEqual(parsed.identity, identity);
  assert.equal(parsed.identity.equipmentContext.workUnit, 'CNC-07');
  assert.equal(parsed.identity.externalReferences[0].scope, 'equipment');
  assert.equal(parsed.identity.externalReferences[1].scope, 'physicalAsset');
  assert.deepEqual(readEquipmentContext(JSON.stringify(identity)), metadata.equipmentContext);
  assert.deepEqual(equipmentMetadataFromDraft({ site: ' ', area: '' }, []), {});
});

test('rejects malformed metadata and incomplete, duplicate or excessive references', () => {
  for (const equipmentContext of [
    { site: 3 },
    { site: '' },
    { area: ' padded ' },
    { site: 'x'.repeat(129) },
    { unexpected: 'value' },
  ]) {
    assert.throws(() => parseFactoryModel(model({ equipmentContext })), /Equipment organization/);
  }
  const ref = { system: 'ERP', id: 'A', scope: 'equipment' };
  for (const refs of [
    [{ ...ref, scope: 'other' }],
    [{ ...ref, system: '' }],
    [ref, ref],
    Array.from({ length: 21 }, (_, i) => ({ ...ref, id: String(i) })),
  ]) {
    assert.throws(() => validateExternalReferences(refs));
  }
  assert.deepEqual(readEquipmentContext('{malformed'), {});
  assert.deepEqual(readEquipmentContext({ equipmentContext: { site: [] } }), {});
});

test('organization filtering respects full ancestor paths, missing groups, and case-sensitive IDs', () => {
  const plantA = { site: 'Plant A', area: 'Machining', workCenter: 'Line 1' };
  const plantB = { site: 'Plant B', area: 'Machining', workCenter: 'Line 1' };
  const filter = { area: organizationPath(plantA, 'area') };
  assert.equal(matchesOrganization(plantA, filter), true);
  assert.equal(matchesOrganization(plantB, filter), false);
  assert.equal(matchesOrganization(undefined, filter), false);
  assert.equal(matchesOrganization(undefined, {}), true);
  assert.equal(matchesOrganization({ ...plantA, site: 'plant a' }, filter), false);
  const options = organizationOptions([plantA, plantB, plantA, undefined], 'area', {});
  assert.equal(options.length, 2);
  assert.deepEqual(
    options.map((item) => item.label),
    ['Plant A / Machining', 'Plant B / Machining'],
  );
  assert.equal(organizationOptions([plantA, plantB], 'workCenter', filter).length, 1);
});
