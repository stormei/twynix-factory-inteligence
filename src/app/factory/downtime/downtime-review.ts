import { downloadDowntimeCsv } from './downtime-review-export';
import { runDowntimePreparation } from '../../core/api/downtime-preparation-run';
import { DowntimeIntervals } from './downtime-intervals';
import { DowntimeReasonBreakdown } from './downtime-reason-breakdown';
import { DowntimeReviewStorage } from './downtime-review-storage';
import { downtimeDuration, downtimeTime } from './downtime-display-format';
import { ReportPdf } from '../reports/report-pdf';
import { AuthSession } from '../../core/auth/auth-session';
import { downtimeStorageUsage, downtimeReviewSnapshot } from '../model/downtime-storage';
import { Component, DestroyRef, computed, effect, inject, input, signal } from '@angular/core';
import { RouterLink, ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatMenuModule } from '@angular/material/menu';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DowntimeReviewApi } from '../../core/api/downtime-review';
import { OperationNotifications } from '../../shared/ui/operation-snackbar';
import { DowntimeReasonDialog } from './reason-dialog';
import {
  latestAnnotation,
  matchingDowntimePeriods,
  reasonName,
  reasonBreakdown,
  reviewEventRows,
  reviewSummary,
  type DowntimeJournal,
  type DowntimeEvent,
  type DowntimePeriod,
} from '../model/downtime-review';
import { type DailyAvailability } from '../model/daily-availability';
@Component({
  selector: 'factory-downtime-review',
  imports: [
    FormsModule,
    RouterLink,
    MatButtonModule,
    MatMenuModule,
    DowntimeIntervals,
    DowntimeReasonBreakdown,
    DowntimeReviewStorage,
  ],
  templateUrl: './downtime-review.html',
  styleUrl: './downtime-review.scss',
})
export class DowntimeReview {
  readonly machineId = input.required<string>();
  readonly reports = input.required<DailyAvailability[]>();
  readonly insights = input(false);
  private readonly api = inject(DowntimeReviewApi);
  private readonly dialogs = inject(MatDialog);
  private readonly notifications = inject(OperationNotifications);
  protected readonly access = inject(AuthSession);
  private readonly downloads = inject(ReportPdf);
  protected readonly storageUsage = computed(() =>
    this.journal() ? downtimeStorageUsage(this.journal()!) : null,
  );
  protected downloadSnapshot(): void {
    const journal = this.journal();
    if (!journal || !this.access.canConfigure() || this.loading() || this.working()) return;
    const snapshot = downtimeReviewSnapshot(this.machineId(), journal, Date.now());
    this.downloads.download(
      new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' }),
      `downtime-review-${this.machineId()}-r${journal.revision}.json`,
    );
  }
  readonly journal = signal<DowntimeJournal | null>(null);
  readonly canWrite = signal(false);
  readonly canPrepare = signal(false);
  readonly page = signal(0);
  readonly sort = signal<'duration' | 'time'>('duration');
  readonly loading = signal(false);
  readonly working = signal(false);
  readonly error = signal('');
  readonly accessNotice = signal('');
  readonly progress = signal('');
  readonly stopRequested = signal(false);
  readonly paused = signal(false);
  readonly completedInRun = signal(0);
  readonly queuedInRun = signal(0);
  readonly summary = computed(() => reviewSummary(this.ready()));
  readonly processing = computed(() => this.available().filter((p) => p.status === 'PROCESSING'));
  detailLabel(day: string) {
    return this.ready().some((period) => period.periodId === day)
      ? ''
      : this.processing().some((period) => period.periodId === day)
        ? ' · Partial detail'
        : ' · Not generated';
  }
  requestStop() {
    this.stopRequested.set(true);
  }
  readonly selectedDay = signal('');
  readonly onlyUnassigned = signal(
    inject(ActivatedRoute).snapshot.queryParamMap.get('unassigned') === 'true',
  );
  readonly reasonFilter = signal(inject(ActivatedRoute).snapshot.queryParamMap.get('reason') ?? '');
  private readonly route = inject(ActivatedRoute);
  readonly initialDay = this.route.snapshot.queryParamMap.get('day') ?? 'all';
  readonly days = signal(7);
  private readonly router = inject(Router);
  updateFilters(
    day = this.selectedDay(),
    reason = this.reasonFilter(),
    unassigned = this.onlyUnassigned(),
  ) {
    this.selectedDay.set(day);
    this.reasonFilter.set(reason);
    this.onlyUnassigned.set(unassigned);
    this.page.set(0);
    void this.router.navigate([], {
      relativeTo: this.route,
      replaceUrl: true,
      queryParamsHandling: 'merge',
      queryParams: {
        day: day === 'all' ? null : day,
        reason: reason || null,
        unassigned: unassigned ? 'true' : null,
      },
    });
  }
  inspectReason(reason: string | null) {
    void this.router.navigate(['/reports'], {
      queryParams: {
        view: 'downtime',
        machine: this.machineId(),
        days: this.days(),
        reason: reason || 'unassigned',
      },
    });
  }
  readonly investigation = (
    e: DowntimeEvent,
    p: DowntimePeriod,
    view: 'timeline' | 'trends' = 'timeline',
  ) => {
    return {
      view,
      reviewDay: p.periodId,
      reviewMachine: this.machineId(),
      reviewDays: this.days(),
      reviewSelectionDay: this.selectedDay() || 'all',
      reviewReason: this.reasonFilter() || null,
      reviewUnassigned: this.onlyUnassigned() ? 'true' : null,
      from: Math.max(0, e.start - 300000),
      to: Math.min(Date.now(), e.end + 300000, Math.max(0, e.start - 300000) + 86400000),
    };
  };
  private generation = 0;
  private destroyed = false;
  readonly reasonName = reasonName;
  readonly latest = latestAnnotation;
  readonly available = computed(() => matchingDowntimePeriods(this.journal(), this.reports()));
  readonly ready = computed(() => this.available().filter((p) => p.status === 'READY'));
  readonly missing = computed(() =>
    this.reports().filter((r) => !this.ready().some((p) => p.periodId === r.periodId)),
  );
  readonly missingScope = computed(() =>
    this.selectedDay() === 'all'
      ? this.missing()
      : this.missing().filter((report) => report.periodId === this.selectedDay()),
  );
  readonly selectedMissing = computed(
    () =>
      this.selectedDay() !== 'all' &&
      !this.ready().some((period) => period.periodId === this.selectedDay()),
  );
  readonly scopeProcessing = computed(() =>
    this.processing().filter(
      (period) => this.selectedDay() === 'all' || period.periodId === this.selectedDay(),
    ),
  );
  readonly selected = computed(
    () => this.ready().find((p) => p.periodId === this.selectedDay()) ?? this.ready()[0] ?? null,
  );
  readonly reviewPeriods = computed(() =>
    this.selectedDay() === 'all'
      ? this.ready()
      : this.ready().filter((p) => p.periodId === this.selectedDay()),
  );
  readonly reviewEventRowsCount = computed(() => reviewEventRows(this.reviewPeriods()).length);
  readonly filteredRows = computed(() =>
    reviewEventRows(
      this.ready(),
      this.selectedDay() || 'all',
      this.reasonFilter(),
      this.onlyUnassigned(),
    ),
  );
  readonly orderedRows = computed(() =>
    [...this.filteredRows()].sort((a, b) =>
      this.sort() === 'duration'
        ? b.event.seconds - a.event.seconds || b.event.start - a.event.start
        : b.event.start - a.event.start,
    ),
  );
  readonly rows = computed(() =>
    this.orderedRows().slice(this.page() * 50, (this.page() + 1) * 50),
  );
  readonly exportRows = computed(() =>
    this.insights() ? reviewEventRows(this.ready(), 'all') : this.orderedRows(),
  );
  readonly pages = computed(() => Math.max(1, Math.ceil(this.filteredRows().length / 50)));
  readonly breakdown = computed(() =>
    reasonBreakdown(this.insights() ? this.ready() : this.reviewPeriods()),
  );
  readonly reasonLabel = computed(() =>
    this.reasonFilter() === 'unassigned'
      ? 'Unassigned'
      : reasonName(this.reasonFilter() as import('../model/downtime-review').DowntimeReason),
  );
  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      this.days.set(params.get('days') === '31' ? 31 : 7);
      this.selectedDay.set(params.get('day') || 'all');
      this.reasonFilter.set(params.get('reason') || '');
      this.onlyUnassigned.set(params.get('unassigned') === 'true');
      this.page.set(0);
    });
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.generation++;
    });
    effect(() => {
      if (this.page() >= this.pages()) this.page.set(this.pages() - 1);
    });
    effect(() => {
      const id = this.machineId();
      this.generation++;
      this.journal.set(null);
      this.canWrite.set(false);
      this.canPrepare.set(false);
      this.page.set(0);
      this.working.set(false);
      this.progress.set('');
      this.paused.set(false);
      this.stopRequested.set(false);
      this.accessNotice.set('');
      this.selectedDay.set(this.route.snapshot.queryParamMap.get('day') || 'all');
      if (id) void this.load(id);
    });
  }
  async load(id = this.machineId()) {
    const generation = this.generation;
    this.loading.set(true);
    this.error.set('');
    try {
      const result = await this.api.load(id);
      if (generation === this.generation) {
        this.journal.set(result.journal);
        this.canWrite.set(result.canWrite);
        this.canPrepare.set(result.canPrepare);
        this.accessNotice.set(result.notice);
      }
    } catch (e) {
      if (generation === this.generation)
        this.error.set(e instanceof Error ? e.message : 'Could not load downtime review.');
    } finally {
      if (generation === this.generation) this.loading.set(false);
    }
  }
  async prepare() {
    if (this.working() || !this.canPrepare() || !this.missingScope().length) return;
    const generation = this.generation;
    const id = this.machineId();
    const days = this.missingScope().slice().reverse();
    this.working.set(true);
    this.stopRequested.set(false);
    this.paused.set(false);
    this.completedInRun.set(0);
    this.queuedInRun.set(days.length);
    this.error.set('');
    try {
      const result = await runDowntimePreparation({
        days: days.map((report) => report.periodId),
        prepare: (day) => this.api.prepare(id, day),
        isActive: () => !this.destroyed && generation === this.generation,
        shouldPause: () => this.stopRequested(),
        onBatch: (day, batch) => this.progress.set(`${day} · batch ${batch}`),
        onSaved: (journal, completed) => {
          this.journal.set(journal);
          this.completedInRun.set(completed);
        },
      });
      if (result === 'cancelled') return;
      if (result === 'paused') {
        this.paused.set(true);
        return;
      }
      this.notifications.success('Downtime detail is ready.');
    } catch (e) {
      if (generation === this.generation) {
        const message = e instanceof Error ? e.message : 'Could not prepare downtime detail.';
        this.error.set(message);
        this.notifications.failure(message);
      }
    } finally {
      if (generation === this.generation) {
        this.working.set(false);
        this.progress.set('');
      }
    }
  }
  async edit(p: DowntimePeriod, e: DowntimeEvent) {
    if (this.working()) return;
    const generation = this.generation;
    const id = this.machineId();
    const ref = this.dialogs.open(DowntimeReasonDialog, {
      width: '480px',
      maxWidth: '96vw',
      data: {
        event: e,
        readOnly: !this.canWrite(),
        period: p,
        duration: this.duration(e.seconds),
        save: async (change: {
          reasonId: import('../model/downtime-review').DowntimeReason | null;
          note: string;
          expectedRevision: number;
          requestId: string;
        }) =>
          this.api.save(
            id,
            p.periodId,
            e.id,
            change.expectedRevision,
            change.reasonId,
            change.note,
            change.requestId,
          ),
      },
    });
    const j = (await firstValueFrom(ref.afterClosed())) as DowntimeJournal | undefined;
    if (j && generation === this.generation) {
      this.journal.set(j);
      this.error.set('');
      this.notifications.success('Downtime reason saved.');
    }
  }

  readonly duration = downtimeDuration;
  readonly time = downtimeTime;
  csv() {
    downloadDowntimeCsv(
      this.exportRows(),
      this.machineId(),
      this.insights() ? 'all' : this.selectedDay() || 'all',
    );
  }
}
