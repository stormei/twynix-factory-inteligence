import { ReplayTransport } from './replay-transport';
import { ReplayReadings } from './replay-readings';
import {
  Component,
  computed,
  effect,
  input,
  output,
  signal,
  inject,
  DOCUMENT,
  DestroyRef,
  untracked,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { QudtCatalog } from '../../shared/qudt/qudt-catalog';
import type { TimelineMeasurementLane } from './synchronized-timeline-chart';
import {
  stateHistorySegments,
  stateHistoryTransitions,
  type HistoricalStatePoint,
} from '../model/state-history';
import { numericTimelineSeries } from '../model/synchronized-timeline';
import {
  advanceReplay,
  replayEvent,
  replayNumeric,
  replayObservation,
  replayState,
} from '../model/machine-replay';

@Component({
  selector: 'factory-machine-replay',
  imports: [ReplayTransport, ReplayReadings, MatButtonModule],
  templateUrl: './machine-replay.html',
  styleUrl: './machine-replay.scss',
})
export class MachineReplay {
  readonly start = input.required<number>();
  readonly end = input.required<number>();
  readonly historyStart = input.required<number>();
  readonly historyEnd = input.required<number>();
  readonly timezone = input('UTC');
  readonly lanes = input<TimelineMeasurementLane[]>([]);
  readonly states = input<HistoricalStatePoint[]>([]);
  readonly alarms = input<readonly number[]>([]);
  readonly loading = input(false);
  readonly stateError = input('');
  readonly cursor = output<number>();
  readonly closed = output<void>();
  readonly at = signal(0);
  readonly playing = signal(false);
  readonly speed = signal(10);
  private readonly document = inject(DOCUMENT);
  private readonly catalog = inject(QudtCatalog);
  private timer?: ReturnType<typeof setInterval>;
  private lastTick = 0;
  private readonly segments = computed(() =>
    stateHistorySegments(this.states(), this.historyStart(), this.historyEnd()),
  );
  readonly state = computed(() => replayState(this.segments(), this.at()));
  readonly stateSource = computed(() =>
    this.state() ? (replayObservation(this.states(), this.at())?.timestamp ?? null) : null,
  );
  private readonly plotted = computed(() =>
    this.lanes().map((lane) => ({ lane, series: numericTimelineSeries(lane.samples) })),
  );
  readonly hasData = computed(
    () => this.states().length > 0 || this.lanes().some((lane) => lane.samples.length > 0),
  );
  readonly readings = computed(() =>
    this.plotted().map(({ lane, series }) => {
      const point = replayNumeric(series, this.at());
      return {
        id: lane.signal.id,
        name: lane.signal.name,
        status: lane.loading ? 'Loading…' : lane.error ? 'Unavailable' : !point ? 'No data' : '',
        value: point?.value.toFixed(lane.signal.decimals ?? 2) ?? '',
        unit: this.catalog.symbol(lane.signal.quantity?.unit),
        timestamp: point?.timestamp ?? null,
      };
    }),
  );
  private readonly events = computed(() =>
    [
      ...new Set([
        ...stateHistoryTransitions(this.states(), this.start(), this.end()).map(
          (event) => event.timestamp,
        ),
        ...this.alarms(),
      ]),
    ].sort((a, b) => a - b),
  );
  constructor() {
    effect(() => {
      const start = this.start(),
        end = this.end();
      this.loading();
      untracked(() => {
        this.pause();
        this.at.set(Math.max(start, Math.min(end, this.at() || start)));
        this.cursor.emit(this.at());
      });
    });
    const hidden = () => {
      if (this.document.hidden) this.pause();
    };
    this.document.addEventListener('visibilitychange', hidden);
    inject(DestroyRef).onDestroy(() => {
      this.pause();
      this.document.removeEventListener('visibilitychange', hidden);
    });
  }
  pause(): void {
    this.playing.set(false);
    clearInterval(this.timer);
    this.timer = undefined;
  }
  seek(at: number): void {
    this.pause();
    if (!Number.isFinite(at)) return;
    this.at.set(Math.max(this.start(), Math.min(this.end(), at)));
    this.cursor.emit(this.at());
  }
  event(direction: -1 | 1): number | null {
    return replayEvent(this.events(), this.at(), direction, this.start(), this.end());
  }
  step(direction: -1 | 1): void {
    const at = this.event(direction);
    if (at !== null) this.seek(at);
  }
  close(): void {
    this.pause();
    this.closed.emit();
  }
  setSpeed(speed: number): void {
    if ([1, 10, 60].includes(speed)) {
      this.speed.set(speed);
      this.lastTick = performance.now();
    }
  }
  toggle(): void {
    if (this.playing()) {
      this.pause();
      return;
    }
    if (this.loading() || !this.hasData() || this.document.hidden || this.end() <= this.start())
      return;
    if (this.at() >= this.end()) this.seek(this.start());
    this.playing.set(true);
    this.lastTick = performance.now();
    this.timer = setInterval(() => {
      const now = performance.now();
      // Long suspension pauses playback instead of jumping across an unseen incident.
      if (this.document.hidden || now - this.lastTick > 1500) {
        this.pause();
        return;
      }
      this.at.set(
        advanceReplay(this.at(), now - this.lastTick, this.speed(), this.start(), this.end()),
      );
      this.lastTick = now;
      this.cursor.emit(this.at());
      if (this.at() >= this.end()) this.pause();
    }, 100);
  }
  time(ts: number): string {
    return new Intl.DateTimeFormat(undefined, {
      timeZone: this.timezone(),
      hourCycle: 'h23',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(ts);
  }
  dateTime(ts: number): string {
    return new Intl.DateTimeFormat(undefined, {
      timeZone: this.timezone(),
      month: 'short',
      day: 'numeric',
      hourCycle: 'h23',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(ts);
  }
}
