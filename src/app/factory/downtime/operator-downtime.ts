import {
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogRef, MatDialogState } from '@angular/material/dialog';
import { firstValueFrom, Subject, takeUntil, timeout } from 'rxjs';
import { DowntimeReviewApi } from '../../core/api/downtime-review';
import { ThingsBoardFactoryApi } from '../../core/api/thingsboard-factory-api';
import { OperationNotifications } from '../../shared/ui/operation-snackbar';
import { StateBadge } from '../../shared/ui/state-badge';
import { DowntimeReasonDialog } from './reason-dialog';
import { parseDailyAvailability, DailyAvailability } from '../model/daily-availability';
import {
  DowntimeJournal,
  matchingDowntimePeriods,
  reviewEventRows,
  reasonName,
  DowntimeEvent,
  DowntimePeriod,
} from '../model/downtime-review';
@Component({
  selector: 'factory-operator-downtime',
  imports: [MatButtonModule, StateBadge],
  template: `<header class="stop-heading">
      <div>
        <h2>Downtime reasons</h2>
        <span>Recent completed days</span>
      </div>
      <button
        mat-button
        (click)="load()"
        [disabled]="loading() || editing()"
        aria-label="Refresh downtime reasons"
      >
        <i class="fa-solid fa-rotate-right" aria-hidden="true"></i> Refresh
      </button>
    </header>
    @if (error()) {
      <p class="error" role="alert">{{ error() }}</p>
    }
    @if (notice()) {
      <p class="notice" role="status">{{ notice() }}</p>
    }
    <div class="stop-toolbar">
      @if (allRows().length) {
        <div role="group" aria-label="Stop review filter">
          <button mat-button [attr.aria-pressed]="unassigned()" (click)="setFilter(true)">
            Needs reason · {{ pending() }}
          </button>
          <button mat-button [attr.aria-pressed]="!unassigned()" (click)="setFilter(false)">
            All stops · {{ allRows().length }}
          </button>
        </div>
      }
      @if (!loading() && !canAnnotate()) {
        <span class="read-only">Read only</span>
      }
    </div>
    @if (loading()) {
      <p role="status">Loading recorded stops…</p>
    } @else if (!error()) {
      <div class="stop-list">
        @for (row of rows(); track row.period.periodId + row.event.id) {
          <button
            class="stop-row"
            type="button"
            [disabled]="editing()"
            (click)="inspect(row.period, row.event)"
          >
            <div>
              <strong>{{ dateTime(row.event.start, row.period) }}</strong
              ><span
                >{{ clock(row.event.start, row.period) }}–{{ clock(row.event.end, row.period) }} ·
                {{ row.period.timezone }}</span
              >
            </div>
            <factory-state-badge [value]="row.event.state" />
            <strong>{{ duration(row.event.seconds) }}</strong>
            <span class="reason" [class.pending]="!row.annotation?.reasonId"
              >{{ reasonName(row.annotation?.reasonId)
              }}<i class="fa-solid fa-chevron-right" aria-hidden="true"></i
            ></span>
          </button>
        } @empty {
          <div class="empty">
            @if (!reports().length) {
              <strong>No completed-day reports available</strong>
            } @else if (!allRows().length && missingDetail()) {
              <strong>Stop detail is not ready</strong>
              <p>An administrator must prepare completed-day detail.</p>
            } @else if (!allRows().length) {
              <strong>No stops in prepared days</strong>
            } @else {
              <strong>All prepared stops have a reason</strong
              ><button mat-button (click)="setFilter(false)">Show all stops</button>
            }
          </div>
        }
      </div>
      @if (filtered().length > 25) {
        <div class="pagination">
          <button mat-button [disabled]="page() === 0" (click)="page.set(page() - 1)">
            Previous
          </button>
          <span>{{ page() + 1 }} / {{ pages() }}</span
          ><button mat-button [disabled]="page() + 1 >= pages()" (click)="page.set(page() + 1)">
            Next
          </button>
        </div>
      }
    }`,
  styles: `
    :host {
      display: block;
      max-width: 1200px;
      margin: auto;
    }
    .stop-heading,
    .stop-toolbar,
    .pagination {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
    }
    .stop-heading h2 {
      margin: 0;
      font-size: 20px;
    }
    .stop-heading span,
    .read-only,
    .stop-row div span,
    .notice {
      font-size: 12px;
      color: var(--tx-text-muted);
    }
    .stop-toolbar {
      margin: 24px 0 12px;
    }
    .stop-toolbar button[aria-pressed='true'] {
      background: var(--tx-surface-selected);
      color: var(--tx-color-link);
    }
    .stop-list {
      border: 1px solid var(--tx-border-muted);
      border-radius: 4px;
      overflow: hidden;
    }
    .stop-row {
      display: grid;
      grid-template-columns: minmax(200px, 1.5fr) 100px 100px minmax(170px, 1fr);
      gap: 20px;
      align-items: center;
      width: 100%;
      padding: 18px 20px;
      background: var(--tx-surface-1);
      color: var(--tx-text-default);
      border: 0;
      border-bottom: 1px solid var(--tx-border-muted);
      font: inherit;
      text-align: left;
      cursor: pointer;
      min-height: 76px;
    }
    .stop-row:last-child {
      border-bottom: 0;
    }
    .stop-row:hover {
      background: var(--tx-surface-2);
    }
    .stop-row:focus-visible {
      outline: 2px solid var(--tx-border-focus);
      outline-offset: -2px;
    }
    .stop-row div {
      display: grid;
      gap: 6px;
    }
    .stop-row strong {
      font-size: 14px;
    }
    .reason {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      font-size: 13px;
    }
    .pending {
      color: var(--tx-color-link);
      font-weight: 600;
    }
    .empty {
      padding: 32px;
      text-align: center;
      background: var(--tx-surface-1);
    }
    .empty p {
      color: var(--tx-text-muted);
      font-size: 13px;
    }
    .error {
      color: var(--tx-text-danger);
    }
    .pagination {
      justify-content: flex-end;
      margin-top: 12px;
      font-size: 13px;
    }
    @media (max-width: 700px) {
      .stop-row {
        grid-template-columns: 1fr auto;
        gap: 12px;
        padding: 16px;
      }
      .stop-row factory-state-badge {
        justify-self: end;
      }
      .stop-toolbar {
        flex-wrap: wrap;
      }
      .stop-heading {
        align-items: flex-start;
      }
    }
  `,
})
export class OperatorDowntime {
  readonly assetId = input.required<string>();
  private api = inject(DowntimeReviewApi);
  private factory = inject(ThingsBoardFactoryApi);
  private dialogs = inject(MatDialog);
  private notifications = inject(OperationNotifications);
  private destroy = inject(DestroyRef);
  private cancelled = new Subject<void>();
  private generation = 0;
  private activeDialog?: MatDialogRef<DowntimeReasonDialog>;
  hasUnsavedChanges() {
    const c = this.activeDialog?.componentInstance;
    return !!c && (c.saving() || (!c.data.readOnly && c.changed()));
  }
  async canLeave() {
    if (!this.activeDialog) return true;
    if (this.activeDialog.componentInstance.saving()) return false;
    await this.activeDialog.componentInstance.requestClose();
    return this.activeDialog.getState() !== MatDialogState.OPEN;
  }
  readonly journal = signal<DowntimeJournal | null>(null);
  readonly reports = signal<DailyAvailability[]>([]);
  readonly loading = signal(false);
  readonly editing = signal(false);
  readonly canAnnotate = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly unassigned = signal(true);
  readonly page = signal(0);
  readonly periods = computed(() =>
    matchingDowntimePeriods(this.journal(), this.reports()).filter((p) => p.status === 'READY'),
  );
  readonly allRows = computed(() =>
    reviewEventRows(this.periods()).sort((a, b) => b.event.start - a.event.start),
  );
  readonly pending = computed(() => this.allRows().filter((r) => !r.annotation?.reasonId).length);
  readonly filtered = computed(() =>
    this.allRows().filter((r) => !this.unassigned() || !r.annotation?.reasonId),
  );
  readonly rows = computed(() => this.filtered().slice(this.page() * 25, (this.page() + 1) * 25));
  readonly pages = computed(() => Math.max(1, Math.ceil(this.filtered().length / 25)));
  readonly missingDetail = computed(() =>
    this.reports().some((r) => !this.periods().some((p) => p.periodId === r.periodId)),
  );
  readonly reasonName = reasonName;
  constructor() {
    this.destroy.onDestroy(() => {
      this.generation++;
      this.cancelled.next();
      this.cancelled.complete();
    });
    effect(() => {
      this.assetId();
      untracked(() => void this.load());
    });
    effect(() => {
      if (this.page() >= this.pages()) this.page.set(this.pages() - 1);
    });
  }
  setFilter(v: boolean) {
    this.unassigned.set(v);
    this.page.set(0);
  }
  async load() {
    const id = this.assetId(),
      generation = ++this.generation;
    this.cancelled.next();
    this.journal.set(null);
    this.reports.set([]);
    this.canAnnotate.set(false);
    this.page.set(0);
    this.loading.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      const end = Date.now();
      const [review, history] = await Promise.all([
        this.api.load(id, this.cancelled),
        firstValueFrom(
          this.factory
            .loadDailyAvailability(id, end - 10 * 86400000, end)
            .pipe(timeout(20000), takeUntil(this.cancelled)),
        ),
      ]);
      if (generation !== this.generation) return;
      const reports = history
        .map(parseDailyAvailability)
        .filter((r): r is DailyAvailability => r !== null && r.periodEnd <= end)
        .sort((a, b) => b.periodEnd - a.periodEnd)
        .slice(0, 7);
      this.journal.set(review.journal);
      this.reports.set(reports);
      this.canAnnotate.set(review.canWrite);
      this.notice.set(review.notice);
    } catch (e) {
      if (generation === this.generation)
        this.error.set(e instanceof Error ? e.message : 'Recorded stops could not be loaded.');
    } finally {
      if (generation === this.generation) this.loading.set(false);
    }
  }
  async inspect(period: DowntimePeriod, event: DowntimeEvent) {
    if (this.editing()) return;
    const id = this.assetId(),
      generation = this.generation;
    this.editing.set(true);
    try {
      this.activeDialog = this.dialogs.open(DowntimeReasonDialog, {
        width: '480px',
        maxWidth: '96vw',
        data: {
          event,
          period,
          duration: this.duration(event.seconds),
          readOnly: !this.canAnnotate(),
          save: (change: any) =>
            this.api.save(
              id,
              period.periodId,
              event.id,
              change.expectedRevision,
              change.reasonId,
              change.note,
              change.requestId,
            ),
        },
      });
      const journal = await firstValueFrom(this.activeDialog.afterClosed());
      if (journal && generation === this.generation) {
        this.journal.set(journal);
        this.notifications.success('Downtime reason saved.');
      }
    } finally {
      this.activeDialog = undefined;
      this.editing.set(false);
    }
  }
  duration(s: number) {
    const total = Math.round(s);
    return total < 60
      ? `${total}s`
      : total < 3600
        ? `${Math.floor(total / 60)}m ${total % 60}s`
        : `${Math.floor(total / 3600)}h ${Math.floor((total % 3600) / 60)}m`;
  }
  dateTime(ts: number, p: DowntimePeriod) {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: p.timezone,
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(ts);
  }
  clock(ts: number, p: DowntimePeriod) {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: p.timezone,
      hour: '2-digit',
      minute: '2-digit',
    }).format(ts);
  }
}
