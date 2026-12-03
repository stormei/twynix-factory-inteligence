import { WorkflowReturn } from '../../core/layout/workflow-return';
import { Component, DestroyRef, HostListener, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom, timeout, map, distinctUntilChanged } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ThingsBoardFactoryApi } from '../../core/api/thingsboard-factory-api';
import { AssetNavigationContext } from '../../core/layout/asset-navigation-context';
import { OperationNotifications } from '../../shared/ui/operation-snackbar';
import {
  MachineDashboardDialog,
  type NewMachineDashboard,
} from '../machines/machine-dashboard-dialog';
import { RemoveDashboardDialog } from '../machines/remove-dashboard-dialog';
import { dashboardCopyName, duplicateDashboard } from '../model/dashboard-copy';
import { withoutAssetDashboard } from '../model/asset-dashboard-management';
import { assetDashboardLaunch } from '../model/asset-dashboard-launch';
import type { FactoryAsset, FactoryModel } from '../model/factory-model';

@Component({
  selector: 'factory-asset-dashboard-management',
  imports: [RouterLink, MatButtonModule, MatMenuModule],
  template: `
    <header class="page-heading">
      <div>
        <a routerLink="/dashboards">Dashboards</a>
        <h1>{{ machine()?.label || machine()?.name || 'Asset dashboards' }}</h1>
      </div>
      @if (machine()) {
        <button mat-flat-button [disabled]="busy() || pending()" (click)="create()">
          New dashboard
        </button>
      }
    </header>
    @if (error()) {
      <div class="failure" role="alert">
        {{ error() }} <button mat-button [disabled]="pending()" (click)="load()">Reload</button>
      </div>
    }
    @if (busy()) {
      <p role="status">Loading dashboards…</p>
    } @else if (machine(); as asset) {
      <div class="dashboard-list" aria-label="Asset dashboards" [attr.aria-busy]="pending()">
        @for (d of asset.model.presentation.dashboards; track d.id) {
          <div class="dashboard-row">
            <div>
              <a [routerLink]="['/dashboards/assets', asset.id, d.id]">{{ d.name }}</a
              ><small>{{ d.widgets.length }} widgets</small>
            </div>
            <a
              mat-stroked-button
              [disabled]="pending()"
              [routerLink]="['/dashboards/assets', asset.id, d.id, 'edit']"
              [queryParams]="workflow.editorQuery()"
              >Edit</a
            >
            <button
              mat-icon-button
              [matMenuTriggerFor]="actions"
              [disabled]="pending()"
              [attr.aria-label]="'Actions for ' + d.name"
            >
              <i class="fa-solid fa-ellipsis" aria-hidden="true"></i>
            </button>
            <mat-menu #actions="matMenu">
              <button mat-menu-item (click)="create(d.id)">Duplicate</button>
              <button mat-menu-item (click)="remove(d.id)">Delete dashboard</button>
            </mat-menu>
          </div>
        }
      </div>
      <a
        mat-button
        [routerLink]="['/machines', asset.id, 'edit']"
        [queryParams]="{ tab: 'dashboard' }"
        >Choose asset dashboard</a
      >
      <a class="asset-link" [routerLink]="['/machines', asset.id]">Open asset</a>
    }
  `,
  styles: `
    :host {
      display: block;
      color: var(--tx-text-default);
    }
    .page-heading {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      margin-bottom: 24px;
    }
    h1 {
      font-size: 26px;
      font-weight: 600;
      margin: 8px 0 0;
    }
    a {
      color: var(--tx-color-link);
      font-size: 13px;
    }
    .dashboard-list {
      border: 1px solid var(--tx-border-subtle);
      background: var(--tx-surface-1);
    }
    .dashboard-row {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 14px 18px;
      border-bottom: 1px solid var(--tx-border-subtle);
    }
    .dashboard-row:last-child {
      border: 0;
    }
    .dashboard-row > div {
      flex: 1;
      min-width: 0;
    }
    .dashboard-row a {
      font-weight: 500;
      overflow-wrap: anywhere;
    }
    small {
      display: block;
      margin-top: 4px;
      font-size: 11px;
      color: var(--tx-text-muted);
    }
    .default {
      font-size: 12px;
      color: var(--tx-text-muted);
    }
    .asset-link {
      display: inline-block;
      margin-top: 18px;
    }
    .failure {
      color: var(--tx-state-fault-text);
      padding: 14px;
    }
    @media (max-width: 600px) {
      .dashboard-row {
        padding: 12px 10px;
        gap: 6px;
      }
      h1 {
        font-size: 22px;
      }
    }
  `,
})
export class AssetDashboardManagement {
  readonly workflow = inject(WorkflowReturn);
  private readonly api = inject(ThingsBoardFactoryApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly notices = inject(OperationNotifications);
  private readonly context = inject(AssetNavigationContext);
  private readonly destroy = inject(DestroyRef);
  readonly machine = signal<FactoryAsset | null>(null);
  readonly busy = signal(true);
  readonly pending = signal(false);
  readonly error = signal('');
  private generation = 0;
  constructor() {
    this.destroy.onDestroy(() => this.generation++);
    this.route.paramMap
      .pipe(
        map((p) => p.get('assetId')),
        distinctUntilChanged(),
        takeUntilDestroyed(),
      )
      .subscribe(() => void this.load());
  }
  async load() {
    if (this.pending()) return;
    const g = ++this.generation;
    this.busy.set(true);
    this.error.set('');
    this.machine.set(null);
    try {
      const asset = await firstValueFrom(
        this.api.loadMachine(this.route.snapshot.paramMap.get('assetId')!).pipe(timeout(15000)),
      );
      if (g !== this.generation) return;
      this.machine.set(asset);
      this.context.publish(asset.id, asset.label || asset.name);
      if (this.route.snapshot.queryParamMap.get('action') === 'create') {
        await this.router.navigate([], {
          relativeTo: this.route,
          replaceUrl: true,
          queryParams: { action: null },
          queryParamsHandling: 'merge',
        });
        this.busy.set(false);
        void this.create();
      }
    } catch (e) {
      if (g === this.generation)
        this.error.set(e instanceof Error ? e.message : 'Could not load dashboards.');
    } finally {
      if (g === this.generation) this.busy.set(false);
    }
  }
  private async persist(presentation: FactoryModel['presentation'], message: string) {
    const asset = this.machine();
    if (!asset) return false;
    this.error.set('');
    try {
      const saved = await firstValueFrom(
        this.api
          .saveMachinePresentation(asset.id, presentation, asset.model.presentation)
          .pipe(timeout(20000)),
      );
      if (this.destroy.destroyed) return false;
      this.machine.set(saved);
      this.notices.success(message);
      return true;
    } catch (e) {
      if (!this.destroy.destroyed) {
        this.error.set(
          e instanceof Error
            ? e.message
            : 'Dashboard changes could not be verified. Reload before retrying.',
        );
        this.notices.failure(this.error());
      }
      return false;
    }
  }
  async create(sourceId?: string) {
    const asset = this.machine();
    if (!asset || this.pending() || this.busy()) return;
    const source = asset.model.presentation.dashboards.find((d) => d.id === sourceId);
    this.pending.set(true);
    try {
      const names = asset.model.presentation.dashboards.map((d) => d.name);
      const value = await firstValueFrom(
        this.dialog
          .open<MachineDashboardDialog, unknown, NewMachineDashboard>(MachineDashboardDialog, {
            width: '480px',
            maxWidth: '95vw',
            data: {
              names,
              ...(source
                ? { sourceName: source.name, defaultName: dashboardCopyName(source.name, names) }
                : {}),
            },
          })
          .afterClosed(),
      );
      if (!value || this.destroy.destroyed) return;
      const id = 'dashboard-' + crypto.randomUUID();
      const dashboard = source
        ? duplicateDashboard(source, id, value.name, () => 'widget-' + crypto.randomUUID())
        : { id, name: value.name, schemaVersion: 2 as const, widgets: [] };
      const p = {
        ...asset.model.presentation,
        dashboards: [...asset.model.presentation.dashboards, dashboard],
        launchDashboard: assetDashboardLaunch(asset.model.presentation, asset.id),
      };
      if (await this.persist(p, source ? 'Dashboard duplicated.' : 'Dashboard created.')) {
        this.pending.set(false);
        await this.router.navigate(['/dashboards/assets', asset.id, id, 'edit'], {
          queryParams: this.workflow.editorQuery(),
        });
      }
    } finally {
      this.pending.set(false);
    }
  }
  async remove(id: string) {
    const asset = this.machine(),
      d = asset?.model.presentation.dashboards.find((d) => d.id === id);
    if (!asset || !d || this.pending()) return;
    this.pending.set(true);
    try {
      const confirmed = await firstValueFrom(
        this.dialog
          .open(RemoveDashboardDialog, {
            width: '420px',
            maxWidth: '95vw',
            data: { name: d.name, widgets: d.widgets.length },
          })
          .afterClosed(),
      );
      if (confirmed === true && !this.destroy.destroyed)
        await this.persist(
          withoutAssetDashboard(asset.model.presentation, id),
          'Dashboard deleted.',
        );
    } finally {
      this.pending.set(false);
    }
  }
  canLeave() {
    return !this.pending();
  }
  @HostListener('window:beforeunload', ['$event']) protectReload(event: BeforeUnloadEvent) {
    if (this.pending()) {
      event.preventDefault();
      event.returnValue = '';
    }
  }
}
