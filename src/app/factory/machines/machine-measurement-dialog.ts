import { MEASUREMENT_PRESETS } from '../model/monitoring-profile.js';
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import type { TelemetryDataType, TelemetryDefinition } from '../model/factory-model.js';
import {
  TelemetrySourcePicker,
  type TelemetrySelection,
} from '../telemetry/telemetry-source-picker.js';

export interface NewMachineMeasurement {
  selection: TelemetrySelection;
  name: string;
  dataType: TelemetryDataType;
  historize: boolean;
  metadata?: Pick<TelemetryDefinition, 'quantity' | 'range' | 'decimals'>;
}

@Component({
  selector: 'factory-machine-measurement-dialog',
  imports: [ReactiveFormsModule, MatButtonModule, MatDialogModule, TelemetrySourcePicker],
  styleUrl: './machine-editor-dialog.scss',
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <header class="dialog-heading">
        <h2 mat-dialog-title id="measurement-dialog-title">Add measurement</h2>
        <button class="close-dialog" mat-dialog-close type="button" aria-label="Close dialog">
          <i class="fa-solid fa-xmark" aria-hidden="true"></i>
        </button>
      </header>
      <mat-dialog-content>
        <factory-telemetry-source-picker
          [includeEntityViews]="true"
          mode="browser"
          (selectionChange)="selectSignal($event)"
        />
        @if (selection()?.key) {
          <div class="binding-summary">
            <strong>{{ selection()?.source?.label || selection()?.source?.name }}</strong
            ><code>{{ selection()?.key }}</code>
          </div>
          <div class="measurement-settings">
            <label class="twx-field"
              ><span>Measurement preset</span>
              <select
                class="twx-input"
                [value]="presetId()"
                (change)="applyPreset($any($event.target).value)"
              >
                @for (preset of presets; track preset.id) {
                  <option [value]="preset.id">
                    {{ preset.name }}{{ preset.unitLabel ? ' · ' + preset.unitLabel : '' }}
                  </option>
                }
              </select>
            </label>
            <label class="twx-field"
              ><span>Name</span
              ><input
                class="twx-input"
                formControlName="name"
                maxlength="128"
                [attr.aria-invalid]="form.controls.name.touched && form.controls.name.invalid"
            /></label>
            <label class="twx-field"
              ><span>Data type</span
              ><select class="twx-input" formControlName="dataType">
                <option value="number">Number</option>
                <option value="integer">Integer</option>
                <option value="boolean">Boolean</option>
                <option value="string">Text</option>
              </select></label
            >
            <label class="option"
              ><input type="checkbox" formControlName="historize" /><span
                >Historize signal</span
              ></label
            >
          </div>
        }
        @if (preset().unitLabel) {
          <label class="option"
            ><input
              type="checkbox"
              [checked]="unitConfirmed()"
              (change)="unitConfirmed.set($any($event.target).checked)"
            />
            Source already reports {{ preset().unitLabel }} (no conversion)
          </label>
        }
        @if (error()) {
          <p class="field-error" role="alert">{{ error() }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end"
        ><button mat-button type="button" mat-dialog-close>Cancel</button
        ><button
          mat-flat-button
          class="twx-button twx-button--primary"
          type="submit"
          [disabled]="!selection()?.key"
        >
          Add measurement
        </button></mat-dialog-actions
      >
    </form>
  `,
})
export class MachineMeasurementDialog {
  private readonly data = inject<{ existing: TelemetryDefinition[]; machineId: string }>(
    MAT_DIALOG_DATA,
  );
  private readonly dialog = inject(MatDialogRef<MachineMeasurementDialog, NewMachineMeasurement>);
  protected readonly selection = signal<TelemetrySelection | null>(null);
  protected readonly error = signal('');
  protected readonly presets = MEASUREMENT_PRESETS;
  protected readonly presetId = signal('custom');
  protected readonly preset = computed(() =>
    MEASUREMENT_PRESETS.find((item) => item.id === this.presetId())!,
  );
  protected readonly unitConfirmed = signal(false);
  protected applyPreset(id: string): void {
    const preset = MEASUREMENT_PRESETS.find((item) => item.id === id);
    if (!preset) return;
    this.presetId.set(id);
    this.unitConfirmed.set(false);
    if (id !== 'custom') this.form.controls.name.setValue(preset.name);
  }
  readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(128)],
    }),
    dataType: new FormControl<TelemetryDataType>('number', { nonNullable: true }),
    historize: new FormControl(true, { nonNullable: true }),
  });
  protected selectSignal(selection: TelemetrySelection): void {
    const previous = this.selection();
    const changed = previous?.key !== selection.key || previous?.source.id !== selection.source.id;
    this.selection.set(selection);
    if (changed) {
      this.error.set('');
      this.unitConfirmed.set(false);
    }
    if (!selection.key) return;
    if (changed) {
      this.form.controls.name.reset(
        this.presetId() === 'custom'
          ? selection.key.split('.').at(-1) || selection.key
          : this.preset().name,
      );
      this.form.controls.dataType.reset('number');
    }
    if (!this.form.controls.dataType.dirty && selection.point) {
      const value = selection.point.value;
      this.form.controls.dataType.setValue(
        value === 'true' || value === 'false'
          ? 'boolean'
          : value.trim() !== '' && Number.isFinite(Number(value))
            ? Number.isInteger(Number(value))
              ? 'integer'
              : 'number'
            : 'string',
      );
    }
  }
  protected submit(): void {
    const selection = this.selection();
    this.form.markAllAsTouched();
    if (!selection?.key) return;
    if (this.form.invalid || !this.form.controls.name.value.trim()) {
      this.error.set('Enter a measurement name.');
      return;
    }
    if (
      this.data.existing.some(
        (item) =>
          (item.entityId ?? this.data.machineId) === selection.source.id &&
          item.key === selection.key,
      )
    ) {
      this.error.set('This signal is already configured on the asset.');
      return;
    }
    const value = this.form.getRawValue();
    const preset = this.preset();
    if (
      preset.quantity &&
      (!['number', 'integer'].includes(value.dataType) || !this.unitConfirmed())
    ) {
      this.error.set(
        'Choose numeric telemetry and confirm its source unit, or use Custom measurement.',
      );
      return;
    }
    this.dialog.close({
      ...value,
      name: value.name.trim(),
      selection,
      ...(preset.quantity
        ? {
            metadata: {
              quantity: { ...preset.quantity },
              ...(preset.range ? { range: { ...preset.range } } : {}),
              ...(preset.decimals !== undefined ? { decimals: preset.decimals } : {}),
            },
          }
        : {}),
    });
  }
}
