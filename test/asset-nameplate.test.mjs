import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseAssetNameplate,
  nameplateSubmodelDraft,
  validProductUri,
} from '../dist/app/factory/model/asset-nameplate.js';
import { parseFactoryModel } from '../dist/app/factory/model/factory-model-validator.js';
import { machineTemplateModel } from '../dist/app/factory/model/machine-template.js';
const model = (identity) => ({
  schemaVersion: 1,
  identity,
  telemetry: [],
  capabilities: {},
  presentation: { dashboards: [] },
});
test('nameplate survives structured ThingsBoard identity JSON roundtrip without duplicate physical identity', () => {
  const identity = {
    manufacturer: 'Example AS',
    model: 'Pump 500',
    serialNumber: 'SN-001',
    nameplate: {
      schemaVersion: 1,
      productUri: 'urn:example:pump:001',
      orderCode: 'P500',
      dateOfManufacture: '2024-02-29',
    },
  };
  const restored = parseFactoryModel({ ...model(identity), identity: JSON.stringify(identity) });
  assert.deepEqual(restored.identity, identity);
  assert.equal(restored.identity.nameplate.serialNumber, undefined);
});
test('legacy assets remain valid and asset-instance nameplate is not copied into commissioning templates', () => {
  assert.deepEqual(parseFactoryModel(model({})).identity, {});
  const result = machineTemplateModel(
    model({
      manufacturer: 'Example',
      nameplate: { schemaVersion: 1, productUri: 'urn:example:serial:1' },
      serialNumber: '1',
    }),
  );
  assert.equal(result.identity.nameplate, undefined);
  assert.equal(result.identity.serialNumber, undefined);
});
test('nameplate rejects invalid dates, versions, countries and QR credential payloads', () => {
  for (const extra of [
    { schemaVersion: 2 },
    { dateOfManufacture: '2024-02-30' },
    { dateOfManufacture: '2024-13-01' },
    { yearOfConstruction: '24' },
    { countryOfOrigin: 'Norway' },
    { productUri: 'javascript:alert(1)' },
    { productUri: 'https://user:secret@example.com/product' },
    { productUri: 'https://example.com/product?token=secret' },
    { productUri: 'https://example.com/#token' },
    { productType: 5 },
    { productType: 'a'.repeat(257) },
  ]) {
    assert.throws(() => parseAssetNameplate({ schemaVersion: 1, ...extra }));
  }
  assert.ok(validProductUri('https://example.com/products/001'));
  assert.ok(validProductUri('urn:example:products:001'));
  assert.ok(!validProductUri('relative/product'));
});
test('AAS draft uses published semantic IDs and shared manufacturer/designation/serial values', () => {
  const draft = nameplateSubmodelDraft('asset-123', {
    manufacturer: 'Maker',
    model: 'Product',
    serialNumber: '001',
    nameplate: { schemaVersion: 1, productUri: 'urn:example:product:1', orderCode: 'P001' },
  });
  assert.equal(draft.modelType, 'Submodel');
  assert.equal(
    draft.semanticId.keys[0].value,
    'https://admin-shell.io/idta/nameplate/3/0/Nameplate',
  );
  const fields = Object.fromEntries(draft.submodelElements.map((s) => [s.idShort, s]));
  assert.deepEqual(fields.ManufacturerName.value, [{ language: 'en', text: 'Maker' }]);
  assert.equal(fields.SerialNumber.value, '001');
  assert.equal(fields.URIOfTheProduct.valueType, 'xs:anyURI');
  assert.equal(fields.AddressInformation, undefined);
  assert.equal(fields.SerialNumber.semanticId.keys[0].value, '0112/2///61987#ABA951#009');
});
