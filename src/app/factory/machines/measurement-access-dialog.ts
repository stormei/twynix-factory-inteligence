import { Component, DestroyRef, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { DatePipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { firstValueFrom, timeout } from 'rxjs';
import { FactoryAsset } from '../model/factory-model';
import {
  ThingsBoardFactoryApi,
  MachineMeasurementReading,
} from '../../core/api/thingsboard-factory-api';
import { AuthSession } from '../../core/auth/auth-session';
@Component({
  selector: 'factory-measurement-access',
  imports: [MatDialogModule, MatButtonModule, DatePipe],
  template: `<h2 mat-dialog-title>Measurement access</h2>
    <mat-dialog-content>
      <p class="scope">Checked as {{ auth.username() }}</p>
      @if (error()) {
        <p role="alert">{{ error() }}</p>
      }
      @if (busy()) {
        <p role="status">Checking configured measurements…</p>
      }
      <div class="rows">
        @for (r of readings(); track r.signal.id) {
          <div>
            <strong>{{ r.signal.name }}</strong
            ><span [class.denied]="r.error">{{
              r.error || (r.point ? 'Readable' : 'Readable · no latest value')
            }}</span>
            @if (r.point) {
              <small>Updated {{ r.point.timestamp | date: 'medium' }}</small>
            }
          </div>
        } @empty {
          @if (!busy()) {
            <p>No additional measurements configured.</p>
          }
        }
      </div>
      @if (auth.canConfigure()) {
        <details>
          <summary>Source access plan</summary>
          <p>
            For shared devices, bind measurements through ThingsBoard Entity Views restricted to the
            required keys. Grant native access to those views rather than the entire source device.
          </p>
          <button mat-button (click)="exportPlan()">Export key access plan</button>
        </details>
      }</mat-dialog-content
    ><mat-dialog-actions align="end"
      ><button mat-button (click)="load()" [disabled]="busy()">Recheck</button
      ><button mat-button mat-dialog-close>Close</button></mat-dialog-actions
    >`,
  styles: `
    .scope,
    small {
      color: var(--tx-text-muted);
      font-size: 12px;
    }
    .rows {
      display: grid;
      gap: 12px;
      min-width: min(480px, 65vw);
    }
    .rows > div {
      display: grid;
      gap: 5px;
      padding: 12px;
      border-bottom: 1px solid var(--tx-border-muted);
    }
    .denied {
      color: var(--tx-text-danger);
    }
    details {
      margin-top: 20px;
      font-size: 12px;
    }
    summary {
      cursor: pointer;
    }
    p {
      max-width: 500px;
    }
  `,
})
export class MeasurementAccessDialog {
  readonly machine = inject<FactoryAsset>(MAT_DIALOG_DATA);
  readonly auth = inject(AuthSession);
  private readonly destroyRef = inject(DestroyRef);
  private api = inject(ThingsBoardFactoryApi);
  readonly readings = signal<MachineMeasurementReading[]>([]);
  readonly busy = signal(false);
  readonly error = signal('');
  constructor() {
    void this.load();
  }
  async load() {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      this.readings.set(
        await firstValueFrom(
          this.api
            .loadMachineMeasurements(this.machine)
            .pipe(timeout(20000), takeUntilDestroyed(this.destroyRef)),
        ),
      );
    } catch {
      if (this.destroyRef.destroyed) return;
      this.error.set('Measurement access could not be checked.');
    } finally {
      this.busy.set(false);
    }
  }
  exportPlan() {
    const plan = {
      schemaVersion: 1,
      assetId: this.machine.id,
      measurements: this.machine.model.telemetry
        .filter((s) => s.entityId)
        .map((s) => ({ measurementId: s.id, name: s.name, entityId: s.entityId, key: s.key })),
      policy:
        'Native permissions remain authoritative. Use key-limited Entity Views for shared sources; this export creates no grants.',
    };
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(plan, null, 2)], { type: 'application/json' }),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = 'measurement-access-plan.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
