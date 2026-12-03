import { viewerAllowsAsset, type ViewerWorkspace } from '../model/viewer-workspace';
import { ViewerWorkspaceStore } from '../../core/config/viewer-workspace';
import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { AuthSession } from '../../core/auth/auth-session';
import { ApplicationSettingsStore } from '../../core/config/application-settings';
import { EquipmentHierarchyApi } from '../../core/api/equipment-hierarchy';
import {
  assignedHierarchy,
  locationMachineIds,
  hierarchyForest,
  type EquipmentHierarchy,
} from '../model/equipment-hierarchy';

/** Authorized location metadata only. Never stores telemetry or grants. */
@Injectable({ providedIn: 'root' })
export class LocationNavigationState {
  private readonly api = inject(EquipmentHierarchyApi);
  private readonly auth = inject(AuthSession);
  private readonly workspace = inject(ViewerWorkspaceStore);
  private readonly settings = inject(ApplicationSettingsStore);
  readonly hierarchy = signal<EquipmentHierarchy>({ assets: [], links: [] });
  readonly selected = signal('');
  readonly collapsed = signal(false);
  readonly pinned = signal(false);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly forest = computed(() => hierarchyForest(this.hierarchy()));
  readonly selectedName = computed(
    () =>
      this.hierarchy().assets.find((a) => a.id === this.selected())?.name ||
      (this.selected() ? 'Location unavailable' : 'All locations'),
  );
  readonly selectedPath = computed(
    () =>
      this.path(this.selected())
        .map((a) => a.name)
        .join(' › ') || this.selectedName(),
  );
  readonly ids = computed(() => {
    const ids = locationMachineIds(this.hierarchy(), this.selected());
    return ids === null ? null : [...ids];
  });
  private generation = 0;
  private context = '';
  constructor() {
    effect(() => {
      const token = this.auth.accessToken;
      const userId = this.auth.userId();
      const key = JSON.stringify([
        token,
        userId,
        this.auth.viewerMode(),
        this.settings.settings().connection,
      ]);
      if (key === this.context) return;
      this.context = key;
      untracked(() => {
        this.generation++;
        this.hierarchy.set({ assets: [], links: [] });
        this.selected.set('');
        this.pinned.set(false);
        this.loading.set(false);
        this.error.set('');
        if (token && userId) void this.refresh();
      });
    });
  }
  path(id: string) {
    const result = [];
    const seen = new Set<string>();
    while (id && !seen.has(id)) {
      seen.add(id);
      const asset = this.hierarchy().assets.find((a) => a.id === id);
      if (!asset) break;
      result.unshift(asset);
      id = this.hierarchy().links.find((l) => l.child === id)?.parent || '';
    }
    return result;
  }
  includes(id: string): boolean {
    const ids = this.ids();
    return ids === null || ids.includes(id);
  }
  select(id: string) {
    if (!id || this.hierarchy().assets.some((a) => a.id === id && a.type !== 'MACHINE'))
      this.selected.set(id);
  }
  async refresh() {
    const caller = this.auth.accessToken;
    if (!caller) return;
    const connection = JSON.stringify(this.settings.settings().connection);
    const current = () =>
      caller === this.auth.accessToken &&
      connection === JSON.stringify(this.settings.settings().connection);
    const generation = ++this.generation;
    this.loading.set(true);
    this.error.set('');
    try {
      const viewer = this.auth.viewerMode();
      let confirmedProfile: ViewerWorkspace | null = null;
      if (viewer) {
        await this.workspace.ready();
        confirmedProfile = this.workspace.profile();
      }
      // Apply the successfully read assignment, not a transient loading flag from another
      // component's concurrent refresh. Caller/generation checks below still reject account changes.
      let result = await this.api.load();
      if (viewer) {
        const permitted = new Set(
          result.assets
            .filter((a) => a.type === 'MACHINE' && viewerAllowsAsset(confirmedProfile, a.id))
            .map((a) => a.id),
        );
        result = assignedHierarchy(result, permitted);
      }
      if (generation === this.generation && current()) this.hierarchy.set(result);
    } catch {
      if (generation === this.generation && current()) {
        this.hierarchy.set({ assets: [], links: [] });
        this.error.set('Locations unavailable');
      }
    } finally {
      if (generation === this.generation && current()) this.loading.set(false);
    }
  }
}
