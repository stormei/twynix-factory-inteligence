import { TimelineHistoryReader } from './timeline-history-reader';
import { TrendLiveSession } from './trend-live-session';
import { TimelineHistoryStatus } from './timeline-history-status';
import { TimelineIntervalList } from './timeline-interval-list';
import { TimelineAlarmEvents } from './timeline-alarm-events';
import {
  timelineRangeCaption,
  timelineTime,
  timelineDateTime,
  intervalDuration,
} from './timeline-display-format';
import { timelineCsvDownload } from './timeline-csv-download';
import { WorkspaceContext } from '../../core/config/workspace-context';
import { MachineReplay } from './machine-replay';
import {
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
  viewChild,
  ElementRef,
  Injector,
  afterNextRender,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ThingsBoardRealtime } from '../../core/realtime/thingsboard-realtime';
import { mergeTrendSamples } from '../model/trend-investigation';
import { stateHistorySamples } from '../model/state-history';
import { TrendMeasurementPicker } from './trend-measurement-picker';
import { QudtCatalog } from '../../shared/qudt/qudt-catalog';
import { OperationNotifications } from '../../shared/ui/operation-snackbar';
import { MatButtonModule } from '@angular/material/button';
import { Temporal } from 'temporal-polyfill';
import { ThingsBoardFactoryApi } from '../../core/api/thingsboard-factory-api.js';
import type { FactoryAsset, TelemetryDefinition } from '../model/factory-model.js';
import { stateHistorySegments, type StateHistorySegment } from '../model/state-history.js';
import { MACHINE_STATES } from '../model/factory-model.js';
import { numericHistorySamples } from '../model/numeric-history.js';
import {
  scheduleTimelineBands,
  timelineViewPreferences,
  timelineFocusWindow,
} from '../model/synchronized-timeline.js';
import { SynchronizedTimelineChart } from './synchronized-timeline-chart.js';
import { MatDialog } from '@angular/material/dialog';
import { AlarmDetailDialog } from '../operations/alarm-detail-dialog';
import { MachineAlarmsApi } from '../../core/api/machine-alarms';
import { type MachineAlarm } from '../model/machine-alarms';
import { QudtUnitSymbol } from '../../shared/qudt/qudt-unit-symbol.js';

@Component({
  selector: 'factory-machine-timeline',
  imports: [
    NgTemplateOutlet,
    FormsModule,
    SynchronizedTimelineChart,
    QudtUnitSymbol,
    MatButtonModule,
    MachineReplay,
    TimelineHistoryStatus,
    TimelineIntervalList,
    TimelineAlarmEvents,
  ],
  templateUrl: './machine-timeline.html',
  styleUrls: ['./machine-timeline.scss', './asset-trends.scss'],
})
export class MachineTimeline {
  readonly machine = input.required<FactoryAsset>();
  readonly diagnostic = input(false);
  readonly initialSignals = input<string[] | null>(null);
  readonly initialStart = input(0);
  readonly initialEnd = input(0);
  private readonly context = inject(WorkspaceContext);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly api = inject(ThingsBoardFactoryApi);
  private readonly alarmApi = inject(MachineAlarmsApi);
  private readonly dialogs = inject(MatDialog);
  private readonly realtime = inject(ThingsBoardRealtime);
  private readonly catalog = inject(QudtCatalog);
  private readonly notifications = inject(OperationNotifications);
  private readonly history = new TimelineHistoryReader(this.api, this.alarmApi, () => ({
    start: this.start(),
    end: this.end(),
  }));
  protected readonly following = signal(false);
  protected readonly replayOpen = signal(false);
  protected readonly replayTime = signal<number | null>(null);
  protected readonly replayAlarmTimes = computed(() =>
    this.alarms().map((alarm) => alarm.createdTime),
  );
  private readonly replay = viewChild(MachineReplay);
  protected toggleReplay(): void {
    this.pause();
    this.replayOpen.update((open) => !open);
    this.replayTime.set(null);
  }
  private readonly replayToggle = viewChild('replayToggle', {
    read: ElementRef,
  });
  protected closeReplay(restoreFocus = false): void {
    this.replayOpen.set(false);
    this.replayTime.set(null);
    if (restoreFocus) this.replayToggle()?.nativeElement.focus();
  }
  protected seekReplay(at: number): void {
    this.replay()?.seek(at);
  }
  protected readonly connection = signal('Paused');
  protected readonly selectedAlarm = signal<MachineAlarm | null>(null);
  private readonly liveSession = new TrendLiveSession(
    this.api,
    this.realtime,
    this.notifications,
    this.following,
    this.connection,
  );
  private csvUrl = '';
  protected readonly zoomRange = signal<{ start: number; end: number } | null>(null);
  protected readonly displayedRange = computed(
    () => this.zoomRange() ?? { start: this.start(), end: this.end() },
  );
  protected readonly limitedHistory = computed(
    () => this.stateLimited() || this.lanes().some((lane) => lane.limited),
  );
  protected readonly exportAvailable = computed(
    () =>
      !this.historyLoading() &&
      this.lanes().some((lane) =>
        lane.samples.some(
          (point) =>
            point.timestamp >= this.displayedRange().start &&
            point.timestamp <= this.displayedRange().end,
        ),
      ),
  );
  protected readonly rangeCaption = computed(() =>
    timelineRangeCaption(this.displayedRange(), this.timezone()),
  );
  protected onZoom(range: { start: number; end: number }) {
    if (!this.diagnostic()) return;
    this.pause();
    this.replay()?.pause();
    this.zoomRange.set(range);
  }
  protected pickMeasurements() {
    this.replay()?.pause();
    this.dialogs
      .open(TrendMeasurementPicker, {
        data: { measurements: this.measurements(), selected: this.selected() },
        width: '480px',
        maxWidth: 'calc(100vw - 32px)',
        panelClass: ['twx-app-dialog', 'twx-modal'],
      })
      .afterClosed()
      .subscribe((ids: string[] | undefined) => {
        if (!ids) return;
        this.pause();
        this.selected.set(
          [...new Set(ids)]
            .filter((id) => this.measurements().some((item) => item.id === id))
            .slice(0, 3),
        );
        this.savePreferences();
        this.load();
      });
  }
  protected pause() {
    this.liveSession.pause();
  }
  protected toggleLive() {
    this.closeReplay();
    if (this.following()) {
      this.pause();
      return;
    }
    this.pause();
    this.selectedAlarm.set(null);
    this.following.set(true);
    const liveSpan = this.minutes()
      ? this.minutes() * 60000
      : Math.min(86400000, this.end() - this.start());
    const now = Date.now();
    this.setBounds(now - liveSpan, now);
    const machine = this.machine();
    const state = machine.model.telemetry.find(
      (item) =>
        machine.model.capabilities.stateMonitoring?.enabled &&
        item.id === machine.model.capabilities.stateMonitoring.signal &&
        !item.entityId &&
        item.key === 'machineState',
    );
    const definitions = [
      ...this.measurements().filter((item) => this.selected().includes(item.id)),
      ...(state ? [state] : []),
    ];
    if (!definitions.length) {
      this.pause();
      this.notifications.warning('Select a measurement to follow live.');
      return;
    }
    this.liveSession.start({
      machineId: machine.id,
      definitions,
      span: liveSpan,
      sample: (event) => {
        const end = Date.now(),
          start = end - liveSpan;
        if (event.timestamp > end + 60000) return;
        if (state && event.signalIds.includes(state.id)) {
          const samples = stateHistorySamples(
            [{ ts: event.timestamp, value: event.value }],
            start,
            end,
          );
          if (this.stateSamples().length >= 5000) this.stateLimited.set(true);
          this.stateSamples.update((current) =>
            mergeTrendSamples(current, samples, start, end, 5000),
          );
        }
        const samples = numericHistorySamples(
          [{ ts: event.timestamp, value: event.value }],
          start,
          end,
        );
        if (!samples.length) return;
        this.lanes.update((lanes) =>
          lanes.map((lane) =>
            event.signalIds.includes(lane.signal.id)
              ? {
                  ...lane,
                  samples: mergeTrendSamples(lane.samples, samples, start, end, 1000),
                  limited: lane.limited || lane.samples.length >= 1000,
                }
              : lane,
          ),
        );
      },
      reconnected: () => this.load(),
      advance: (start, end) => {
        this.zoomRange.set(null);
        this.start.set(start);
        this.end.set(end);
      },
      refreshAlarms: () => {
        void this.loadAlarms();
      },
    });
  }

  protected focusAlarm(alarm: MachineAlarm) {
    this.pause();
    this.selectedAlarm.set(alarm);
    this.minutes.set(0);
    this.setBounds(
      Math.max(0, alarm.createdTime - 300000),
      Math.min(Date.now(), alarm.createdTime + 300000),
    );
  }
  protected loadVisibleRange() {
    this.pause();
    const range = this.chart()?.visibleRange();
    if (!range) return;
    this.minutes.set(0);
    this.setBounds(range.start, range.end);
  }
  protected async copyLink() {
    this.pause();
    this.replay()?.pause();
    const range = this.chart()?.visibleRange() ?? { start: this.start(), end: this.end() };
    const url = new URL('/machines/' + encodeURIComponent(this.machine().id), location.origin);
    url.searchParams.set('view', 'trends');
    url.searchParams.set('from', String(range.start));
    url.searchParams.set('to', String(range.end));
    url.searchParams.set('signals', JSON.stringify(this.selected()));
    try {
      await navigator.clipboard.writeText(url.toString());
      this.notifications.success('Trend link copied');
    } catch {
      this.notifications.failure('Could not copy the link. Clipboard access is unavailable.');
    }
  }
  protected exportCsv(event: MouseEvent) {
    if (!this.exportAvailable() || !(event.currentTarget instanceof HTMLAnchorElement)) {
      event.preventDefault();
      return;
    }
    this.pause();
    this.replay()?.pause();
    const range = this.chart()?.visibleRange() ?? this.displayedRange();
    this.csvUrl = timelineCsvDownload(
      event.currentTarget,
      this.lanes(),
      range,
      (unit) => this.catalog.symbol(unit),
      this.csvUrl,
    );
  }

  protected readonly states = MACHINE_STATES;
  protected readonly intervalFilter = signal('ALL');
  protected readonly intervalOrder = signal<'recent' | 'longest'>('recent');
  protected readonly intervalLimit = signal(50);
  protected readonly selectedInterval = signal<StateHistorySegment | null>(null);
  protected readonly detailOrigin = signal<{ start: number; end: number; minutes: number } | null>(
    null,
  );
  private readonly chart = viewChild(SynchronizedTimelineChart);
  protected readonly intervals = computed(() =>
    this.stateLoading() || this.stateError()
      ? []
      : stateHistorySegments(this.stateSamples(), this.start(), this.end()),
  );
  protected readonly filteredIntervals = computed(() => {
    const filter = this.intervalFilter();
    const rows = this.intervals().filter(
      (row) =>
        filter === 'ALL' || (filter === 'UNKNOWN' ? row.state === null : row.state === filter),
    );
    return rows.sort(
      this.intervalOrder() === 'longest'
        ? (a, b) => b.end - b.start - (a.end - a.start) || b.start - a.start
        : (a, b) => b.start - a.start,
    );
  });
  protected focusInterval(interval: StateHistorySegment) {
    const window = timelineFocusWindow(interval, this.start(), this.end());
    if (!window) return;
    if (this.stateLimited() || this.lanes().some((lane) => lane.limited)) {
      if (!this.detailOrigin())
        this.detailOrigin.set({ start: this.start(), end: this.end(), minutes: this.minutes() });
      this.minutes.set(0);
      this.setBounds(window.start, window.end);
      this.selectedInterval.set(interval);
    } else {
      this.selectedInterval.set(interval);
      this.chart()?.focusInterval(interval);
    }
    afterNextRender(
      () => {
        const host = this.host.nativeElement;
        host.querySelector<HTMLElement>('.interval-focus')?.focus({ preventScroll: true });
        host.scrollIntoView({
          block: 'start',
          behavior: host.ownerDocument.defaultView?.matchMedia('(prefers-reduced-motion: reduce)')
            .matches
            ? 'auto'
            : 'smooth',
        });
      },
      { injector: this.injector },
    );
  }
  protected clearIntervalFocus() {
    const origin = this.detailOrigin();
    this.selectedInterval.set(null);
    this.detailOrigin.set(null);
    if (origin) {
      this.minutes.set(origin.minutes);
      this.setBounds(origin.start, origin.end);
    } else this.chart()?.resetZoom();
    afterNextRender(
      () =>
        this.host.nativeElement
          .querySelector<HTMLButtonElement>('.timeline-reset')
          ?.focus({ preventScroll: true }),
      { injector: this.injector },
    );
  }
  protected readonly intervalDuration = intervalDuration;
  protected formatIntervalTime(ts: number) {
    return timelineDateTime(ts, this.timezone());
  }
  protected changeIntervalFilter(value: string) {
    this.intervalFilter.set(value);
    this.intervalLimit.set(50);
  }
  protected readonly showAlarms = signal(false);
  protected readonly alarms = this.history.alarms;
  protected readonly alarmLoading = this.history.alarmLoading;
  protected readonly alarmError = this.history.alarmError;
  protected readonly alarmLimited = this.history.alarmLimited;
  protected readonly selected = signal<string[]>([]);
  protected readonly measurementSearch = signal('');
  protected readonly minutes = signal(60);
  protected readonly start = signal(0);
  protected readonly end = signal(0);
  protected readonly rangeError = signal('');
  protected readonly stateSamples = this.history.stateSamples;
  protected readonly stateLoading = this.history.stateLoading;
  protected readonly stateError = this.history.stateError;
  protected readonly stateLimited = this.history.stateLimited;
  protected readonly lanes = this.history.lanes;
  protected readonly historyLoading = computed(
    () => this.stateLoading() || this.lanes().some((lane) => lane.loading),
  );
  protected readonly timezone = computed(
    () =>
      this.machine().model.productionCalendar?.revisions.at(-1)?.timezone ??
      Intl.DateTimeFormat().resolvedOptions().timeZone,
  );
  protected readonly measurements = computed(() => {
    const model = this.machine().model;
    return model.telemetry.filter(
      (s) =>
        ['number', 'integer'].includes(s.dataType) &&
        ![
          model.capabilities.stateMonitoring?.signal,
          model.capabilities.activityMonitoring?.active,
        ].includes(s.id),
    );
  });
  protected readonly filteredMeasurements = computed(() => {
    const query = this.measurementSearch().trim().toLocaleLowerCase();
    return this.measurements().filter(
      (measurement) =>
        !query || `${measurement.name} ${measurement.id}`.toLocaleLowerCase().includes(query),
    );
  });
  protected readonly schedule = computed(() =>
    scheduleTimelineBands(this.machine().model.productionCalendar, this.start(), this.end()),
  );
  protected readonly hasCalendar = computed(
    () => !!this.machine().model.productionCalendar?.revisions.length,
  );
  protected readonly fromText = signal('');
  protected readonly toText = signal('');
  private machineId = '';
  private initialRange = '';
  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.pause();
      if (this.csvUrl) URL.revokeObjectURL(this.csvUrl);
      this.history.destroy();
    });
    effect(() => {
      const machine = this.machine();
      const range = `${this.initialStart()}:${this.initialEnd()}:${JSON.stringify(this.initialSignals())}`;
      const changedMachine = machine.id !== this.machineId;
      if (changedMachine || range !== this.initialRange) {
        this.closeReplay();
        this.pause();
        this.initialRange = range;
        this.machineId = machine.id;
        const preference = timelineViewPreferences(
          this.context.read((this.diagnostic() ? 'trends:' : 'timeline:') + machine.id),
          this.measurements().map((signal) => signal.id),
        );
        if (changedMachine) {
          this.detailOrigin.set(null);
          this.measurementSearch.set('');
          this.selected.set(preference.selected);
          this.showAlarms.set(this.diagnostic() || preference.alarms);
        }
        if (this.diagnostic() && this.initialSignals() !== null) {
          this.selected.set(
            [...new Set(this.initialSignals()!)]
              .filter((id) => this.measurements().some((item) => item.id === id))
              .slice(0, 3),
          );
        }
        if (
          this.initialStart() > 0 &&
          this.initialEnd() > this.initialStart() &&
          this.initialEnd() - this.initialStart() <= 86400000 &&
          this.initialEnd() <= Date.now() + 60000
        ) {
          this.minutes.set(0);
          this.setBounds(this.initialStart(), this.initialEnd());
        } else this.setRange(preference.minutes);
      }
    });
  }
  protected formatTime(ts: number) {
    return timelineTime(ts, this.timezone(), this.end() - this.start() < 120000);
  }
  protected setRange(minutes: number): void {
    this.pause();
    this.selectedAlarm.set(null);
    this.detailOrigin.set(null);
    this.minutes.set(minutes);
    const now = Date.now();
    this.setBounds(now - minutes * 60000, now);
    this.savePreferences();
  }
  private setBounds(start: number, end: number): void {
    this.rangeError.set('');
    this.zoomRange.set(null);
    this.start.set(start);
    this.end.set(end);
    const text = (ts: number) =>
      Temporal.Instant.fromEpochMilliseconds(Math.floor(ts))
        .toZonedDateTimeISO(this.timezone())
        .toPlainDateTime()
        .toString()
        .slice(0, 16);
    this.fromText.set(text(start));
    this.toText.set(text(end));
    this.load();
  }
  protected applyCustom(popover: HTMLDetailsElement): void {
    try {
      const instant = (text: string) =>
        Temporal.PlainDateTime.from(text).toZonedDateTime(this.timezone(), {
          disambiguation: 'reject',
        }).epochMilliseconds;
      const start = instant(this.fromText());
      const end = instant(this.toText());
      if (end <= start || end - start > 86400000 || end > Date.now() + 60000) throw new Error();
      this.pause();
      this.detailOrigin.set(null);
      this.minutes.set(0);
      this.setBounds(start, end);
      popover.open = false;
    } catch {
      this.rangeError.set(
        'Choose an unambiguous range of up to 24 hours ending no later than now.',
      );
    }
  }
  protected toggleSignal(id: string): void {
    const ids = this.selected();
    if (!ids.includes(id) && ids.length >= 3) return;
    this.selected.set(ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id]);
    this.savePreferences();
    this.load();
  }
  protected refresh(): void {
    this.pause();
    if (this.historyLoading()) return;
    if (this.minutes()) this.setRange(this.minutes());
    else this.load();
  }
  private load(): void {
    this.replay()?.pause();
    this.selectedInterval.set(null);
    this.intervalLimit.set(50);
    this.history.load(
      this.machine(),
      this.measurements().filter((s) => this.selected().includes(s.id)),
      this.showAlarms(),
    );
  }
  protected toggleAlarms(): void {
    this.showAlarms.update((value) => !value);
    this.savePreferences();
    void this.loadAlarms();
  }
  private savePreferences() {
    this.context.write((this.diagnostic() ? 'trends:' : 'timeline:') + this.machine().id, {
      selected: this.selected(),
      minutes: this.minutes() || 60,
      alarms: this.showAlarms(),
    });
  }
  protected inspectAlarm(alarm: MachineAlarm): void {
    this.replay()?.pause();
    const machine = this.machine();
    this.dialogs.open(AlarmDetailDialog, {
      data: {
        alarm: structuredClone(alarm),
        assetId: machine.id,
        assetName: machine.label || machine.name,
      },
      width: '640px',
      maxWidth: 'calc(100vw - 32px)',
      maxHeight: 'calc(100vh - 32px)',
      panelClass: ['twx-app-dialog', 'twx-modal'],
      ariaLabel: 'Alarm details',
    });
  }
  private loadAlarms(): Promise<void> {
    return this.history.loadAlarms(this.machine().id, this.showAlarms());
  }
}
