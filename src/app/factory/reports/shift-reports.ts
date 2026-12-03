import { AuthSession } from '../../core/auth/auth-session';
import { Component, DestroyRef, effect, inject, input, signal, untracked } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { firstValueFrom, Subject, takeUntil, timeout } from 'rxjs';
import { ThingsBoardFactoryApi } from '../../core/api/thingsboard-factory-api';
import {
  AvailabilityProvisioning,
  type AvailabilitySetupStatus,
} from '../../core/api/availability-provisioning';
import { OperationNotifications } from '../../shared/ui/operation-snackbar';
import {
  parseShiftAvailability,
  shiftComparison,
  type ShiftAvailability,
} from '../model/shift-availability';
@Component({
  selector: 'factory-shift-reports',
  imports: [DecimalPipe, RouterLink, MatButtonModule],
  styleUrl: '../operations/operations.scss',
  template: `
    <header>
      <h2>Completed shifts</h2>
    </header>
    @if (error()) {
      <p role="alert" class="error">
        {{ error() }} <button mat-button (click)="load()" [disabled]="busy()">Retry</button>
      </p>
    }
    @if (notice()) {
      <p role="status">{{ notice() }}</p>
    }
    @if (setup(); as s) {
      @if (!s.configured) {
        <div class="actions">
          <span>{{ s.message }}</span>
          @if (s.canEnable) {
            <button mat-flat-button (click)="enable()" [disabled]="busy()">
              Enable shift reports
            </button>
          }
        </div>
      }
    }
    @if (busy()) {
      <p role="status">Loading shift reports…</p>
    } @else if (!error()) {
      <div class="table-scroll" tabindex="0" role="region" aria-label="Completed shift results">
        <table>
          <thead>
            <tr>
              <th>Shift</th>
              <th>Scheduled</th>
              <th>Running</th>
              <th>Downtime</th>
              <th>Availability</th>
              <th>Previous shift</th>
              <th>Coverage</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            @for (r of reports(); track r.periodEnd) {
              <tr>
                <td>
                  <strong>{{ r.shiftName }}</strong
                  ><small>{{ time(r.periodStart, r) }} – {{ time(r.periodEnd, r) }}</small>
                </td>
                <td>{{ duration(r.scheduledSeconds) }}</td>
                <td>{{ duration(r.uptimeSeconds) }}</td>
                <td>{{ duration(r.downtimeSeconds) }}</td>
                <td>
                  @if (r.availabilityValid) {
                    <strong>{{ r.availabilityPercent | number: '1.1-1' }}%</strong>
                  } @else {
                    <span>{{
                      r.status === 'NO_PLANNED_TIME' ? 'No scheduled time' : 'Incomplete data'
                    }}</span>
                  }
                </td>
                <td>
                  @if (comparison(r); as c) {
                    {{ c > 0 ? '+' : '' }}{{ c | number: '1.1-1' }} pp
                  } @else if (comparison(r) === 0) {
                    0.0 pp
                  } @else {
                    —
                  }
                </td>
                <td>{{ r.coveragePercent ?? 0 | number: '1.1-1' }}%</td>
                <td>
                  <a
                    mat-button
                    [routerLink]="['/machines', machineId()]"
                    [queryParams]="{
                      view: 'timeline',
                      from: r.periodStart,
                      to: Math.min(r.periodEnd, r.periodStart + 86400000),
                    }"
                    >Investigate</a
                  >
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="8" class="empty">No completed shift reports for this period.</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      @if (reports().length) {
        <small class="scope"
          >{{ reports()[0]?.timezone || '' }} · Comparison uses complete shifts with the same
          calculation and calendar basis.</small
        >
      }
    }
  `,
})
export class ShiftReports {
  readonly Math = Math;
  readonly machineId = input.required<string>();
  readonly days = input(7);
  private readonly access = inject(AuthSession);
  private readonly api = inject(ThingsBoardFactoryApi);
  private readonly provisioning = inject(AvailabilityProvisioning);
  private readonly notifications = inject(OperationNotifications);
  readonly reports = signal<ShiftAvailability[]>([]);
  readonly setup = signal<AvailabilitySetupStatus | null>(null);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  private readonly cancelled = new Subject<void>();
  private destroyed = false;
  private generation = 0;
  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.generation++;
      this.cancelled.next();
      this.cancelled.complete();
    });
    effect(() => {
      this.machineId();
      this.days();
      untracked(() => void this.load());
    });
  }
  async load() {
    if (this.destroyed) return;
    this.cancelled.next();
    const id = this.machineId(),
      generation = ++this.generation;
    this.reports.set([]);
    this.setup.set(null);
    this.notice.set('');
    this.error.set('');
    if (!id) return;
    this.busy.set(true);
    try {
      const end = Date.now();
      if (this.access.canProvisionAvailability()) {
        void this.provisioning
          .inspect(id, 'shift')
          .then((setup) => {
            if (generation === this.generation && !this.destroyed) this.setup.set(setup);
          })
          .catch(() => {
            if (generation === this.generation && !this.destroyed)
              this.notice.set('Shift reporting setup could not be verified.');
          });
      }
      const data = await firstValueFrom(
        this.api
          .loadShiftAvailability(id, end - this.days() * 86400000, end)
          .pipe(timeout(20000), takeUntil(this.cancelled)),
      );
      if (generation !== this.generation || this.destroyed) return;
      const parsed = data
        .map(parseShiftAvailability)
        .filter((r): r is ShiftAvailability => r !== null);
      this.reports.set(parsed.sort((a, b) => b.periodEnd - a.periodEnd));
      if (parsed.length !== data.length)
        this.notice.set('Some results failed validation and were excluded.');
      if (data.length === 400)
        this.notice.set('Result limit reached. Shorten the reporting period.');
    } catch {
      if (generation === this.generation)
        this.error.set('Could not load shift reports. Try Refresh.');
    } finally {
      if (generation === this.generation) this.busy.set(false);
    }
  }
  async enable() {
    this.busy.set(true);
    try {
      await this.provisioning.enable(this.machineId(), 'shift');
      this.notifications.success('Shift reporting enabled.');
      await this.load();
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'Could not enable shift reports.');
      this.notifications.failure(this.error());
    } finally {
      this.busy.set(false);
    }
  }
  comparison(r: ShiftAvailability) {
    const previous = this.reports().find(
      (p) => p.shiftId === r.shiftId && p.periodStart < r.periodStart,
    );
    return previous ? shiftComparison(r, previous) : null;
  }
  duration(seconds: number) {
    const minutes = Math.floor(seconds / 60);
    return minutes >= 60 ? Math.floor(minutes / 60) + 'h ' + (minutes % 60) + 'm' : minutes + 'm';
  }
  time(ts: number, r: ShiftAvailability) {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: r.timezone,
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(ts);
  }
}
