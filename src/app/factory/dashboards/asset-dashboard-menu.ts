import { Component, DestroyRef, computed, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';
import { DashboardLibraryApi } from '../../core/api/dashboard-library';
import { EquipmentHierarchyApi } from '../../core/api/equipment-hierarchy';
import { ViewerWorkspaceStore } from '../../core/config/viewer-workspace';
import { AuthSession } from '../../core/auth/auth-session';
import {
  libraryEntries,
  customDashboardEntries,
  visibleLibraryEntries,
  type DashboardEntry,
} from '../model/dashboard-library';
import { assetDashboardLaunch, type AssetDashboardLaunch } from '../model/asset-dashboard-launch';
import type { FactoryAsset, MachineDashboardDefinition } from '../model/factory-model';
/** On-demand native discovery only. Selection emits a read reference; never saves an opening choice. */
@Component({
  selector: 'factory-asset-dashboard-menu',
  imports: [RouterLink, MatButtonModule, MatMenuModule],
  template: `<button
      mat-button
      [matMenuTriggerFor]="menu"
      (menuOpened)="loadLinked()"
      [disabled]="!asset()"
      class="dashboard-trigger"
      [title]="name()"
      [attr.aria-label]="
        name() === 'Choose dashboard' ? name() : 'Choose dashboard: ' + (name() || 'Dashboard')
      "
    >
      <span class="dashboard-name">{{ name() || 'Dashboard' }}</span>
      <i class="fa-solid fa-chevron-down" aria-hidden="true"></i>
    </button>
    <mat-menu #menu="matMenu">
      @for (d of dashboards(); track d.id) {
        <button mat-menu-item (click)="chooseOwn(d.id)">
          {{ d.name }}
          @if (isCurrent('MACHINE', asset()!.id, d.id)) {
            <i class="fa-solid fa-check" aria-hidden="true"></i>
          }
        </button>
      }
      @if (busy()) {
        <button mat-menu-item disabled>Loading related dashboards…</button>
      }
      @for (d of linked(); track d.key) {
        <button mat-menu-item (click)="chooseLinked(d)">
          {{ d.name }}<small>{{ d.scope }} · {{ d.ownerName }}</small>
          @if (isCurrent(d.ownerType, d.ownerId, d.id)) {
            <i class="fa-solid fa-check" aria-hidden="true"></i>
          }
        </button>
      }
      @if (error()) {
        <button mat-menu-item (click)="loadLinked()">Retry related dashboards</button>
      }
      <a mat-menu-item routerLink="/dashboards">All dashboards</a>
    </mat-menu>`,
  styles: `
    :host {
      display: block;
      min-width: 0;
      max-width: 100%;
    }
    .dashboard-trigger {
      max-width: 100%;
    }
    .dashboard-name {
      display: inline-block;
      max-width: 220px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      vertical-align: middle;
    }

    button {
      font-size: 15px;
      font-weight: 600;
      padding-inline: 0;
    }
    button i {
      font-size: 10px;
      margin-left: 8px;
    }
    small {
      display: block;
      color: var(--tx-text-muted);
      font-size: 11px;
    }
  `,
})
export class AssetDashboardMenu {
  readonly asset = input<FactoryAsset | null>(null);
  readonly dashboards = input<MachineDashboardDefinition[]>([]);
  readonly name = input('Dashboard');
  readonly selectedReference = input<AssetDashboardLaunch | null>(null);
  readonly selectedRequested = output<AssetDashboardLaunch>();
  private readonly api = inject(DashboardLibraryApi);
  private readonly hierarchy = inject(EquipmentHierarchyApi);
  private readonly profile = inject(ViewerWorkspaceStore);
  private readonly auth = inject(AuthSession);
  private readonly destroy = inject(DestroyRef);
  private readonly loadedFor = signal('');
  private readonly entries = signal<DashboardEntry[]>([]);
  private generation = 0;
  readonly linked = computed(() => (this.loadedFor() === this.asset()?.id ? this.entries() : []));
  readonly busy = signal(false);
  readonly error = signal(false);
  constructor() {
    this.destroy.onDestroy(() => this.generation++);
  }
  isCurrent(type: string, owner: string, id: string) {
    const r = this.selectedReference();
    return r?.ownerType === type && r.ownerId === owner && r.dashboardId === id;
  }
  chooseOwn(id: string) {
    const a = this.asset();
    if (a && this.dashboards().some((d) => d.id === id))
      this.selectedRequested.emit({
        schemaVersion: 1,
        ownerType: 'MACHINE',
        ownerId: a.id,
        dashboardId: id,
      });
  }
  chooseLinked(d: DashboardEntry) {
    if (this.linked().some((row) => row.key === d.key))
      this.selectedRequested.emit({
        schemaVersion: 1,
        ownerType: d.ownerType,
        ownerId: d.ownerId,
        dashboardId: d.id,
      });
  }
  async loadLinked() {
    const asset = this.asset();
    if (!asset || this.busy()) return;
    const generation = ++this.generation,
      id = asset.id;
    this.busy.set(true);
    this.error.set(false);
    try {
      if (this.auth.viewerMode()) await this.profile.ready();
      const h = await this.hierarchy.load();
      const saved = assetDashboardLaunch(asset.model.presentation, id);
      const sites = h.assets.filter((a) => a.type === 'FACTORY').map((a) => a.id);
      const groups = await Promise.all([
        this.api.load('FACTORY', sites),
        saved?.ownerType === 'MACHINE' && saved.ownerId !== id
          ? this.api.load('MACHINE', [saved.ownerId])
          : Promise.resolve([]),
      ]);
      if (generation !== this.generation || this.asset()?.id !== id) return;
      const rows = groups.flat().flatMap((owner) => libraryEntries(owner, h));
      this.entries.set(
        visibleLibraryEntries(
          customDashboardEntries(rows),
          this.auth.viewerMode(),
          (a) => this.profile.allowsAsset(a),
          (a, d) => this.profile.allowsDashboard(a, d),
        ).filter(
          (d) =>
            d.assetIds.includes(id) || (saved?.ownerId === d.ownerId && saved.dashboardId === d.id),
        ),
      );
      this.loadedFor.set(id);
    } catch {
      if (generation === this.generation) this.error.set(true);
    } finally {
      if (generation === this.generation) this.busy.set(false);
    }
  }
}
