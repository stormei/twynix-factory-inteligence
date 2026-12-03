import { Component, computed, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { QudtCatalog } from './qudt-catalog.js';
import { preferredQudtKind, type QudtUnit } from '../../factory/model/qudt-selection.js';
import type { TelemetryQuantity } from '../../factory/model/factory-model.js';
@Component({
  selector: 'factory-qudt-unit-dialog',
  imports: [MatDialogModule, MatButtonModule],
  templateUrl: './qudt-unit-dialog.html',
  styleUrl: './qudt-unit-dialog.scss',
})
export class QudtUnitDialog {
  protected readonly catalog = inject(QudtCatalog);
  private readonly dialog = inject(MatDialogRef<QudtUnitDialog, TelemetryQuantity>);
  private readonly current = inject<TelemetryQuantity | null>(MAT_DIALOG_DATA);
  protected readonly search = signal('');
  protected readonly kindFilter = signal('');
  protected readonly selected = signal<QudtUnit | null>(null);
  protected readonly selectedKind = signal('');
  protected readonly results = computed(() => {
    const query = this.search().trim().toLowerCase();
    const kind = this.kindFilter();
    const units = !query && !kind ? this.catalog.common() : this.catalog.units();
    return units.filter(
      (unit) =>
        (!kind || unit.kinds.some((item) => item.iri === kind)) &&
        (!query ||
          `${unit.label} ${unit.symbol} ${unit.iri} ${unit.kinds.map((item) => item.label).join(' ')}`
            .toLowerCase()
            .includes(query)),
    );
  });
  constructor() {
    void this.catalog.load().then(() => {
      const unit = this.catalog.units().find((item) => item.iri === this.current?.unit);
      if (unit) this.choose(unit);
    });
  }
  protected choose(unit: QudtUnit): void {
    this.selected.set(unit);
    this.selectedKind.set(
      unit.kinds.find((kind) => kind.iri === this.kindFilter())?.iri ??
        preferredQudtKind(unit, this.current?.kind)?.iri ??
        '',
    );
  }
  protected select(): void {
    const unit = this.selected();
    if (!unit?.kinds.some((kind) => kind.iri === this.selectedKind())) return;
    this.dialog.close({ unit: unit.iri, kind: this.selectedKind() });
  }
}
