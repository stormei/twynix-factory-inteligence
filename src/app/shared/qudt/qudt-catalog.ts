import { Injectable, signal } from '@angular/core';
import {
  COMMON_QUDT_UNITS,
  localQudtId,
  qudtKindDisplayLabel,
  type QudtKind,
  type QudtUnit,
} from '../../factory/model/qudt-selection.js';
@Injectable({ providedIn: 'root' })
export class QudtCatalog {
  readonly units = signal<QudtUnit[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');
  private pending: Promise<void> | undefined;
  load(): Promise<void> {
    if (this.units().length) return Promise.resolve();
    if (this.pending) return this.pending;
    this.loading.set(true);
    this.error.set('');
    this.pending = import('@qudtlib/allunits')
      .then(({ Units }) => {
        const label = (item: { iri: string; labels: { text: string; languageTag: string }[] }) =>
          item.labels.find((value) => value.languageTag === 'en')?.text ?? localQudtId(item.iri);
        this.units.set(
          Object.values(Units)
            .filter(
              (unit) =>
                unit.quantityKinds.length && unit.iri.startsWith('http://qudt.org/vocab/unit/'),
            )
            .map((unit) => ({
              iri: unit.iri,
              label: label(unit),
              symbol: unit.symbol ?? localQudtId(unit.iri),
              kinds: (() => {
                const kinds = unit.quantityKinds.map((kind) => ({
                  iri: kind.iri,
                  label: label(kind),
                }));
                return kinds
                  .map((kind) => ({ ...kind, label: qudtKindDisplayLabel(kind, kinds) }))
                  .sort((a, b) => a.label.localeCompare(b.label));
              })(),
            }))
            .sort((a, b) => a.label.localeCompare(b.label)),
        );
      })
      .catch(() => {
        this.error.set('Could not load the unit catalogue. Try again.');
      })
      .finally(() => {
        this.loading.set(false);
        this.pending = undefined;
      });
    return this.pending;
  }
  common(): QudtUnit[] {
    return COMMON_QUDT_UNITS.flatMap(([id]) =>
      this.units().filter((unit) => localQudtId(unit.iri) === id),
    );
  }
  kinds(): QudtKind[] {
    const kinds = [
      ...new Map(
        this.units()
          .flatMap((unit) => unit.kinds)
          .map((kind) => [kind.iri, kind]),
      ).values(),
    ];
    return kinds
      .map((kind) => ({ ...kind, label: qudtKindDisplayLabel(kind, kinds) }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }
  symbol(iri: string | undefined): string {
    if (!iri) return '';
    if (!iri.startsWith('http://qudt.org/vocab/unit/')) return iri;
    // Symbol lookups also run during template rendering; defer signal writes.
    if (!this.units().length && !this.pending) queueMicrotask(() => void this.load());
    return this.units().find((unit) => unit.iri === iri)?.symbol ?? localQudtId(iri);
  }
}
