import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { firstValueFrom, timeout } from 'rxjs';
import {
  ThingsBoardFactoryApi,
  type MachineListItem,
} from '../../core/api/thingsboard-factory-api';
import { DowntimeReviewApi } from '../../core/api/downtime-review';
import {
  buildRecoveryPackage,
  verifyRecoveryPackage,
  type RecoveryPackage,
} from '../model/recovery-package';
@Component({
  selector: 'factory-asset-recovery',
  imports: [DatePipe, MatButtonModule, MatInputModule, RouterLink],
  template: `<header class="page-heading">
      <h1>Backup &amp; recovery</h1>
      <a mat-button routerLink="/configuration">App settings</a>
    </header>
    <section>
      <h2>Asset archive</h2>
      <p>
        Download saved configuration and downtime evidence. Original records remain in ThingsBoard.
      </p>
      <div class="controls">
        <label class="twx-field"
          ><span>Asset</span
          ><select
            class="twx-input"
            matNativeControl
            [value]="selected()"
            (change)="selected.set($any($event.target).value)"
            [disabled]="busy()"
          >
            <option value="">Select asset</option>
            @for (a of assets(); track a.id) {
              <option [value]="a.id" [selected]="selected() === a.id">
                {{ a.label || a.name }}
              </option>
            }
          </select></label
        ><button mat-flat-button [disabled]="!selected() || busy()" (click)="export()">
          {{ busy() ? 'Working…' : 'Download archive' }}
        </button>
      </div>
      <p class="muted">
        Includes measurements, dashboards, calendar, registered cameras and downtime reason history.
        Does not include raw telemetry, native rules, accounts or database backups.
      </p>
    </section>
    <section>
      <h2>Verify an archive</h2>
      <label class="upload"
        >Choose archive<input
          class="twx-input"
          type="file"
          accept="application/json,.json"
          [disabled]="busy()"
          (change)="inspect($event)"
      /></label>
      @if (preview(); as file) {
        <dl>
          <dt>Asset</dt>
          <dd>{{ file.payload.asset.label || file.payload.asset.name }}</dd>
          <dt>Exported</dt>
          <dd>{{ file.payload.exportedAt | date: 'medium' }}</dd>
          <dt>Integrity</dt>
          <dd>SHA-256 verified</dd>
          <dt>Measurements</dt>
          <dd>{{ file.payload.model.telemetry.length }}</dd>
        </dl>
        <p>
          Verified for inspection. Restore requires the documented administrator procedure; nothing
          has been overwritten.
        </p>
      }
    </section>
    @if (error()) {
      <p class="failure" role="alert">{{ error() }}</p>
    }
    @if (message()) {
      <p role="status">{{ message() }}</p>
    }`,
  styleUrl: './engineering-workspace.scss',
  styles: `
    section {
      border-top: 1px solid var(--tx-border-subtle);
      padding: 24px 0;
    }
    h2 {
      font-size: 16px;
    }
    p {
      font-size: 13px;
    }
    .muted {
      color: var(--tx-text-muted);
      max-width: 680px;
    }
    .controls {
      display: flex;
      align-items: end;
      flex-wrap: wrap;
      gap: 16px;
    }
    .controls label {
      min-width: 240px;
    }
    .upload {
      display: inline-flex;
      gap: 12px;
      align-items: center;
      font-size: 13px;
    }
    dl {
      display: grid;
      grid-template-columns: 120px 1fr;
      gap: 8px;
      font-size: 13px;
    }
    dd {
      margin: 0;
    }
    .failure {
      color: var(--tx-state-fault-text);
    }
  `,
})
export class AssetRecovery {
  private readonly api = inject(ThingsBoardFactoryApi);
  private readonly downtime = inject(DowntimeReviewApi);
  readonly assets = signal<MachineListItem[]>([]);
  readonly selected = signal('');
  readonly busy = signal(false);
  readonly error = signal('');
  readonly message = signal('');
  readonly preview = signal<RecoveryPackage | null>(null);
  constructor() {
    void this.load();
  }
  private async load() {
    try {
      const rows: MachineListItem[] = [];
      for (let page = 0; page < 100; page++) {
        const r = await firstValueFrom(this.api.listMachines(page, 100).pipe(timeout(15000)));
        rows.push(...r);
        if (r.length < 100) break;
      }
      this.assets.set(rows);
    } catch {
      this.error.set('Could not load assets. Reload to retry.');
    }
  }
  async export() {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.message.set('');
    try {
      const id = this.selected();
      if (!this.assets().some((a) => a.id === id)) throw new Error('Select an authorized asset.');
      const [asset, review] = await Promise.all([
        firstValueFrom(this.api.loadMachine(id).pipe(timeout(20000))),
        this.downtime.load(id),
      ]);
      const file = await buildRecoveryPackage(asset, review.journal, Date.now());
      const text = JSON.stringify(file, null, 2);
      await verifyRecoveryPackage(text);
      const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `asset-${id}-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      this.message.set(
        'Archive prepared. Confirm it is saved, then keep it in your protected backup storage. No records were removed.',
      );
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'Archive could not be prepared.');
    } finally {
      this.busy.set(false);
    }
  }
  async inspect(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.preview.set(null);
    this.error.set('');
    this.busy.set(true);
    try {
      if (file.size > 8 * 1024 * 1024) throw new Error('Choose a file smaller than 8 MiB.');
      this.preview.set(await verifyRecoveryPackage(await file.text()));
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'Invalid archive.');
    } finally {
      this.busy.set(false);
    }
  }
}
