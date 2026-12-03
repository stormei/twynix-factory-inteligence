import { signal } from '@angular/core';
import { Subscription, Subject, timeout } from 'rxjs';
import type { ThingsBoardFactoryApi } from '../../core/api/thingsboard-factory-api';
import type { MachineAlarmsApi } from '../../core/api/machine-alarms';
import type { FactoryAsset, TelemetryDefinition } from '../model/factory-model';
import { alarmTimelineEvents, type MachineAlarm } from '../model/machine-alarms';
import type { HistoricalStatePoint } from '../model/state-history';
import type { NumericHistoryPoint } from '../model/numeric-history';
import { mergeTrendSamples } from '../model/trend-investigation';
import type { TimelineMeasurementLane } from './synchronized-timeline-chart';

/** Bounded reads for one mounted view. These are the coordinator's original signals;
 * live updates use the same instances. There is no shared cache, writer or derived state. */
export class TimelineHistoryReader {
  readonly stateSamples = signal<HistoricalStatePoint[]>([]);
  readonly stateLoading = signal(false);
  readonly stateError = signal('');
  readonly stateLimited = signal(false);
  readonly lanes = signal<TimelineMeasurementLane[]>([]);
  readonly alarms = signal<MachineAlarm[]>([]);
  readonly alarmLoading = signal(false);
  readonly alarmError = signal('');
  readonly alarmLimited = signal(false);
  private subscriptions = new Subscription();
  private generation = 0;
  private readonly alarmCancelled = new Subject<void>();
  private alarmGeneration = 0;
  constructor(
    private readonly api: ThingsBoardFactoryApi,
    private readonly alarmApi: MachineAlarmsApi,
    private readonly bounds: () => { start: number; end: number },
  ) {}
  destroy() {
    this.generation++;
    this.subscriptions.unsubscribe();
    this.alarmGeneration++;
    this.alarmCancelled.next();
    this.alarmCancelled.complete();
  }
  load(machine: FactoryAsset, definitions: TelemetryDefinition[], showAlarms: boolean): void {
    const generation = ++this.generation;
    this.subscriptions.unsubscribe();
    this.subscriptions = new Subscription();

    const { start, end } = this.bounds();
    void this.loadAlarms(machine.id, showAlarms);
    this.stateSamples.set([]);
    this.stateLoading.set(true);
    this.stateError.set('');
    this.stateLimited.set(false);
    this.lanes.set(
      definitions.map((signal) => ({
        signal,
        samples: [],
        loading: true,
        limited: false,
        error: '',
      })),
    );
    this.subscriptions.add(
      this.api
        .loadMachineStateHistory(machine, start, end)
        .pipe(timeout(20000))
        .subscribe({
          next: (history) => {
            if (generation !== this.generation) return;
            this.stateSamples.set(
              mergeTrendSamples(
                history.samples,
                this.stateSamples(),
                this.bounds().start,
                this.bounds().end,
                5000,
              ),
            );
            this.stateLimited.set(history.limited);
            this.stateLoading.set(false);
          },
          error: () => {
            if (generation !== this.generation) return;
            this.stateError.set('State history unavailable');
            this.stateLoading.set(false);
          },
        }),
    );
    definitions.forEach((definition) =>
      this.subscriptions.add(
        this.api
          .loadMeasurementHistory(definition, machine.id, start, end)
          .pipe(timeout(20000))
          .subscribe({
            next: (history) =>
              this.updateLane(generation, definition, history.samples, history.limited, ''),
            error: () => this.updateLane(generation, definition, [], false, 'History unavailable'),
          }),
      ),
    );
  }
  async loadAlarms(id: string, show: boolean): Promise<void> {
    const generation = ++this.alarmGeneration;
    this.alarmCancelled.next();
    this.alarms.set([]);
    this.alarmError.set('');
    this.alarmLimited.set(false);
    this.alarmLoading.set(show);
    if (!show) return;
    const { start, end } = this.bounds();
    const rows: MachineAlarm[] = [];
    try {
      for (let page = 0; page < 4; page++) {
        const result = await this.alarmApi.load(
          id,
          'ANY',
          page,
          start,
          end - 1,
          { sort: 'oldest' },
          this.alarmCancelled,
        );
        if (generation !== this.alarmGeneration) return;
        rows.push(...result.data);
        this.alarms.set(alarmTimelineEvents(rows, start, end));
        if (!result.hasNext) break;
        if (page === 3) this.alarmLimited.set(true);
      }
    } catch {
      if (generation === this.alarmGeneration)
        this.alarmError.set('Alarm history unavailable. Other history is unaffected.');
    } finally {
      if (generation === this.alarmGeneration) this.alarmLoading.set(false);
    }
  }
  private updateLane(
    generation: number,
    definition: TelemetryDefinition,
    samples: NumericHistoryPoint[],
    limited: boolean,
    error: string,
  ): void {
    if (generation !== this.generation) return;
    this.lanes.update((lanes) =>
      lanes.map((lane) =>
        lane.signal.id === definition.id
          ? {
              ...lane,
              samples: mergeTrendSamples(
                samples,
                lane.samples,
                this.bounds().start,
                this.bounds().end,
                1000,
              ),
              limited: limited || lane.limited,
              error,
              loading: false,
            }
          : lane,
      ),
    );
  }
}
