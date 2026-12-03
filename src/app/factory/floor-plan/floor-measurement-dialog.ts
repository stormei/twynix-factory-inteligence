import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { firstValueFrom, timeout } from 'rxjs';
import { ThingsBoardFactoryApi } from '../../core/api/thingsboard-factory-api';
import type { MachineOverviewValue } from '../../core/realtime/thingsboard-entity-data';
import type { TelemetryDefinition } from '../model/factory-model';
@Component({
  imports: [FormsModule, MatDialogModule, MatButtonModule],
  template: `
    <h2 mat-dialog-title>Add measurement widget</h2>
    <mat-dialog-content>
      <label class="twx-field"
        >Widget<select class="twx-input" [(ngModel)]="kind">
          <option value="value">Value</option>
          <option value="gauge">Dial gauge</option>
          <option value="ringGauge">Ring gauge</option>
          <option value="linearGauge">Linear gauge</option>
          <option value="trend">Trend</option>
        </select></label
      >
      <label class="twx-field"
        >Asset<select class="twx-input" [ngModel]="machineId()" (ngModelChange)="choose($event)">
          <option value="">Choose asset</option>
          @for (m of data; track m.id) {
            <option [value]="m.id">{{ m.label || m.name }}</option>
          }
        </select></label
      >
      <label class="twx-field"
        >Measurement<select class="twx-input" [(ngModel)]="signalId" [disabled]="loading()">
          <option value="">{{ loading() ? 'Loading…' : 'Choose measurement' }}</option>
          @for (d of definitions(); track d.id) {
            @if (kind === 'value' || d.dataType === 'number' || d.dataType === 'integer') {
              <option [value]="d.id">{{ d.name }}</option>
            }
          }
        </select></label
      >
      @if (error()) {
        <p role="alert">{{ error() }}</p>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end"
      ><button mat-button mat-dialog-close>Cancel</button>
      <button mat-flat-button [disabled]="!valid()" (click)="select()">Add widget</button>
    </mat-dialog-actions>
  `,
  styles: [
    `
      mat-dialog-content {
        display: grid;
        gap: 16px;
        min-width: 280px;
      }
      p {
        color: var(--tx-text-danger);
        font-size: 13px;
      }
    `,
  ],
})
export class FloorMeasurementDialog {
  readonly data = inject<MachineOverviewValue[]>(MAT_DIALOG_DATA);
  private readonly api = inject(ThingsBoardFactoryApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialog = inject(MatDialogRef<FloorMeasurementDialog>);
  readonly machineId = signal('');
  readonly definitions = signal<TelemetryDefinition[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');
  kind = 'value';
  signalId = '';
  async choose(id: string) {
    this.machineId.set(id);
    this.signalId = '';
    this.definitions.set([]);
    this.error.set('');
    if (!id) return;
    this.loading.set(true);
    try {
      const machine = await firstValueFrom(
        this.api.loadMachine(id).pipe(timeout(15000), takeUntilDestroyed(this.destroyRef)),
      );
      if (this.machineId() !== id) return;
      const managed = [
        machine.model.capabilities.stateMonitoring?.signal,
        machine.model.capabilities.activityMonitoring?.active,
      ];
      this.definitions.set(machine.model.telemetry.filter((d) => !managed.includes(d.id)));
      if (!this.definitions().length) this.error.set('No measurements configured on this asset.');
    } catch {
      if (this.machineId() === id)
        this.error.set('Could not load measurements. Select the asset to retry.');
    } finally {
      if (this.machineId() === id) this.loading.set(false);
    }
  }
  valid() {
    const d = this.definitions().find((d) => d.id === this.signalId);
    return (
      !this.loading() &&
      !!d &&
      (this.kind === 'value' || ['number', 'integer'].includes(d.dataType))
    );
  }
  select() {
    if (this.valid())
      this.dialog.close({ kind: this.kind, machineId: this.machineId(), signalId: this.signalId });
  }
}
