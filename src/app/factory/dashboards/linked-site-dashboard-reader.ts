import { DashboardScopeEmpty } from './dashboard-scope-empty';
import { emptySummaryScope } from '../model/dashboard-read-presentation';
import { WorkflowReturn } from '../../core/layout/workflow-return';
import { Component, DestroyRef, computed, effect, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { AuthSession } from '../../core/auth/auth-session';
import { ViewerWorkspaceStore } from '../../core/config/viewer-workspace';
import { EquipmentHierarchyApi } from '../../core/api/equipment-hierarchy';
import { SiteDashboardsApi } from '../../core/api/site-dashboards';
import {
  SiteDashboardReadings,
  type SiteDashboardReadContext,
} from '../site-dashboards/site-dashboard-readings';
import { SiteDashboardCanvas } from '../site-dashboards/site-dashboard-canvas';
import { readLinkedSiteDashboard } from '../model/linked-dashboard';
import { dashboardScopeLabel, type SiteDashboard } from '../model/site-dashboards';
import type { AssetDashboardLaunch } from '../model/asset-dashboard-launch';
/** Embedded read mode only. Rendering and transports are the existing Site dashboard implementations. */
@Component({
  selector: 'factory-linked-site-dashboard-reader',
  imports: [MatButtonModule, SiteDashboardCanvas, DashboardScopeEmpty],
  providers: [SiteDashboardReadings],
  template: `
    @if (busy()) {
      <section class="state-panel" role="status">Loading dashboard…</section>
    } @else if (error()) {
      <section class="state-panel" role="alert">
        {{ error() }} <button mat-button (click)="load()">Retry</button>
      </section>
    } @else if (emptyScope()) {
      <factory-dashboard-scope-empty
        [location]="ownerName()"
        [manageLocations]="access.canConfigure()"
        [editHref]="
          editable() ? ['/dashboards', reference().ownerId, reference().dashboardId] : null
        "
        [editQuery]="{ edit: '1', returnTo: workflow.editorQuery().returnTo }"
      />
    } @else if (dashboard(); as selected) {
      <div class="source-context" role="status">Sources: {{ scope() }}</div>
      @if (live.connection() === 'unavailable' || live.connection() === 'reconnecting') {
        <p role="status">
          {{ live.connection() === 'unavailable' ? 'Live data unavailable' : 'Reconnecting…' }}
        </p>
      }
      <factory-site-dashboard-canvas
        [widgets]="selected.widgets"
        [models]="live.models()"
        [sourceErrors]="live.sourceErrors()"
        [readings]="live.readings()"
        [rows]="rows()"
        [now]="live.now()"
      />
    }
  `,
  styles: '.source-context { color:var(--tx-text-muted);font-size:12px;margin:0 0 16px; }',
})
export class LinkedSiteDashboardReader {
  readonly reference = input.required<AssetDashboardLaunch>();
  readonly live = inject(SiteDashboardReadings);
  private readonly api = inject(SiteDashboardsApi);
  private readonly hierarchy = inject(EquipmentHierarchyApi);
  readonly access = inject(AuthSession);
  readonly workflow = inject(WorkflowReturn);
  readonly editable = signal(false);
  readonly ownerName = signal('This site');
  readonly emptyScope = signal(false);
  private readonly profile = inject(ViewerWorkspaceStore);
  private readonly destroy = inject(DestroyRef);
  readonly busy = signal(true);
  readonly error = signal('');
  readonly scope = signal('');
  readonly dashboard = signal<SiteDashboard | null>(null);
  private allowed = new Set<string>();
  private generation = 0;
  readonly rows = computed(() =>
    this.live.rows().filter((a) => this.allowed.has(a.id) && this.profile.allowsAsset(a.id)),
  );
  constructor() {
    effect(() => {
      this.reference();
      void this.load();
    });
    this.destroy.onDestroy(() => {
      this.generation++;
      this.live.pause();
    });
  }
  async load() {
    const generation = ++this.generation,
      ref = this.reference();
    this.live.reset();
    this.busy.set(true);
    this.error.set('');
    this.emptyScope.set(false);
    this.editable.set(false);
    this.dashboard.set(null);
    const current = () => generation === this.generation && !this.destroy.destroyed;
    try {
      if (this.access.viewerMode()) await this.profile.ready();
      const hierarchy = await this.hierarchy.load();
      if (!current()) return;
      const loaded = await this.api.load(ref.ownerId);
      if (!current()) return;
      const read = readLinkedSiteDashboard(
        loaded.value,
        hierarchy,
        ref.ownerId,
        ref.dashboardId,
        this.access.viewerMode(),
        (id) => this.profile.allowsAsset(id),
        (id, d) => this.profile.allowsDashboard(id, d),
      );
      this.allowed = read.allowed;
      this.ownerName.set(read.ownerName);
      this.emptyScope.set(emptySummaryScope(read.dashboard.widgets, read.allowed));
      if (this.emptyScope())
        void this.access.canEditAsset(ref.ownerId).then((allowed) => {
          if (current()) this.editable.set(allowed);
        });
      this.dashboard.set(read.dashboard);
      this.scope.set(dashboardScopeLabel(read.dashboard, hierarchy));
      this.busy.set(false);
      const context: SiteDashboardReadContext = {
        siteId: () => ref.ownerId,
        allowed: () => this.allowed,
        allowsAsset: (id) => this.profile.allowsAsset(id),
        widgets: () => read.dashboard.widgets,
        editing: () => false,
        isCurrent: current,
      };
      this.live.watchOverview(context);
      await this.live.loadBindings(context);
    } catch (error) {
      if (current()) {
        this.error.set(error instanceof Error ? error.message : 'Dashboard unavailable.');
        this.busy.set(false);
      }
    }
  }
}
