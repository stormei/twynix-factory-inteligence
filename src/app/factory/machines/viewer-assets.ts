import { MonitoringToolbar, type MonitoringView } from '../overview/monitoring-toolbar';
import { AssetDirectoryTable } from './asset-directory-table';
import { measurementOnlyOverview } from '../model/monitoring-profile.js';
import { LocationNavigationState } from '../organization/location-navigation-state';
import { AssetGlyph } from '../../shared/ui/asset-glyph';
import { ViewerWorkspaceStore } from '../../core/config/viewer-workspace';
import { DOCUMENT } from '@angular/core';
import { ViewerAlarmCounts } from '../../core/api/viewer-alarm-counts';
import { toObservable } from '@angular/core/rxjs-interop';
import { distinctUntilChanged, switchMap } from 'rxjs';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { availabilityPresentation } from '../model/availability-report';
import { mergeViewerAssets, viewerAssetPresentation } from '../model/viewer-asset-presentation';
import { DatePipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { Subscription } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  ThingsBoardEntityData,
  MachineOverviewValue,
} from '../../core/realtime/thingsboard-entity-data';
import { StateBadge } from '../../shared/ui/state-badge';

/** Read-only landing page; one existing grouped subscription, no model fan-out. */
@Component({
  selector: 'factory-viewer-assets',
  imports: [
    MonitoringToolbar,
    AssetDirectoryTable,
    AssetGlyph,
    RouterLink,
    MatButtonModule,
    StateBadge,
    DatePipe,
  ],
  template: `
    <factory-monitoring-toolbar
      [search]="search()"
      [mode]="mode()"
      (searchChanged)="search.set($event)"
      (viewChanged)="mode.set($event)"
      (refreshRequested)="retry()"
    />
    @if (workspace.error()) {
      <p role="alert">
        {{ workspace.error() }} <button mat-button (click)="retryAssignments()">Retry</button>
      </p>
    }
    @if (error()) {
      <div class="notice" role="alert">
        {{ error() }}
        <button mat-button (click)="retry()">Retry</button>
      </div>
    }
    @if (loading()) {
      <p role="status">Loading assets…</p>
    }
    @if (mode() === 'list' && filtered().length) {
      <factory-asset-directory-table
        [machines]="filtered()"
        [embedded]="false"
        [now]="now()"
        [sortDescending]="sortDescending()"
        [editorQuery]="{}"
        [canEngineerAssets]="false"
        [canDeleteAssets]="false"
        [canConfigure]="false"
        [canCreateAssets]="false"
        [editableAssets]="noActions"
        [actionChecks]="noActions"
        (sortToggled)="sortDescending.set(!sortDescending())"
      />
    } @else {
      <div class="asset-grid">
        @for (asset of filtered(); track asset.id) {
          <article
            class="asset-tile"
            [attr.data-state]="presentation(asset).canonical"
            [class.stale]="presentation(asset).stale"
          >
            <factory-asset-glyph class="tile-glyph" [kind]="asset.equipmentType" />
            <a class="tile-main" [routerLink]="['/machines', asset.id]">
              <div class="tile-title">
                <strong>{{ asset.label || asset.name || 'Asset' }}</strong
                ><i class="fa-solid fa-arrow-right" aria-hidden="true"></i>
              </div>
              <factory-state-badge [large]="true" [value]="presentation(asset).state" />
              <div class="tile-foot">
                @if (availability(asset); as result) {
                  <span class="tile-availability"
                    ><small>Availability today</small>
                    @if (result.percentage !== null) {
                      <strong>{{ result.percentage.toFixed(1) }}%</strong>
                    } @else {
                      <span>{{ result.label }}</span>
                    }
                  </span>
                }
                <small
                  [class.freshness-warning]="presentation(asset).stale"
                  [title]="
                    asset.machineState?.timestamp
                      ? (asset.machineState!.timestamp | date: 'medium') || ''
                      : ''
                  "
                >
                  @if (presentation(asset).stale) {
                    <i class="fa-solid fa-clock" aria-hidden="true"></i>
                  }
                  {{ presentation(asset).freshness }}
                </small>
              </div>
            </a>
            @if (alarmCounts()[asset.id]; as alarms) {
              @if (alarms.count !== null && alarms.count > 0) {
                <a
                  class="alarm-link"
                  [routerLink]="['/machines', asset.id]"
                  [queryParams]="{ view: 'alarms' }"
                  [title]="'Active alarms · Checked ' + (alarms.readAt | date: 'shortTime')"
                  ><i class="fa-solid fa-bell" aria-hidden="true"></i>{{ alarms.count }} active
                  alarms</a
                >
              } @else if (alarms.count === null) {
                <small class="alarm-unavailable">Alarm check unavailable</small>
              }
            }
          </article>
        } @empty {
          @if (!loading() && !error()) {
            <p>
              {{
                search()
                  ? 'No matching assets.'
                  : 'No assets available. Contact your administrator.'
              }}
            </p>
          }
        }
      </div>
    }
  `,
  styleUrl: './viewer-assets.scss',
})
export class ViewerAssetsPage {
  readonly locations = inject(LocationNavigationState);
  protected readonly workspace = inject(ViewerWorkspaceStore);
  private readonly alarmApi = inject(ViewerAlarmCounts);
  private readonly document = inject(DOCUMENT);
  protected readonly alarmCounts = signal<Record<string, { count: number | null; readAt: number }>>(
    {},
  );
  private alarmRefresh = signal(0);
  private readonly api = inject(ThingsBoardEntityData);
  private readonly router = inject(Router);
  private readonly destroy = inject(DestroyRef);
  protected readonly assets = signal<MachineOverviewValue[]>([]);
  protected readonly search = signal('');
  protected readonly mode = signal<MonitoringView>('tiles');
  protected readonly sortDescending = signal(false);
  protected readonly noActions: Record<string, boolean> = {};
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  private readonly now = signal(Date.now());
  private feed?: Subscription;
  private consideredRedirect = false;
  protected readonly filtered = computed(() => {
    const query = this.search().trim().toLocaleLowerCase();
    return this.assets()
      .filter(
        (a) =>
          this.locations.includes(a.id) &&
          this.workspace.allowsAsset(a.id) &&
          `${a.label || ''} ${a.name || ''}`.toLocaleLowerCase().includes(query),
      )
      .sort(
        (a, b) =>
          (this.sortDescending() ? -1 : 1) *
          (a.label || a.name || '').localeCompare(b.label || b.name || ''),
      );
  });
  constructor() {
    toObservable(
      computed(() =>
        JSON.stringify([
          this.filtered()
            .slice(0, 60)
            .map((a) => a.id),
          this.alarmRefresh(),
        ]),
      ),
    )
      .pipe(
        distinctUntilChanged(),
        switchMap((value) => this.alarmApi.load(JSON.parse(value)[0])),
        takeUntilDestroyed(this.destroy),
      )
      .subscribe((rows) =>
        this.alarmCounts.set(
          Object.fromEntries(rows.map((r) => [r.id, { count: r.count, readAt: r.readAt }])),
        ),
      );
    const alarmTimer = setInterval(() => {
      if (!this.document.hidden) this.alarmRefresh.update((n) => n + 1);
    }, 60000);
    this.destroy.onDestroy(() => clearInterval(alarmTimer));
    void this.workspace
      .ready()
      .then(() => this.retry())
      .catch(() => this.loading.set(false));
    const timer = setInterval(() => this.now.set(Date.now()), 15000);
    this.destroy.onDestroy(() => clearInterval(timer));
  }
  protected presentation(asset: MachineOverviewValue) {
    return viewerAssetPresentation(asset, this.now());
  }
  protected availability(asset: MachineOverviewValue) {
    return measurementOnlyOverview(asset)
      ? null
      : availabilityPresentation(asset.availabilitySummary ?? null, this.now());
  }
  private connected = false;
  protected async retryAssignments() {
    await this.workspace.refresh();
    if (!this.workspace.error()) this.retry();
  }
  protected retry(): void {
    this.feed?.unsubscribe();
    this.error.set('');
    this.loading.set(true);
    this.feed = this.api
      .subscribeMachineOverview(true)
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: (event) => {
          if (event.type === 'connection') {
            this.connected = event.state === 'connected';
            if (event.state === 'unavailable' || event.state === 'reconnecting') {
              this.error.set('Connection interrupted. Readings are last received.');
              if (event.state === 'unavailable') this.loading.set(false);
            }
            return;
          }
          this.assets.update((current) =>
            mergeViewerAssets(
              current,
              event.machines.filter(
                (asset) => this.api.isMachine(asset) || current.some((a) => a.id === asset.id),
              ),
              event.type === 'snapshot',
            ),
          );
          this.error.set(
            this.connected ? '' : 'Live connection unavailable. Showing received readings.',
          );
          this.loading.set(event.type === 'snapshot' && event.loading === true);
          // Never redirect on a partial page or reconnect update.
          if (!this.consideredRedirect && event.type === 'snapshot' && event.loading === false) {
            this.consideredRedirect = true;
            const landing = this.workspace.profile()?.landing;
            if (landing && this.filtered().some((a) => a.id === landing.assetId))
              void this.router.navigate(
                ['/machines', landing.assetId, 'dashboard', landing.dashboardId],
                { replaceUrl: true },
              );
            else if (landing)
              this.error.set(
                'Your assigned landing asset is unavailable. Contact your administrator.',
              );
            else if (!landing && this.filtered().length === 1)
              void this.router.navigate(['/machines', this.filtered()[0]!.id], {
                replaceUrl: true,
              });
          }
        },
        error: () => {
          this.loading.set(false);
          this.error.set('Could not load assets.');
        },
      });
  }
}
