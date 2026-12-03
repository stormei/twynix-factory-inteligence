import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { firstValueFrom, Subscription, timeout } from 'rxjs';
import {
  ThingsBoardFactoryApi,
  type MachineMeasurementReading,
} from '../../core/api/thingsboard-factory-api';
import {
  ThingsBoardEntityData,
  type MachineOverviewValue,
} from '../../core/realtime/thingsboard-entity-data';
import { ThingsBoardRealtime } from '../../core/realtime/thingsboard-realtime';
import { planTelemetrySubscriptions } from '../../core/realtime/telemetry-subscriptions';
import { acceptsCurrentReading } from '../model/current-reading';
import { siteSummary, type SiteWidget } from '../model/site-dashboards';
import type { FactoryAsset } from '../model/factory-model';

/** Callbacks read the page's current authorized scope; async reads retain its load generation. */
export interface SiteDashboardReadContext {
  siteId(): string;
  allowed(): ReadonlySet<string>;
  allowsAsset(id: string): boolean;
  widgets(): SiteWidget[];
  editing(): boolean;
  isCurrent(): boolean;
}

/** Page-scoped presentation reads only. Reuses existing transports; never writes or calculates KPIs. */
@Injectable()
export class SiteDashboardReadings {
  private readonly factory = inject(ThingsBoardFactoryApi);
  private readonly directory = inject(ThingsBoardEntityData);
  private readonly realtime = inject(ThingsBoardRealtime);
  private readonly destroy = inject(DestroyRef);
  readonly models = signal(new Map<string, FactoryAsset>());
  readonly sourceErrors = signal(new Map<string, string>());
  readonly readings = signal(new Map<string, MachineMeasurementReading>());
  readonly rows = signal<MachineOverviewValue[]>([]);
  readonly connection = signal('connecting');
  readonly inventoryLoading = signal(true);
  readonly now = signal(Date.now());
  private sourceSubscription?: Subscription;
  private directorySubscription?: Subscription;
  private clock = window.setInterval(() => this.now.set(Date.now()), 15000);
  constructor() {
    this.destroy.onDestroy(() => {
      clearInterval(this.clock);
      this.pause();
    });
  }
  pause(): void {
    this.sourceSubscription?.unsubscribe();
    this.directorySubscription?.unsubscribe();
  }
  reset(): void {
    this.pause();
    this.models.set(new Map());
    this.sourceErrors.set(new Map());
    this.readings.set(new Map());
    this.rows.set([]);
  }
  watchOverview(context: SiteDashboardReadContext) {
    this.directorySubscription?.unsubscribe();
    if (!context.widgets().some((w) => siteSummary(w.type) || w.type === 'availability')) {
      this.connection.set('not-required');
      this.inventoryLoading.set(false);
      return;
    }
    this.inventoryLoading.set(true);
    this.directorySubscription = this.directory.subscribeMachineOverview(true).subscribe({
      next: (event) => {
        if (event.type === 'connection') {
          this.connection.set(event.state);
          if (event.state === 'unavailable') this.inventoryLoading.set(false);
          return;
        }
        if (event.type === 'snapshot') this.inventoryLoading.set(event.loading ?? false);
        this.rows.update((current) => {
          const byId = new Map((event.type === 'snapshot' ? [] : current).map((a) => [a.id, a]));
          for (const a of event.machines) {
            const old = byId.get(a.id);
            const next = { ...old, ...a };
            for (const key of ['machineState', 'machineActive', 'availabilitySummary'] as const)
              if (
                old?.[key] &&
                a[key] &&
                !acceptsCurrentReading(old[key]!.timestamp, a[key]!.timestamp)
              )
                next[key] = old[key];
            byId.set(a.id, next);
          }
          return [...byId.values()].filter(
            (a) => context.allowed().has(a.id) && context.allowsAsset(a.id),
          );
        });
      },
      error: () => {
        this.connection.set('unavailable');
        this.inventoryLoading.set(false);
      },
    });
  }
  async loadAsset(id: string, context: SiteDashboardReadContext) {
    if (this.models().has(id)) return;
    try {
      if (!context.allowed().has(id) || !context.allowsAsset(id))
        throw new Error('Asset unavailable to this account.');
      const asset = await firstValueFrom(this.factory.loadMachine(id).pipe(timeout(15000)));
      if (context.isCurrent()) this.models.update((m) => new Map(m).set(id, asset));
    } catch (e) {
      if (context.isCurrent()) this.sourceErrors.update((m) => new Map(m).set(id, this.message(e)));
    }
  }
  async loadBindings(context: SiteDashboardReadContext) {
    this.sourceSubscription?.unsubscribe();
    this.readings.set(new Map());
    const widgets = context.widgets();
    const ids = [...new Set(widgets.flatMap((w) => (w.assetId ? [w.assetId] : [])))];
    for (let i = 0; i < ids.length; i += 4) {
      await Promise.all(ids.slice(i, i + 4).map((id) => this.loadAsset(id, context)));
      if (!context.isCurrent() || this.destroy.destroyed) return;
    }
    const all: Array<{ assetId: string; reading: MachineMeasurementReading }> = [];
    for (let i = 0; i < ids.length; i += 4) {
      await Promise.all(
        ids.slice(i, i + 4).map(async (id) => {
          const asset = this.models().get(id);
          if (!asset) return;
          const wanted = new Set(
            widgets
              .filter((w) => w.assetId === id && w.measurementId && w.type !== 'availability')
              .map((w) => w.measurementId!),
          );
          try {
            const rows = await firstValueFrom(
              this.factory.loadMachineMeasurements(asset, wanted, true).pipe(timeout(15000)),
            );
            for (const reading of rows) all.push({ assetId: id, reading });
          } catch {
            if (context.isCurrent() && !this.destroy.destroyed)
              this.sourceErrors.update((m) => new Map(m).set(id, 'Measurement unavailable'));
          }
        }),
      );
      if (!context.isCurrent() || this.destroy.destroyed) return;
    }
    if (context.editing()) return;
    this.readings.set(new Map(all.map((x) => [x.assetId + '/' + x.reading.signal.id, x.reading])));
    const usable = all.filter((x) => x.reading.source);
    if (!usable.length) return;
    const definitions = usable.map((x) => ({
      ...x.reading.signal,
      id: x.assetId + '/' + x.reading.signal.id,
      entityId: x.reading.source!.id,
    }));
    const groups = planTelemetrySubscriptions(
      context.siteId(),
      definitions,
      definitions.map((s) => s.id),
      usable.map((x) => x.reading.source!),
    );
    this.sourceSubscription = this.realtime.subscribe(groups).subscribe((event) => {
      if (event.type === 'connection') {
        if (!widgets.some((w) => siteSummary(w.type) || w.type === 'availability'))
          this.connection.set(event.state);
        return;
      }
      this.readings.update((rows) => {
        const next = new Map(rows);
        for (const id of event.signalIds) {
          const old = next.get(id);
          if (!old || !acceptsCurrentReading(old.point?.timestamp, event.timestamp)) continue;
          const value = this.factory.parseRealtimeValue(event.value, old.signal.dataType);
          if (value !== null)
            next.set(id, { ...old, point: { value, timestamp: event.timestamp } });
        }
        return next;
      });
    });
  }
  private message(e: unknown) {
    return e instanceof Error
      ? e.message
      : 'Could not load site dashboards. Retry or check your access.';
  }
}
