import { RouterLink } from '@angular/router';
import {
  AvailabilityProvisioning,
  type AvailabilitySetupStatus,
} from '../../core/api/availability-provisioning.js';
import {
  Component,
  computed,
  effect,
  DestroyRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { DecimalPipe, DatePipe } from '@angular/common';
import { MatTooltipModule } from '@angular/material/tooltip';
import { VisStateTimeline } from './vis-state-timeline.js';
import { StateHistoryChart } from './state-history-chart';
import type { HistoricalStatePoint } from '../model/state-history.js';
import {
  availabilityPresentation,
  type AvailabilityReading,
  type AvailabilityReport,
} from '../model/availability-report.js';
@Component({
  selector: 'factory-availability-widget',
  imports: [
    RouterLink,
    DecimalPipe,
    DatePipe,
    MatTooltipModule,
    StateHistoryChart,
    VisStateTimeline,
  ],
  host: { '[class.compact]': 'compact()' },
  templateUrl: './availability-widget.html',
  styleUrl: './availability-widget.scss',
})
export class AvailabilityWidget {
  readonly machineId = input('');
  readonly readOnly = input(false);
  private readonly provisioning = inject(AvailabilityProvisioning);
  protected readonly setupRetry = signal(0);
  protected readonly setupStatus = signal<AvailabilitySetupStatus | null>(null);
  protected readonly setupLoading = signal(false);
  protected readonly setupError = signal('');
  protected readonly emptyLabel = computed(() => {
    if (this.error()) return this.error();
    if (this.reading() && this.view().report) return this.view().label;
    if (this.setupLoading()) return 'Checking availability setup…';
    if (this.setupError()) return this.setupError();
    const setup = this.setupStatus();
    return setup?.configured
      ? setup.message.startsWith('Configured')
        ? 'Waiting for the first availability report'
        : setup.message
      : setup?.message === 'Not configured'
        ? 'Availability is not enabled'
        : setup?.message || this.view().label;
  });
  protected retrySetup() {
    this.setupRetry.update((v) => v + 1);
  }
  readonly timelineMode = input(false);
  readonly compact = input(false);
  readonly reading = input<AvailabilityReading | null>(null);
  readonly loading = input(false);
  readonly error = input('');
  readonly preview = input(false);
  readonly target = input<number | undefined>();
  readonly currentState = input<HistoricalStatePoint | null>(null);
  readonly samples = input<HistoricalStatePoint[]>([]);
  readonly historyStart = input(0);
  readonly historyEnd = input(0);
  readonly historyLoading = input(false);
  readonly historyError = input('');
  readonly historyLimited = input(false);
  readonly historyMinutes = input(15);
  readonly requestHistory = output<void>();
  readonly expandedChange = output<boolean>();
  readonly rangeChange = output<Event>();
  private readonly visTimeline = viewChild(VisStateTimeline);
  protected readonly timelinePaused = computed(() => this.visTimeline()?.paused() ?? false);
  protected toggleTimelinePaused(): void {
    this.visTimeline()?.togglePaused();
  }
  private readonly stateTimeline = viewChild(StateHistoryChart);
  protected zoomHistory(factor: number): void {
    if (this.timelineMode()) this.visTimeline()?.zoom(factor);
    else if (factor < 1) this.stateTimeline()?.zoomIn();
    else this.stateTimeline()?.zoomOut();
  }
  protected resetHistoryZoom(): void {
    if (this.timelineMode()) this.visTimeline()?.resetZoom();
    else this.stateTimeline()?.resetZoom();
  }
  protected readonly timelineOpen = signal(false);
  protected toggleTimeline(event: Event): void {
    const open = (event.target as HTMLDetailsElement).open;
    this.timelineOpen.set(open);
    this.expandedChange.emit(open);
    if (open) this.requestHistory.emit();
  }
  protected readonly hovered = signal<string | null>(null);
  protected readonly focused = signal<string | null>(null);
  protected readonly highlighted = computed(() => this.hovered() ?? this.focused());
  protected exactDuration(seconds: number): string {
    const whole = Math.floor(seconds);
    return `${Math.floor(whole / 3600)}h ${Math.floor((whole % 3600) / 60)}m ${whole % 60}s`;
  }
  private readonly now = signal(Date.now());
  private readonly missingReport = computed(() => !this.view().report);
  protected readonly view = computed(() => {
    if (!this.preview()) return availabilityPresentation(this.reading(), this.now());
    // Editor-only fixture; never publish sample values or calculate operational KPIs here.
    const report: AvailabilityReport = {
      periodId: '2026-01-01',
      timezone: 'UTC',
      periodStart: 0,
      periodEnd: 21600000,
      calculatedAt: 21600000,
      scheduledSeconds: 21600,
      uptimeSeconds: 17280,
      downtimeSeconds: 4320,
      unknownSeconds: 0,
      pendingSeconds: 0,
      status: 'COMPLETE',
      availabilityValid: true,
      availabilityPercent: 80,
      coveragePercent: 100,
    };
    return { report, label: 'Sample data', percentage: 80 };
  });
  constructor() {
    effect((onCleanup) => {
      const id = this.machineId();
      const missing = this.missingReport();
      this.setupRetry();
      const loading = this.loading();
      const preview = this.preview();
      let active = true;
      onCleanup(() => {
        active = false;
      });
      this.setupStatus.set(null);
      this.setupError.set('');
      this.setupLoading.set(false);
      if (!id || !missing || loading || preview) return;
      this.setupLoading.set(true);
      void this.provisioning
        .inspect(id)
        .then((status) => {
          if (active) this.setupStatus.set(status);
        })
        .catch(() => {
          if (active) this.setupError.set('Availability setup could not be verified.');
        })
        .finally(() => {
          if (active) this.setupLoading.set(false);
        });
    });
    const timer = setInterval(() => this.now.set(Date.now()), 10000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }
  protected duration(seconds: number): string {
    const minutes = Math.floor(seconds / 60);
    return minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes}m`;
  }
  protected readonly statusHint = computed(() => {
    switch (this.view().label) {
      case 'Incomplete data':
        return 'Availability is unavailable while scheduled time has missing state data.';
      case 'Calculating':
        return 'ThingsBoard is processing the remaining scheduled time.';
      case 'Outdated data':
        return 'The last report is no longer current.';
      default:
        return this.view().label;
    }
  });
  protected readonly segments = computed(() => {
    const r = this.view().report;
    if (!r) return [];
    return [
      { label: 'Running', seconds: r.uptimeSeconds, kind: 'uptime' },
      { label: 'Downtime', seconds: r.downtimeSeconds, kind: 'downtime' },
      { label: 'No data', seconds: r.unknownSeconds, kind: 'unknown' },
      { label: 'Calculating', seconds: r.pendingSeconds, kind: 'pending' },
    ].map((s) => ({
      ...s,
      width: r.scheduledSeconds ? (s.seconds / r.scheduledSeconds) * 100 : 0,
    }));
  });
}
