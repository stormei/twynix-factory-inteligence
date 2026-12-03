import { Component, computed, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { PickerSearch } from '../../shared/ui/picker-search';
import { QudtUnitSymbol } from '../../shared/qudt/qudt-unit-symbol';
import type { TelemetryDefinition } from '../model/factory-model';
@Component({
  selector: 'factory-trend-measurement-picker',
  imports: [MatDialogModule, MatButtonModule, PickerSearch, QudtUnitSymbol],
  template: `
    <h2 mat-dialog-title>
      Measurements <small>{{ selected().length }} / 3</small>
    </h2>
    <mat-dialog-content>
      <twx-picker-search
        label="Find measurement"
        placeholder="Find measurement"
        [value]="query()"
        (valueChange)="query.set($event)"
      />
      <div class="rows">
        @for (item of matches(); track item.id) {
          <label
            ><input
              type="checkbox"
              [checked]="selected().includes(item.id)"
              [disabled]="selected().length >= 3 && !selected().includes(item.id)"
              (change)="toggle(item.id)"
            /><span>{{ item.name }}</span
            ><small>{{ item.quantity?.unit | qudtUnitSymbol }}</small></label
          >
        } @empty {
          <p>No matching registered measurements</p>
        }
      </div>
    </mat-dialog-content>
    <mat-dialog-actions align="end"
      ><button mat-button mat-dialog-close>Cancel</button
      ><button mat-flat-button (click)="ref.close(selected())">Apply</button></mat-dialog-actions
    >
  `,
  styles: `
    small {
      color: var(--tx-text-muted);
      font-size: 12px;
      margin-left: auto;
    }
    h2 small {
      float: right;
    }
    .rows {
      display: grid;
      margin-top: 16px;
      min-height: 140px;
      align-content: start;
    }
    label {
      display: flex;
      gap: 12px;
      align-items: center;
      padding: 14px 2px;
      border-bottom: 1px solid var(--tx-border-subtle);
      cursor: pointer;
    }
    span {
      overflow-wrap: anywhere;
    }
  `,
})
export class TrendMeasurementPicker {
  readonly data = inject<{ measurements: TelemetryDefinition[]; selected: string[] }>(
    MAT_DIALOG_DATA,
  );
  readonly ref = inject(MatDialogRef<TrendMeasurementPicker, string[]>);
  readonly query = signal('');
  readonly selected = signal([...this.data.selected]);
  readonly matches = computed(() =>
    this.data.measurements.filter((item) =>
      item.name.toLowerCase().includes(this.query().trim().toLowerCase()),
    ),
  );
  toggle(id: string) {
    this.selected.update((ids) =>
      ids.includes(id) ? ids.filter((value) => value !== id) : ids.length < 3 ? [...ids, id] : ids,
    );
  }
}
