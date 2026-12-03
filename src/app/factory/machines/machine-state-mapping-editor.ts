import { MachineStateMappingTable } from './machine-state-mapping-table';
import { MatButtonModule } from '@angular/material/button';
import { HttpErrorResponse } from '@angular/common/http';
import { DatePipe } from '@angular/common';
import {
  Component,
  DestroyRef,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import {
  ThingsBoardFactoryApi,
  type TelemetryKeyValue,
} from '../../core/api/thingsboard-factory-api.js';
import type { MachineState, TelemetryDataType } from '../model/factory-model.js';
import {
  machineStateTestOutputMatches,
  validateMachineStateMapping,
  type MachineStateMapping,
  type MachineStateMapRow,
} from '../model/machine-state-calculation.js';
import {
  TelemetrySourcePicker,
  type TelemetrySelection,
} from '../telemetry/telemetry-source-picker.js';

@Component({
  selector: 'factory-machine-state-mapping-editor',
  imports: [MatButtonModule, DatePipe, TelemetrySourcePicker, MachineStateMappingTable],
  templateUrl: './machine-state-mapping-editor.html',
  styleUrl: './machine-state-mapping-editor.scss',
})
export class MachineStateMappingEditor implements OnChanges {
  @Input() machineId = '';
  @Output() mappingChange = new EventEmitter<MachineStateMapping | null>();
  @Output() mappingTested = new EventEmitter<boolean>();

  private readonly api = inject(ThingsBoardFactoryApi);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly sourceId = signal('');
  protected readonly sourceKey = signal('');
  protected readonly sourceType = signal<'ASSET' | 'DEVICE'>('DEVICE');
  protected readonly dataType = signal<TelemetryDataType | null>(null);
  protected readonly sample = signal<TelemetryKeyValue | null>(null);
  protected readonly rows = signal<MachineStateMapRow[]>([]);
  protected readonly loadingSaved = signal(false);
  protected readonly loadError = signal('');
  protected readonly testing = signal(false);
  protected readonly testError = signal('');
  protected readonly testSuccess = signal(false);

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['machineId']) return;
    this.savedDraft = null;
    this.sourceId.set('');
    this.sourceKey.set('');
    this.sourceType.set('DEVICE');
    this.dataType.set(null);
    this.sample.set(null);
    this.rows.set([]);
    this.invalidateTest();
    this.loadError.set('');
    if (this.machineId) this.loadSavedMapping(this.machineId);
  }

  protected sourceSelected(selection: TelemetrySelection): void {
    this.loadError.set('');
    const type = selection.point ? this.inferType(selection.point.value) : null;
    if (selection.source.entityType === 'ENTITY_VIEW') {
      this.loadError.set('Use an asset or device for state normalization.');
      return;
    }
    this.sourceId.set(selection.source.id);
    this.sourceKey.set(selection.key ?? '');
    this.sourceType.set(selection.source.entityType);
    this.dataType.set(type);
    this.sample.set(selection.point ?? null);
    this.rows.set(selection.point && type ? [{ rawValue: selection.point.value, state: '' }] : []);
    this.invalidateTest();
    this.emitMapping();
  }

  protected sourceValueLoaded(selection: TelemetrySelection): void {
    this.sample.set(selection.point ?? null);
  }

  protected addRow(): void {
    this.loadError.set('');
    this.rows.update((rows) => [...rows, { rawValue: '', state: '' }]);
    this.invalidateTest();
    this.emitMapping();
  }

  protected clearRows(): void {
    this.loadError.set('');
    this.rows.set([]);
    this.invalidateTest();
    this.emitMapping();
  }

  protected removeRow(index: number): void {
    this.loadError.set('');
    this.rows.update((rows) => rows.filter((_, rowIndex) => rowIndex !== index));
    this.invalidateTest();
    this.emitMapping();
  }

  protected updateRawValue(index: number, event: Event): void {
    this.loadError.set('');
    const rawValue = (event.target as HTMLInputElement).value;
    this.rows.update((rows) =>
      rows.map((row, rowIndex) => (rowIndex === index ? { ...row, rawValue } : row)),
    );
    this.invalidateTest();
    this.emitMapping();
  }

  protected updateState(index: number, event: Event): void {
    this.loadError.set('');
    const state = (event.target as HTMLSelectElement).value as MachineState | '';
    this.rows.update((rows) =>
      rows.map((row, rowIndex) => (rowIndex === index ? { ...row, state } : row)),
    );
    this.invalidateTest();
    this.emitMapping();
  }

  canTest(): boolean {
    return (
      !this.testing() && !this.loadingSaved() && !!this.currentMapping() && this.rows().length > 0
    );
  }

  hasTestError(): boolean {
    return !!this.testError();
  }

  isTesting(): boolean {
    return this.testing();
  }

  validationMessage(): string {
    if (this.loadingSaved()) return 'Loading saved mapping…';
    if (this.testing()) return 'Testing in ThingsBoard…';
    if (this.testError()) return this.testError();
    if (this.testSuccess())
      return this.hasUnsavedChanges()
        ? 'Changes tested · ready to save'
        : 'Saved mapping · test passed';
    if (this.savedDraft !== null && !this.hasUnsavedChanges()) return 'Saved mapping · no changes';
    return 'Unsaved mapping · test before saving';
  }

  testMapping(): void {
    const mapping = this.currentMapping();
    if (!mapping || this.testing()) return;
    const validation = validateMachineStateMapping(mapping);
    if (validation) {
      this.testError.set(validation);
      return;
    }
    const testedDraft = this.draftSnapshot();
    this.testing.set(true);
    this.testError.set('');
    this.testSuccess.set(false);
    this.api
      .testMachineStateMapping(mapping)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.testing.set(false)),
      )
      .subscribe({
        next: (results) => {
          if (testedDraft !== this.draftSnapshot()) return;
          const valid =
            results.length === mapping.mappings.length &&
            results.every((result, index) =>
              machineStateTestOutputMatches(result, mapping.mappings[index]?.state),
            );
          if (!valid) {
            this.testError.set(
              'ThingsBoard returned a different state than the mapping. Review the values and test again.',
            );
            return;
          }
          this.testSuccess.set(true);
          this.emitMapping();
          this.mappingTested.emit(true);
        },
        error: (error: unknown) => {
          if (testedDraft === this.draftSnapshot()) this.testError.set(this.errorMessage(error));
        },
      });
  }

  protected retrySavedMapping(): void {
    if (this.machineId && !this.loadingSaved() && !this.hasUnsavedChanges())
      this.loadSavedMapping(this.machineId);
  }

  private loadSavedMapping(machineId: string): void {
    this.loadingSaved.set(true);
    this.loadError.set('');
    this.savedDraft = null;
    this.api
      .loadMachineStateMapping(machineId)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingSaved.set(false)),
      )
      .subscribe({
        next: (saved) => {
          if (!saved) return;
          this.loadError.set(saved.warning ?? '');
          this.sourceId.set(saved.mapping.source.entityId);
          this.sourceKey.set(saved.mapping.source.key);
          this.sourceType.set(saved.mapping.source.entityType);
          this.dataType.set(saved.mapping.source.dataType);
          this.sample.set(null);
          this.rows.set(saved.mapping.mappings);
          this.markSaved();
          this.invalidateTest();
          this.emitMapping();
        },
        error: (error: unknown) => this.loadError.set(this.errorMessage(error)),
      });
  }

  private savedDraft: string | null = null;

  private draftSnapshot(): string {
    return JSON.stringify([
      this.sourceId(),
      this.sourceKey(),
      this.sourceType(),
      this.dataType(),
      this.rows(),
    ]);
  }

  hasUnsavedChanges(): boolean {
    if (this.savedDraft === null)
      return !!this.sourceKey() || this.rows().some((row) => !!row.rawValue || !!row.state);
    return this.draftSnapshot() !== this.savedDraft;
  }

  markSaved(): void {
    this.savedDraft = this.draftSnapshot();
  }

  private currentMapping(): MachineStateMapping | null {
    const dataType = this.dataType();
    if (!dataType || !this.sourceId() || !this.sourceKey()) return null;
    return {
      source: {
        entityId: this.sourceId(),
        entityType: this.sourceType(),
        key: this.sourceKey(),
        dataType,
      },
      mappings: this.rows(),
    };
  }

  private emitMapping(): void {
    this.mappingChange.emit(this.currentMapping());
  }

  private invalidateTest(): void {
    this.testSuccess.set(false);
    this.testError.set('');
    this.mappingTested.emit(false);
  }

  private inferType(value: string): TelemetryDataType | null {
    if (value === 'true' || value === 'false') return 'boolean';
    if (value.trim() !== '' && Number.isFinite(Number(value)))
      return Number.isInteger(Number(value)) ? 'integer' : 'number';
    return value !== '' ? 'string' : null;
  }

  private errorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 0) return 'ThingsBoard could not be reached through TwynIX.';
      if (error.status === 401) return 'Session expired. Sign in again.';
      if (error.status === 403)
        return 'Calculated-field testing or save was denied. Check the signed-in ThingsBoard user and TwynIX policy.';
      return `ThingsBoard request failed (HTTP ${error.status}).`;
    }
    return error instanceof Error ? error.message : 'Could not load the state calculation.';
  }
}
