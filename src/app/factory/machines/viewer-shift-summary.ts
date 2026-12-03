import {
  Component,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
  computed,
  untracked,
} from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { DatePipe, DecimalPipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { firstValueFrom, Subject, takeUntil, timeout, Subscription } from 'rxjs';
import { ThingsBoardFactoryApi } from '../../core/api/thingsboard-factory-api';
import { ThingsBoardRealtime } from '../../core/realtime/thingsboard-realtime';
import { AvailabilityReading } from '../model/availability-report';
import { currentShiftPresentation } from '../model/current-shift-report';
import { parseShiftAvailability, ShiftAvailability } from '../model/shift-availability';
@Component({
  selector: 'factory-viewer-shift-summary',
  imports: [DatePipe, DecimalPipe, MatButtonModule],
  template: `<header>
      <h2>Shift summary</h2>
      <button mat-button (click)="load()" [disabled]="loading()">Refresh</button>
    </header>
    @if (error()) {
      <p role="alert">{{ error() }}</p>
    }
    @if (loading()) {
      <p role="status">Loading shifts…</p>
    }
    @if (current(); as c) {
      <section>
        <h3>{{ c.report?.shiftName || 'Current shift' }}</h3>
        @if (c.report; as r) {
          <div class="metrics">
            <div>
              <small>Availability</small
              ><strong>{{
                c.percentage !== null ? (c.percentage | number: '1.1-1') + '%' : c.label
              }}</strong>
            </div>
            <div>
              <small>Running</small><strong>{{ duration(r.uptimeSeconds) }}</strong>
            </div>
            <div>
              <small>Downtime</small><strong>{{ duration(r.downtimeSeconds) }}</strong>
            </div>
            <div>
              <small>Scheduled so far</small><strong>{{ duration(r.scheduledSeconds) }}</strong>
            </div>
          </div>
          <small
            >{{ r.timezone }} · Updated {{ r.calculatedAt | date: 'shortTime' }} · Coverage
            {{ r.coveragePercent | number: '1.1-1' }}%</small
          >
        } @else {
          <p>{{ c.label }}</p>
        }
      </section>
    }
    <section>
      <h3>Latest completed shift</h3>
      @if (last(); as r) {
        <strong>{{ r.shiftName }}</strong>
        <p>{{ r.periodStart | date: 'mediumDate' }} · {{ r.timezone }}</p>
        <div class="metrics">
          <div>
            <small>Availability</small
            ><strong>{{
              r.availabilityValid
                ? (r.availabilityPercent | number: '1.1-1') + '%'
                : 'Incomplete data'
            }}</strong>
          </div>
          <div>
            <small>Running</small><strong>{{ duration(r.uptimeSeconds) }}</strong>
          </div>
          <div>
            <small>Downtime</small><strong>{{ duration(r.downtimeSeconds) }}</strong>
          </div>
          <div>
            <small>No data</small><strong>{{ duration(r.unknownSeconds) }}</strong>
          </div>
        </div>
      } @else if (!loading()) {
        <p>No completed shift report available.</p>
      }
    </section>`,
  styles: `
    header {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    h2 {
      font-size: 20px;
    }
    h3 {
      font-size: 16px;
      margin: 0 0 20px;
    }
    section {
      padding: 24px;
      background: var(--tx-surface-1);
      border: 1px solid var(--tx-border-default);
      border-radius: 4px;
      margin-bottom: 16px;
    }
    .metrics {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 20px;
      margin: 20px 0;
    }
    .metrics div {
      display: grid;
      gap: 8px;
    }
    small {
      color: var(--tx-text-muted);
    }
    .metrics strong {
      font-size: 26px;
    }
    @media (max-width: 700px) {
      .metrics {
        grid-template-columns: 1fr 1fr;
      }
    }
  `,
})
export class ViewerShiftSummary {
  readonly assetId = input.required<string>();
  private http = inject(HttpClient);
  private api = inject(ThingsBoardFactoryApi);
  private realtime = inject(ThingsBoardRealtime);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly reading = signal<AvailabilityReading | null>(null);
  readonly last = signal<ShiftAvailability | null>(null);
  private now = signal(Date.now());
  readonly current = computed(() => currentShiftPresentation(this.reading(), this.now()));
  private cancelled = new Subject<void>();
  private generation = 0;
  private feed?: Subscription;
  constructor() {
    const destroy = inject(DestroyRef);
    const timer = setInterval(() => this.now.set(Date.now()), 15000);
    destroy.onDestroy(() => {
      this.generation++;
      this.cancelled.next();
      this.cancelled.complete();
      this.feed?.unsubscribe();
      clearInterval(timer);
    });
    effect(() => {
      this.assetId();
      untracked(() => void this.load());
    });
  }
  duration(s: number) {
    return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
  }
  async load() {
    const id = this.assetId(),
      generation = ++this.generation;
    this.cancelled.next();
    this.feed?.unsubscribe();
    this.reading.set(null);
    this.last.set(null);
    this.loading.set(true);
    this.error.set('');
    const path = `/api/plugins/telemetry/ASSET/${id}/values/timeseries?keys=currentShiftAvailability`;
    this.feed = this.realtime
      .subscribe([
        {
          entity: { entityType: 'ASSET', id },
          keys: ['currentShiftAvailability'],
          signals: [{ id: 'currentShiftAvailability', key: 'currentShiftAvailability' }],
        },
      ])
      .subscribe((e) => {
        if (
          generation === this.generation &&
          e.type === 'telemetry' &&
          (!this.reading() || e.timestamp > this.reading()!.timestamp)
        )
          this.reading.set({ value: e.value, timestamp: e.timestamp });
      });
    // Current values and subscriptions are independent of the completed-shift historian query.
    await Promise.allSettled([
      firstValueFrom(
        this.http
          .get<Record<string, Array<{ ts: number; value: unknown }>>>(path)
          .pipe(timeout(15000), takeUntil(this.cancelled)),
      )
        .then((value) => {
          if (generation !== this.generation) return;
          const p = value['currentShiftAvailability']?.[0];
          if (p && (!this.reading() || p.ts > this.reading()!.timestamp))
            this.reading.set({ value: p.value, timestamp: p.ts });
        })
        .catch(() => {
          if (generation === this.generation)
            this.error.update((e) => e + 'Current shift data could not be loaded. ');
        }),
      firstValueFrom(
        this.api
          .loadShiftAvailability(id, Date.now() - 7 * 86400000, Date.now())
          .pipe(timeout(20000), takeUntil(this.cancelled)),
      )
        .then((value) => {
          if (generation !== this.generation) return;
          this.last.set(
            value
              .map(parseShiftAvailability)
              .filter((r): r is ShiftAvailability => !!r)
              .sort((a, b) => b.periodEnd - a.periodEnd)[0] ?? null,
          );
        })
        .catch(() => {
          if (generation === this.generation)
            this.error.update((e) => e + 'Completed shift data could not be loaded.');
        }),
    ]);
    if (generation === this.generation) this.loading.set(false);
  }
}
