import { OrganizationTree } from './organization-tree';
import { OrganizationContents } from './organization-contents';
import { AssetLocationActions } from './asset-location-actions';
import { LocationNavigationState } from './location-navigation-state';
import { Component, computed, inject, signal, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { RouterLink } from '@angular/router';
import { AuthSession } from '../../core/auth/auth-session';
import { EquipmentHierarchyApi } from '../../core/api/equipment-hierarchy';
import {
  descendants,
  hierarchyForest,
  type EquipmentHierarchy,
  type HierarchyNode,
  type HierarchyAsset,
} from '../model/equipment-hierarchy';
import { OperationNotifications } from '../../shared/ui/operation-snackbar';
import { LocationDialog } from './location-dialog';
import { LocationDetailsDialog } from './location-details-dialog';
import { TwynixAssetWorkspace } from '../../shared/ui/twynix-asset-workspace/twynix-asset-workspace';
@Component({
  selector: 'factory-organization',
  imports: [
    MatButtonModule,
    RouterLink,
    TwynixAssetWorkspace,
    OrganizationTree,
    OrganizationContents,
  ],
  templateUrl: './organization.html',
  styleUrl: './organization.scss',
})
export class OrganizationPage {
  readonly access = inject(AuthSession);
  private readonly api = inject(EquipmentHierarchyApi);
  private readonly locationMoves = inject(AssetLocationActions);
  private readonly locationNavigation = inject(LocationNavigationState);
  private readonly dialog = inject(MatDialog);
  private readonly destroy = inject(DestroyRef);
  private readonly notifications = inject(OperationNotifications);
  readonly hierarchy = signal<EquipmentHierarchy>({ assets: [], links: [] });
  readonly selected = signal('');
  readonly busy = signal(false);
  readonly error = signal('');
  readonly forest = computed(() => hierarchyForest(this.hierarchy()));
  readonly current = computed(() => this.hierarchy().assets.find((a) => a.id === this.selected()));
  readonly canAddArea = computed(() =>
    this.hierarchy().assets.some((a) => a.type === 'FACTORY' || a.type === 'AREA'),
  );
  readonly contents = computed(() => {
    const find = (nodes: HierarchyNode[]): HierarchyNode | undefined => {
      for (const node of nodes) {
        if (node.id === this.selected()) return node;
        const match = find(node.children);
        if (match) return match;
      }
      return undefined;
    };
    return this.selected()
      ? find(this.forest().roots)?.children || []
      : this.forest().roots.filter((a) => a.type !== 'MACHINE');
  });
  readonly unassigned = computed(() => this.forest().roots.filter((a) => a.type === 'MACHINE'));
  readonly machineCount = computed(() => {
    const ids = descendants(this.hierarchy(), this.selected());
    return this.hierarchy().assets.filter((a) => a.type === 'MACHINE' && ids.has(a.id)).length;
  });
  readonly children = (n: HierarchyNode) => n.children;
  readonly key = (n: HierarchyNode) => n.id;
  private generation = 0;
  private destroyed = false;
  constructor() {
    this.destroy.onDestroy(() => {
      this.destroyed = true;
      this.generation++;
    });
    void this.load();
  }
  async load() {
    const generation = ++this.generation;
    this.busy.set(true);
    this.error.set('');
    try {
      const h = await this.api.load();
      if (generation === this.generation) this.hierarchy.set(h);
    } catch (e) {
      if (generation === this.generation)
        this.error.set(e instanceof Error ? e.message : 'Locations unavailable.');
    } finally {
      if (generation === this.generation) this.busy.set(false);
    }
  }
  create(type: 'FACTORY' | 'AREA') {
    const current = this.current();
    this.open({
      hierarchy: this.hierarchy(),
      type,
      parent: type === 'AREA' && current?.type !== 'MACHINE' ? current?.id || '' : '',
    });
  }
  async move(child: HierarchyAsset) {
    if (this.busy() || this.destroyed || !this.access.canConfigure()) return;
    await this.locationMoves.move(child.id);
    if (!this.destroyed) await this.load();
  }
  edit(asset: HierarchyAsset) {
    if (
      !this.access.canConfigure() ||
      this.busy() ||
      this.destroyed ||
      asset.type === 'MACHINE' ||
      this.dialog.openDialogs.length
    )
      return;
    this.dialog
      .open(LocationDetailsDialog, {
        data: { id: asset.id, type: asset.type },
        width: '440px',
        maxWidth: 'calc(100vw - 24px)',
        closeOnNavigation: false,
        autoFocus: 'dialog',
      })
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe((saved) => {
        if (saved) this.notifications.success('Location updated.');
        void this.load();
        void this.locationNavigation.refresh();
      });
  }
  private open(data: object) {
    if (!this.access.canConfigure() || this.busy() || this.destroyed) return;
    this.dialog
      .open(LocationDialog, { data, width: '480px', maxWidth: 'calc(100vw - 24px)' })
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe((saved) => {
        if (saved) this.notifications.success('Location saved.');
        // Cancellation after a partial save also refreshes native placement.
        void this.load();
        void this.locationNavigation.refresh();
      });
  }
}
