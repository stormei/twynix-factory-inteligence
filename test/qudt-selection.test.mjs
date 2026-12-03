import test from 'node:test';
import assert from 'node:assert/strict';
import { Units } from '@qudtlib/allunits';
import {
  COMMON_QUDT_UNITS,
  preferredQudtKind,
  resolveQudtUnit,
} from '../dist/app/factory/model/qudt-selection.js';
const units = Object.values(Units).map((unit) => ({
  iri: unit.iri,
  label: unit.labels.find((label) => label.languageTag === 'en')?.text ?? unit.iri,
  symbol: unit.symbol ?? unit.iri,
  kinds: unit.quantityKinds.map((kind) => ({ iri: kind.iri, label: kind.iri })),
}));
test('all 20 quick picks exist and have compatible preferred quantity kinds', () => {
  assert.equal(COMMON_QUDT_UNITS.length, 20);
  for (const [id, kind] of COMMON_QUDT_UNITS) {
    const unit = resolveQudtUnit(units, id);
    assert.ok(unit, id);
    assert.equal(preferredQudtKind(unit).iri, `http://qudt.org/vocab/quantitykind/${kind}`);
  }
});
test('typed symbols, labels, IDs and industrial aliases resolve canonical units', () => {
  for (const text of ['kW', 'KiloW', 'unit:KiloW', 'http://qudt.org/vocab/unit/KiloW', 'kilowatt'])
    assert.equal(resolveQudtUnit(units, text)?.iri, 'http://qudt.org/vocab/unit/KiloW');
  assert.equal(resolveQudtUnit(units, 'rpm')?.iri, 'http://qudt.org/vocab/unit/REV-PER-MIN');
  assert.equal(resolveQudtUnit(units, 'kWh')?.iri, 'http://qudt.org/vocab/unit/KiloW-HR');
  assert.equal(resolveQudtUnit(units, 'not-a-unit'), undefined);
});
test('ambiguous symbols do not silently choose a unit', () => {
  const a = { iri: 'urn:one', label: 'First', symbol: 'x', kinds: [] };
  assert.equal(resolveQudtUnit([a, { ...a, iri: 'urn:two', label: 'Second' }], 'x'), undefined);
});
test('preserve a compatible quantity kind and replace an incompatible one', () => {
  const unit = resolveQudtUnit(units, 'KiloW');
  assert.equal(
    preferredQudtKind(unit, 'http://qudt.org/vocab/quantitykind/ActivePower').iri,
    'http://qudt.org/vocab/quantitykind/ActivePower',
  );
  assert.equal(
    preferredQudtKind(unit, 'http://qudt.org/vocab/quantitykind/Temperature').iri,
    'http://qudt.org/vocab/quantitykind/Power',
  );
});


test('quantity kinds with equal source labels remain distinguishable without changing IDs', async () => {
  const { qudtKindDisplayLabel } = await import('../dist/app/factory/model/qudt-selection.js');
  const kinds = [
    { iri: 'http://qudt.org/vocab/quantitykind/RotationalFrequency', label: 'RotationalFrequency' },
    { iri: 'http://qudt.org/vocab/quantitykind/RotationalVelocity', label: 'RotationalFrequency' },
  ];
  assert.deepEqual(kinds.map(kind => qudtKindDisplayLabel(kind, kinds)), ['Rotational Frequency', 'Rotational Velocity']);
  assert.equal(qudtKindDisplayLabel(kinds[0], [kinds[0]]), 'RotationalFrequency');
  assert.equal(kinds[1].iri, 'http://qudt.org/vocab/quantitykind/RotationalVelocity');
});
