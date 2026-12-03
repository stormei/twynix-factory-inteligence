import { Injectable, inject, signal } from '@angular/core';
import { Subscription, of, from, mergeMap, toArray, switchMap, catchError, timeout } from 'rxjs';
import { ThingsBoardFactoryApi, type TelemetryPoint } from '../../core/api/thingsboard-factory-api';
import { ThingsBoardRealtime } from '../../core/realtime/thingsboard-realtime';
import type { TelemetrySubscriptionGroup } from '../../core/realtime/telemetry-subscriptions';
import type { TelemetryDefinition } from '../model/factory-model';
export interface FloorReading {
  definition: TelemetryDefinition;
  point: TelemetryPoint | null;
}
/** View-scoped transport. One grouped telemetry socket for the visible floor widgets. */
@Injectable()
export class FloorTelemetry {
  private readonly api = inject(ThingsBoardFactoryApi);
  private readonly realtime = inject(ThingsBoardRealtime);
  readonly readings = signal<Record<string, FloorReading>>({});
  readonly loading = signal(false);
  readonly error = signal('');
  connect(bindings: Array<{ machineId: string; signalId: string }>): Subscription {
    const owner = new Subscription();
    this.readings.set({});
    this.error.set('');
    this.loading.set(!!bindings.length);
    const ids = [...new Set(bindings.map((b) => b.machineId))];
    owner.add(
      from(ids)
        .pipe(
          mergeMap(
            (id) =>
              this.api.loadMachine(id).pipe(
                switchMap((machine) =>
                  this.api.loadMachineMeasurements(
                    machine,
                    new Set(bindings.filter((b) => b.machineId === id).map((b) => b.signalId)),
                  ),
                ),
                timeout(15000),
                toArray(),
                switchMap((rows) =>
                  of(
                    rows.flatMap((readings) =>
                      readings.map((r) => ({ ...r, logicalId: id + '/' + r.signal.id })),
                    ),
                  ),
                ),
                catchError(() => {
                  this.error.set('Some measurement sources are unavailable.');
                  return of([]);
                }),
              ),
            4,
          ),
          toArray(),
        )
        .subscribe({
          next: (batches) => {
            const readings = batches.flat();
            const groups = new Map<string, TelemetrySubscriptionGroup>();
            const values: Record<string, FloorReading> = {};
            for (const r of readings) {
              values[r.logicalId] = { definition: r.signal, point: r.point };
              if (!r.source) {
                this.error.set('Some measurement sources are unavailable.');
                continue;
              }
              const key = r.source.entityType + '/' + r.source.id;
              let group = groups.get(key);
              if (!group) {
                group = { entity: r.source, keys: [], signals: [] };
                groups.set(key, group);
              }
              if (!group.keys.includes(r.signal.key)) group.keys.push(r.signal.key);
              group.signals.push({ id: r.logicalId, key: r.signal.key });
            }
            this.readings.set(values);
            this.loading.set(false);
            owner.add(
              this.realtime.subscribe([...groups.values()]).subscribe((event) => {
                if (event.type === 'connection') {
                  if (event.state !== 'connected')
                    this.error.set('Measurement connection: ' + event.state);
                  else this.error.set('');
                  return;
                }
                this.readings.update((current) => {
                  const next = { ...current };
                  for (const id of event.signalIds) {
                    const reading = current[id];
                    if (!reading || event.timestamp < (reading.point?.timestamp ?? 0)) continue;
                    const value = this.api.parseRealtimeValue(
                      event.value,
                      reading.definition.dataType,
                    );
                    if (value !== null)
                      next[id] = { ...reading, point: { value, timestamp: event.timestamp } };
                  }
                  return next;
                });
              }),
            );
          },
          error: () => {
            this.loading.set(false);
            this.error.set('Could not load measurements.');
          },
        }),
    );
    return owner;
  }
}
