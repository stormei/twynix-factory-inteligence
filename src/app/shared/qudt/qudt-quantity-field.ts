import {
  Component,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { MatAutocompleteModule, MatAutocompleteTrigger } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { QudtCatalog } from './qudt-catalog.js';
import { QudtUnitDialog } from './qudt-unit-dialog.js';
import {
  preferredQudtKind,
  resolveQudtUnit,
  type QudtUnit,
} from '../../factory/model/qudt-selection.js';
import type { TelemetryQuantity } from '../../factory/model/factory-model.js';
@Component({
  selector: 'factory-qudt-quantity-field',
  imports: [MatAutocompleteModule, MatButtonModule],
  templateUrl: './qudt-quantity-field.html',
  styleUrl: './qudt-quantity-field.scss',
})
export class QudtQuantityField implements OnChanges {
  @Input() contextId = '';
  @Input() quantity: TelemetryQuantity | undefined;
  @Input() disabled = false;
  @Output() quantityChange = new EventEmitter<TelemetryQuantity | undefined>();
  @Output() validityChange = new EventEmitter<boolean>();
  protected readonly catalog = inject(QudtCatalog);
  protected readonly displayUnit = (value: string): string => this.catalog.symbol(value);
  private readonly autocomplete = viewChild(MatAutocompleteTrigger);
  private readonly dialog = inject(MatDialog);
  protected readonly text = signal('');
  protected readonly error = signal('');
  private readonly currentQuantity = signal<TelemetryQuantity | undefined>(undefined);
  protected readonly unit = computed(() =>
    this.catalog.units().find((item) => item.iri === this.currentQuantity()?.unit),
  );
  protected readonly suggestions = computed(() => {
    const query = this.text().trim().toLowerCase();
    if (!query || query === this.unit()?.symbol.toLowerCase()) return this.catalog.common();
    const common = this.catalog.common();
    return [
      ...common,
      ...this.catalog.units().filter((unit) => !common.some((item) => item.iri === unit.iri)),
    ]
      .filter((unit) => `${unit.label} ${unit.symbol} ${unit.iri}`.toLowerCase().includes(query))
      .slice(0, 20);
  });
  ngOnChanges(): void {
    this.resetDraft();
  }
  resetDraft(): void {
    this.currentQuantity.set(this.quantity);
    this.text.set(this.quantity?.unit ? this.catalog.symbol(this.quantity.unit) : '');
    this.error.set('');
    this.validityChange.emit(true);
    void this.catalog
      .load()
      .then(() =>
        this.text.set(this.quantity?.unit ? this.catalog.symbol(this.quantity.unit) : ''),
      );
  }
  protected type(text: string): void {
    this.text.set(text);
    this.error.set('');
    this.validityChange.emit(false);
  }
  protected resolve(): void {
    if (this.disabled) return;
    const text = this.text().trim();
    if (!text) {
      this.clear();
      return;
    }
    if (text === this.quantity?.unit || text === this.catalog.symbol(this.quantity?.unit)) {
      this.validityChange.emit(true);
      return;
    }
    const unit = resolveQudtUnit(this.catalog.units(), text);
    if (unit) this.apply(unit);
    else {
      this.error.set('Choose a matching QUDT unit.');
      this.validityChange.emit(false);
    }
  }
  protected choose(iri: string): void {
    const unit = this.catalog.units().find((item) => item.iri === iri);
    if (unit) this.apply(unit);
  }
  private apply(unit: QudtUnit): void {
    this.autocomplete()?.closePanel();
    const kind = preferredQudtKind(unit, this.quantity?.kind);
    if (!kind) return;
    this.error.set('');
    this.text.set(unit.symbol);
    this.validityChange.emit(true);
    this.quantityChange.emit({ unit: unit.iri, kind: kind.iri });
  }
  protected chooseKind(kind: string): void {
    if (!this.unit()?.kinds.some((item) => item.iri === kind) || !this.quantity) return;
    this.quantityChange.emit({ ...this.quantity, kind });
  }
  protected clear(): void {
    this.text.set('');
    this.error.set('');
    this.validityChange.emit(true);
    this.quantityChange.emit(undefined);
  }
  protected browse(): void {
    this.dialog
      .open<QudtUnitDialog, TelemetryQuantity | null, TelemetryQuantity>(QudtUnitDialog, {
        data: this.quantity ?? null,
        width: '980px',
        maxWidth: 'calc(100vw - 32px)',
        maxHeight: 'calc(100vh - 32px)',
        ariaLabelledBy: 'qudt-dialog-title',
        autoFocus: 'first-tabbable',
        restoreFocus: true,
      })
      .afterClosed()
      .subscribe((selection) => {
        if (!selection) return;
        this.error.set('');
        this.text.set(this.catalog.symbol(selection.unit));
        this.validityChange.emit(true);
        this.quantityChange.emit(selection);
      });
  }
}
