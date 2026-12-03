import { QudtCatalog } from '../../shared/qudt/qudt-catalog';
import { Component, inject, signal } from '@angular/core';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { MeasurementAlarmsApi } from '../../core/api/measurement-alarms';
import { validateMeasurementAlarm, type MeasurementAlarm } from '../model/measurement-alarm';
import { UnsavedChangesDialog } from '../../shared/ui/unsaved-changes-dialog';
import { OperationNotifications } from '../../shared/ui/operation-snackbar';
@Component({
  selector: 'factory-measurement-alarm-dialog',
  imports: [MatDialogModule, MatButtonModule, MatInputModule, ReactiveFormsModule],
  template: `<h2 mat-dialog-title>Measurement alarm</h2>
    <mat-dialog-content>
      <p class="source">
        {{ data.name }}
        @if (data.unit) {
          · {{ catalog.symbol(data.unit) }}
        }
        · evaluated by ThingsBoard
      </p>
      @if (loading()) {
        <p role="status">Loading saved rule…</p>
      }
      @if (error()) {
        <p class="failure" role="alert">{{ error() }}</p>
      }
      @if (!loading() && ready()) {
        <form [formGroup]="form" id="alarm-form" (ngSubmit)="save()" novalidate>
          <div class="field-grid">
            <label class="twx-field"
              ><span>Trigger</span
              ><select class="twx-input" matNativeControl formControlName="direction">
                <option value="above">Above</option>
                <option value="below">Below</option>
              </select></label
            >
            <label class="twx-field"
              ><span>Alarm threshold *</span
              ><input
                class="twx-input"
                matInput
                type="number"
                step="any"
                required
                formControlName="threshold"
            /></label>
            <label class="twx-field"
              ><span>Clear at *</span
              ><input
                class="twx-input"
                matInput
                type="number"
                step="any"
                required
                formControlName="clearAt"
            /></label>
            <label class="twx-field"
              ><span>Delay (seconds)</span
              ><input
                class="twx-input"
                matInput
                type="number"
                min="0"
                max="3600"
                step="1"
                formControlName="delaySeconds"
            /></label>
            <label class="twx-field"
              ><span>Severity</span
              ><select class="twx-input" matNativeControl formControlName="severity">
                <option>WARNING</option>
                <option>MINOR</option>
                <option>MAJOR</option>
                <option>CRITICAL</option>
              </select></label
            >
          </div>
          <p class="source">
            Uses the source unit. Missing values have no default. Clearing does not acknowledge an
            alarm.
          </p>
        </form>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end"
      ><button mat-button type="button" [disabled]="busy()" (click)="close()">Cancel</button>
      @if (!ready() && !loading()) {
        <button mat-stroked-button type="button" (click)="load()">Retry</button>
      }
      <button
        mat-flat-button
        type="submit"
        form="alarm-form"
        [disabled]="!ready() || busy() || !form.dirty"
      >
        {{ busy() ? 'Saving…' : 'Save alarm' }}
      </button></mat-dialog-actions
    >`,
  styles: `
    .field-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
    }
    .source {
      font-size: 12px;
      color: var(--tx-text-muted);
    }
    .failure {
      color: var(--tx-state-fault-text);
    }
    @media (max-width: 500px) {
      .field-grid {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class MeasurementAlarmDialog {
  readonly data = inject<{ assetId: string; measurementId: string; name: string; unit?: string }>(
    MAT_DIALOG_DATA,
  );
  protected readonly catalog = inject(QudtCatalog);
  private readonly api = inject(MeasurementAlarmsApi);
  private readonly ref = inject(MatDialogRef<MeasurementAlarmDialog>);
  private readonly dialogs = inject(MatDialog);
  private readonly notice = inject(OperationNotifications);
  readonly loading = signal(false);
  readonly busy = signal(false);
  readonly ready = signal(false);
  readonly error = signal('');
  private expected: Awaited<ReturnType<MeasurementAlarmsApi['list']>>[number] | null = null;
  readonly form = new FormGroup({
    direction: new FormControl<'above' | 'below'>('above', { nonNullable: true }),
    threshold: new FormControl<number | null>(null),
    clearAt: new FormControl<number | null>(null),
    delaySeconds: new FormControl(0, { nonNullable: true }),
    severity: new FormControl<MeasurementAlarm['severity']>('WARNING', { nonNullable: true }),
  });
  constructor() {
    void this.catalog.load().catch(() => undefined);
    this.ref.disableClose = true;
    this.ref.backdropClick().subscribe(() => void this.close());
    this.ref.keydownEvents().subscribe((e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        void this.close();
      }
    });
    void this.load();
  }
  async load() {
    this.loading.set(true);
    this.ready.set(false);
    this.error.set('');
    try {
      const rows = (await this.api.list(this.data.assetId)).filter(
        (r) => r.additionalInfo?.factoryMeasurementAlarm?.measurementId === this.data.measurementId,
      );
      if (rows.length > 1) throw new Error('Duplicate rules found. Review them in ThingsBoard.');
      this.expected = rows[0] ?? null;
      const a = this.expected?.additionalInfo?.factoryMeasurementAlarm;
      if (a) {
        validateMeasurementAlarm(a);
        this.form.patchValue(a);
      }
      this.form.markAsPristine();
      this.ready.set(true);
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'Could not load the rule.');
    } finally {
      this.loading.set(false);
    }
  }
  async save() {
    if (this.busy()) return;
    this.error.set('');
    const v = this.form.getRawValue();
    try {
      if (v.threshold === null || v.clearAt === null)
        throw new Error('Enter alarm and clearing thresholds.');
      const a: MeasurementAlarm = {
        schemaVersion: 1,
        measurementId: this.data.measurementId,
        ...v,
        threshold: v.threshold,
        clearAt: v.clearAt,
      };
      validateMeasurementAlarm(a);
      this.busy.set(true);
      this.form.disable({ emitEvent: false });
      await this.api.save(this.data.assetId, a, this.expected);
      this.notice.success('Alarm rule saved and verified.');
      this.ref.close(true);
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'Could not save the alarm rule.');
    } finally {
      this.form.enable({ emitEvent: false });
      this.busy.set(false);
    }
  }
  async close() {
    if (this.busy()) return;
    if (
      this.form.dirty &&
      (await firstValueFrom(
        this.dialogs.open(UnsavedChangesDialog, { width: '420px' }).afterClosed(),
      )) !== true
    )
      return;
    this.ref.close();
  }
}
