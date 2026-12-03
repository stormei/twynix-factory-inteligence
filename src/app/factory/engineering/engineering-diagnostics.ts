import { MonitoringValidation } from '../../core/api/monitoring-validation';
import { AuthSession } from '../../core/auth/auth-session';
import { downtimeStorageUsage } from '../model/downtime-storage';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';
import { firstValueFrom, timeout } from 'rxjs';
import {
  ThingsBoardFactoryApi,
  type MachineListItem,
} from '../../core/api/thingsboard-factory-api';
import { AvailabilityProvisioning } from '../../core/api/availability-provisioning';
import { DowntimeReviewApi } from '../../core/api/downtime-review';
import { usesMachineMonitoring } from '../model/monitoring-profile';
import {
  availabilityDiagnostic,
  readingDiagnostic,
  failedDiagnostic,
  type DiagnosticCheck,
} from '../model/engineering-diagnostics';
@Component({
  selector: 'factory-engineering-diagnostics',
  imports: [MatButtonModule, MatInputModule, DatePipe, RouterLink],
  template: `<header class="page-heading">
      <h1>Diagnostics</h1>
      <a mat-button routerLink="/machines">Assets</a>
    </header>
    <div class="diagnostic-controls">
      <label class="twx-field"
        ><span>Asset</span
        ><select
          class="twx-input"
          matNativeControl
          [value]="selected()"
          (change)="choose($any($event.target).value)"
          [disabled]="busy()"
        >
          <option value="">Select asset</option>
          @for (a of assets(); track a.id) {
            <option [value]="a.id" [selected]="selected() === a.id">{{ a.label || a.name }}</option>
          }
        </select></label
      >
      <button mat-stroked-button [disabled]="!selected() || busy()" (click)="run()">
        {{ busy() ? 'Checking…' : 'Run checks' }}
      </button>
      @if (checkedAt()) {
        <span>Checked {{ checkedAt() | date: 'medium' }}</span>
      }
    </div>
    @if (access.canConfigure()) {
      <details class="validation-panel">
        <summary>Calculation validation</summary>
        <p>
          Run controlled fixtures in ThingsBoard. No telemetry is published. Generator cadence and
          restart recovery require a separate deployment check.
        </p>
        <button mat-stroked-button [disabled]="validating() || busy()" (click)="validate()">
          {{ validating() ? 'Testing…' : 'Test calculations' }}
        </button>
        @for (check of validationChecks(); track check.id) {
          <p role="status">
            {{ check.label }} · {{ check.status === 'ok' ? 'Passed' : 'Failed' }} —
            {{ check.detail }}
          </p>
        }
      </details>
    }
    @if (error()) {
      <p class="failure" role="alert">{{ error() }}</p>
    }
    @if (checks().length) {
      <section class="diagnostic-results" aria-label="Diagnostic results">
        <table class="twx-table">
          <thead>
            <tr>
              <th scope="col">Check</th>
              <th scope="col">Result</th>
              <th scope="col">Details</th>
            </tr>
          </thead>
          <tbody>
            @for (c of checks(); track c.id) {
              <tr>
                <th scope="row">{{ c.label }}</th>
                <td>
                  <span [class.good]="c.status === 'ok'">{{
                    c.status === 'ok'
                      ? 'Passed'
                      : c.status === 'unavailable'
                        ? 'Unavailable'
                        : c.status === 'not-configured'
                          ? 'Not configured'
                          : 'Attention'
                  }}</span>
                </td>
                <td>{{ c.detail }}</td>
              </tr>
            }
          </tbody>
        </table>
      </section>
      <div class="diagnostic-actions">
        <a mat-button [routerLink]="['/machines', selected(), 'edit']">Asset configuration</a
        ><a mat-button [routerLink]="['/reports']" [queryParams]="{ machine: selected() }"
          >Reports</a
        ><button mat-button (click)="download()">Export diagnostics</button>
      </div>
    }
    @if (!checks().length && !busy() && !error()) {
      <p class="empty">Choose an asset and run checks. No configuration is changed.</p>
    }`,
  styleUrl: './engineering-workspace.scss',
  styles: `
    .validation-panel {
      padding: 14px 0;
      border-top: 1px solid var(--tx-border-subtle);
      margin-bottom: 16px;
      font-size: 13px;
    }
    .validation-panel p {
      max-width: 760px;
      color: var(--tx-text-muted);
    }
    .diagnostic-controls,
    .diagnostic-actions {
      display: flex;
      align-items: end;
      flex-wrap: wrap;
      gap: 16px;
    }
    .diagnostic-controls {
      margin-bottom: 24px;
    }
    .diagnostic-controls label {
      min-width: 240px;
    }
    .diagnostic-controls span,
    .empty {
      color: var(--tx-text-muted);
      font-size: 12px;
    }
    .diagnostic-results {
      overflow: auto;
      border: 1px solid var(--tx-border-subtle);
    }
    table {
      width: 100%;
      text-align: left;
    }
    th,
    td {
      padding: 14px;
    }
    tbody th {
      font-size: 13px;
    }
    .good {
      color: var(--tx-state-running-text);
    }
    .diagnostic-actions {
      margin-top: 16px;
    }
    .failure {
      color: var(--tx-state-fault-text);
    }
  `,
})
export class EngineeringDiagnostics {
  protected readonly access = inject(AuthSession);
  private readonly validation = inject(MonitoringValidation);
  readonly validating = signal(false);
  readonly validationChecks = signal<DiagnosticCheck[]>([]);
  async validate() {
    if (this.validating()) return;
    this.validating.set(true);
    this.validationChecks.set([]);
    this.error.set('');
    try {
      await this.validation.run((check) =>
        this.validationChecks.update((rows) => [...rows, check]),
      );
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'Could not run validation.');
    } finally {
      this.validating.set(false);
    }
  }
  private readonly api = inject(ThingsBoardFactoryApi);
  private readonly provisioning = inject(AvailabilityProvisioning);
  private readonly downtime = inject(DowntimeReviewApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly assets = signal<MachineListItem[]>([]);
  readonly selected = signal('');
  readonly busy = signal(false);
  readonly error = signal('');
  readonly checks = signal<DiagnosticCheck[]>([]);
  readonly checkedAt = signal(0);
  private generation = 0;
  constructor() {
    inject(DestroyRef).onDestroy(() => this.generation++);
    void this.initialize();
  }
  private async initialize() {
    try {
      const rows: MachineListItem[] = [];
      for (let page = 0; page < 100; page++) {
        const r = await firstValueFrom(this.api.listMachines(page, 100).pipe(timeout(15000)));
        rows.push(...r);
        if (r.length < 100) break;
      }
      this.assets.set(rows);
      const id = this.route.snapshot.queryParamMap.get('asset');
      if (id && !rows.some((a) => a.id === id))
        this.error.set('The requested asset is unavailable to this account.');
      if (id && rows.some((a) => a.id === id)) {
        this.selected.set(id);
        await this.run();
      }
    } catch {
      this.error.set('Could not load authorized assets. Reload to retry.');
    }
  }
  choose(id: string) {
    this.selected.set(id);
    this.checks.set([]);
    this.checkedAt.set(0);
    this.error.set('');
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { asset: id || null },
      replaceUrl: true,
    });
  }
  async run() {
    if (this.busy() || !this.assets().some((a) => a.id === this.selected())) return;
    const g = ++this.generation;
    const id = this.selected();
    this.busy.set(true);
    this.error.set('');
    this.checks.set([]);
    try {
      const asset = await firstValueFrom(this.api.loadMachine(id).pipe(timeout(15000)));
      const checks: DiagnosticCheck[] = [
        {
          id: 'model',
          label: 'Saved model',
          status: 'ok',
          detail: 'Native asset and configuration loaded',
        },
      ];
      const measurements = await firstValueFrom(
        this.api.loadMachineMeasurements(asset).pipe(timeout(20000)),
      );
      measurements.forEach((m, i) =>
        checks.push({
          ...readingDiagnostic(m.signal.name, m.point, Date.now()),
          id: `measurement-${i}`,
          ...(m.error ? { status: 'unavailable' as const, detail: m.error } : {}),
        }),
      );
      if (usesMachineMonitoring(asset.model)) {
        const outcomes = await Promise.allSettled([
          firstValueFrom(this.api.loadMachineState(asset).pipe(timeout(15000))),
          firstValueFrom(this.api.loadAvailability(id).pipe(timeout(15000))),
          this.provisioning.inspect(id),
          this.provisioning.inspect(id, true),
          this.downtime.load(id),
        ] as const);
        const state = outcomes[0]!;
        checks.push(
          state.status === 'fulfilled'
            ? {
                ...readingDiagnostic('Normalized state', state.value.point, Date.now()),
                id: 'state',
              }
            : failedDiagnostic('Normalized state', state.reason),
        );
        const availability = outcomes[1]!;
        checks.push(
          availability.status === 'fulfilled'
            ? availabilityDiagnostic(availability.value, Date.now())
            : failedDiagnostic('Current availability', availability.reason),
        );
        for (const [index, label] of [
          [2, 'Current-day calculation'],
          [3, 'Daily finalization'],
        ] as const) {
          const r = outcomes[index]!;
          checks.push(
            r.status === 'fulfilled'
              ? {
                  id: label,
                  label,
                  status: r.value.configured ? 'ok' : 'not-configured',
                  detail: r.value.message,
                }
              : failedDiagnostic(label, r.reason),
          );
        }
        const review = outcomes[4]!;
        if (review.status === 'fulfilled') {
          const usage = downtimeStorageUsage(review.value.journal);
          checks.push({
            id: 'storage',
            label: 'Review capacity',
            status: usage.nearLimit ? 'attention' : 'ok',
            detail: `${usage.days}/62 days · ${usage.events} intervals · ${Math.ceil(usage.bytes / 1024)} KiB expanded; compressed storage is independently bounded`,
          });
        }

        checks.push(
          review.status === 'fulfilled'
            ? {
                id: 'review',
                label: 'Downtime review',
                status:
                  review.value.notice ||
                  review.value.journal.periods.some((p) => p.status !== 'READY')
                    ? 'attention'
                    : 'ok',
                detail:
                  review.value.notice ||
                  `${review.value.journal.periods.filter((p) => p.status === 'READY').length} ready / ${review.value.journal.periods.length} saved days; reason access ${review.value.canWrite ? 'enabled' : 'read-only'}`,
              }
            : failedDiagnostic('Downtime review', review.reason),
        );
      }
      if (g !== this.generation) return;
      this.checks.set(checks);
      this.checkedAt.set(Date.now());
    } catch (e) {
      if (g === this.generation) this.error.set(e instanceof Error ? e.message : 'Checks failed.');
    } finally {
      if (g === this.generation) this.busy.set(false);
    }
  }
  download() {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            schemaVersion: 1,
            assetId: this.selected(),
            checkedAt: this.checkedAt(),
            checks: this.checks(),
          },
          null,
          2,
        ),
      ],
      { type: 'application/json' },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'asset-diagnostics.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
