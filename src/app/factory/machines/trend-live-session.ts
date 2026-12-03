import type { WritableSignal } from '@angular/core';
import { Subscription, forkJoin, of, switchMap, timeout } from 'rxjs';
import type { ThingsBoardFactoryApi } from '../../core/api/thingsboard-factory-api';
import type {
  ThingsBoardRealtime,
  TelemetryRealtimeEvent,
} from '../../core/realtime/thingsboard-realtime';
import { planTelemetrySubscriptions } from '../../core/realtime/telemetry-subscriptions';
import type { OperationNotifications } from '../../shared/ui/operation-snackbar';
import type { TelemetryDefinition } from '../model/factory-model';

interface LiveWindow {
  machineId: string;
  definitions: TelemetryDefinition[];
  span: number;
  sample: (event: Extract<TelemetryRealtimeEvent, { type: 'telemetry' }>) => void;
  reconnected: () => void;
  advance: (start: number, end: number) => void;
  refreshAlarms: () => void;
}

/** One view-owned transport and clock. It uses the coordinator's original signals,
 * never stores telemetry, and stops when that view pauses or is destroyed. */
export class TrendLiveSession {
  private live = new Subscription();
  private timer?: ReturnType<typeof setInterval>;
  constructor(
    private readonly api: ThingsBoardFactoryApi,
    private readonly realtime: ThingsBoardRealtime,
    private readonly notifications: OperationNotifications,
    private readonly following: WritableSignal<boolean>,
    private readonly connection: WritableSignal<string>,
  ) {}
  pause() {
    this.following.set(false);
    this.live.unsubscribe();
    clearInterval(this.timer);
    this.connection.set('Paused');
  }
  start(window: LiveWindow) {
    this.live = new Subscription();
    this.connection.set('Connecting');
    const sources = [
      ...new Map(
        window.definitions.map((item) => [item.entityId ?? window.machineId, item]),
      ).values(),
    ];
    let connectedBefore = false;
    this.live.add(
      (sources.length
        ? forkJoin(sources.map((item) => this.api.resolveTelemetryEntity(item, window.machineId)))
        : of([])
      )
        .pipe(
          timeout(20000),
          switchMap((entities) =>
            this.realtime.subscribe(
              planTelemetrySubscriptions(
                window.machineId,
                window.definitions,
                window.definitions.map((item) => item.id),
                entities,
              ),
            ),
          ),
        )
        .subscribe({
          next: (event) => {
            if (!this.following()) return;
            if (event.type === 'connection') {
              this.connection.set(event.state);
              if (event.state === 'connected') {
                if (connectedBefore) window.reconnected();
                connectedBefore = true;
              }
              return;
            }
            window.sample(event);
          },
          error: () => {
            this.pause();
            this.notifications.failure('Live source unavailable. Try Follow live again.');
          },
        }),
    );
    let ticks = 0;
    this.timer = setInterval(() => {
      const end = Date.now();
      window.advance(end - window.span, end);
      if (++ticks % 60 === 0) window.refreshAlarms();
    }, 1000);
  }
}
