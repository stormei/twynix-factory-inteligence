import { DashboardLibraryControls } from './dashboard-library-controls';
import { DashboardLibraryTable } from './dashboard-library-table';
import { DashboardLibraryFavorites } from './dashboard-library-favorites';
import { WorkspaceContext } from '../../core/config/workspace-context';
import { WorkflowReturn } from '../../core/layout/workflow-return';
import {
  Component,
  DestroyRef,
  DOCUMENT,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { AuthSession } from '../../core/auth/auth-session';
import { DashboardLibraryApi } from '../../core/api/dashboard-library';
import { EquipmentHierarchyApi } from '../../core/api/equipment-hierarchy';
import { DashboardLaunch } from '../../core/config/dashboard-launch';
import { ApplicationSettingsStore } from '../../core/config/application-settings';
import { ViewerWorkspaceStore } from '../../core/config/viewer-workspace';
import { LocationNavigationState } from '../organization/location-navigation-state';
import { OperationNotifications } from '../../shared/ui/operation-snackbar';
import { NewSiteDashboardDialog } from './new-site-dashboard-dialog';
import {
  libraryEntries,
  customDashboardEntries,
  visibleLibraryEntries,
  type DashboardEntry,
  type DashboardOwner,
} from '../model/dashboard-library';
import { descendants, locationPath, type EquipmentHierarchy } from '../model/equipment-hierarchy';
import { parseSitePresentation } from '../model/site-dashboards';
import { readJsonValue } from '../model/factory-model-validator';
@Component({
  selector: 'factory-dashboard-library',
  imports: [RouterLink, MatButtonModule, DashboardLibraryControls, DashboardLibraryTable],
  templateUrl: './dashboard-library.html',
  styleUrl: './dashboard-library.scss',
})
export class DashboardLibrary {
  readonly engineering = input(false);
  readonly embedded = input(false);
  readonly designActions = computed(
    () =>
      !this.access.viewerMode() && (this.access.canEngineerAssets() || this.access.canConfigure()),
  );
  canEditEntry(d: DashboardEntry): boolean {
    return (
      this.designActions() &&
      !d.automatic &&
      (d.ownerType === 'MACHINE' || this.writableSites().some((s) => s.id === d.ownerId))
    );
  }
  private readonly context = inject(WorkspaceContext);
  readonly access = inject(AuthSession);
  readonly workflow = inject(WorkflowReturn);
  readonly locations = inject(LocationNavigationState);
  private readonly api = inject(DashboardLibraryApi);
  private readonly hierarchyApi = inject(EquipmentHierarchyApi);
  private readonly workspace = inject(ViewerWorkspaceStore);
  private readonly dialogs = inject(MatDialog);
  private readonly launch = inject(DashboardLaunch);
  private readonly router = inject(Router);
  private readonly settings = inject(ApplicationSettingsStore);
  private readonly document = inject(DOCUMENT);
  private readonly notices = inject(OperationNotifications);
  private readonly destroy = inject(DestroyRef);
  readonly busy = signal(true);
  readonly creating = signal(false);
  readonly errors = signal<string[]>([]);
  readonly query = signal('');
  readonly favoritesOnly = signal(false);
  readonly rows = signal<DashboardEntry[]>([]);
  readonly owners = signal<DashboardOwner[]>([]);
  readonly hierarchy = signal<EquipmentHierarchy>({ assets: [], links: [] });
  readonly writableSites = signal<Array<{ id: string; name: string }>>([]);
  private generation = 0;
  readonly visible = computed(() => {
    const allowed = visibleLibraryEntries(
      customDashboardEntries(this.rows()),
      this.access.viewerMode(),
      (id) => this.workspace.allowsAsset(id),
      (id, d) => this.workspace.allowsDashboard(id, d),
    );
    const q = this.query().trim().toLocaleLowerCase();
    return allowed
      .filter(
        (d) =>
          (!this.favoritesOnly() || this.favorites().includes(d.key)) &&
          (!q ||
            [d.name, d.ownerName, d.scope, this.path(d)].join(' ').toLocaleLowerCase().includes(q)),
      )
      .sort(
        (a, b) =>
          Number(this.favorites().includes(b.key)) - Number(this.favorites().includes(a.key)) ||
          a.name.localeCompare(b.name) ||
          a.ownerName.localeCompare(b.ownerName),
      );
  });
  private readonly favoriteKey = computed(
    () =>
      'factory.dashboard-favorites.v1:' +
      JSON.stringify([this.settings.settings().connection, this.access.username()]),
  );
  private readonly favoritePreferences = new DashboardLibraryFavorites(
    this.document,
    this.favoriteKey,
    this.notices,
  );
  readonly favorites = this.favoritePreferences.values;
  readonly editableKeys = computed(() =>
    this.visible()
      .filter((d) => this.canEditEntry(d))
      .map((d) => d.key),
  );
  constructor() {
    const saved = this.context.read('dashboard-library') as {
      search?: unknown;
      favoritesOnly?: unknown;
    } | null;
    if (typeof saved?.search === 'string') this.query.set(saved.search.slice(0, 200));
    if (saved?.favoritesOnly === true) this.favoritesOnly.set(true);
    effect(() =>
      this.context.write('dashboard-library', {
        search: this.query(),
        favoritesOnly: this.favoritesOnly(),
      }),
    );
    this.destroy.onDestroy(() => this.generation++);
    void this.load();
  }
  path(d: DashboardEntry) {
    return locationPath(this.hierarchy(), d.ownerId) || d.ownerName;
  }
  toggleFavorite(d: DashboardEntry) {
    this.favoritePreferences.toggle(d.key);
  }
  async load() {
    const g = ++this.generation;
    this.busy.set(true);
    this.errors.set([]);
    this.rows.set([]);
    this.writableSites.set([]);
    const issues: string[] = [];
    try {
      if (this.access.viewerMode()) await this.workspace.ready();
      let h: EquipmentHierarchy = { assets: [], links: [] };
      try {
        h = await this.hierarchyApi.load();
      } catch {
        issues.push(
          'Locations could not be loaded. Site dashboards require a successful location check.',
        );
      }
      if (g !== this.generation) return;
      this.hierarchy.set(h);
      const profile = this.access.viewerMode() ? this.workspace.profile() : null;
      const assetIds = profile?.assets.map((a) => a.assetId);
      const siteIds = profile
        ? h.assets
            .filter(
              (a) =>
                a.type === 'FACTORY' &&
                profile.assets.some((p) => descendants(h, a.id).has(p.assetId)),
            )
            .map((a) => a.id)
        : undefined;
      const pages = await Promise.allSettled([
        this.api.load('FACTORY', siteIds),
        this.api.load('MACHINE', assetIds),
      ]);
      if (g !== this.generation) return;
      const owners: DashboardOwner[] = [];
      pages.forEach((r, index) => {
        if (r.status === 'fulfilled') owners.push(...r.value);
        else
          issues.push(
            index === 0
              ? 'Site dashboards could not be loaded.'
              : 'Asset dashboards could not be loaded.',
          );
      });
      this.owners.set(owners);
      const entries: DashboardEntry[] = [];
      const validSites: Array<{ id: string; name: string }> = [];
      for (const owner of owners) {
        if (owner.type === 'MACHINE' && !this.workspace.allowsAsset(owner.id)) continue;
        try {
          entries.push(...libraryEntries(owner, h));
          if (owner.type === 'FACTORY') validSites.push(owner);
        } catch (e) {
          issues.push(
            `${owner.name}: ${e instanceof Error ? e.message : 'Dashboard configuration unavailable.'}`,
          );
        }
      }
      this.rows.set(entries);
      if (!this.access.viewerMode()) {
        const writable: Array<{ id: string; name: string }> = [];
        for (let offset = 0; offset < validSites.length; offset += 4) {
          await Promise.all(
            validSites.slice(offset, offset + 4).map(async (site) => {
              if (await this.access.canEditAsset(site.id)) writable.push(site);
            }),
          );
          if (g !== this.generation) return;
        }
        this.writableSites.set(writable.sort((a, b) => a.name.localeCompare(b.name)));
      }
      this.errors.set(issues);
    } catch (e) {
      if (g === this.generation)
        this.errors.set([e instanceof Error ? e.message : 'Dashboards could not be loaded.']);
    } finally {
      if (g === this.generation) this.busy.set(false);
    }
  }
  async create() {
    if (this.creating() || this.busy() || !this.writableSites().length) return;
    this.creating.set(true);
    try {
      const names: Record<string, string[]> = {};
      for (const owner of this.owners().filter((o) => o.type === 'FACTORY')) {
        const p = readJsonValue(owner.presentation) as Record<string, unknown> | null;
        try {
          names[owner.id] = parseSitePresentation(p?.['siteDashboards']).dashboards.map(
            (d) => d.name,
          );
        } catch {
          /* Invalid sites are excluded from creation. */
        }
      }
      const scopedSite = this.locations
        .path(this.locations.selected())
        .find((a) => a.type === 'FACTORY')?.id;
      const value = await firstValueFrom(
        this.dialogs
          .open(NewSiteDashboardDialog, {
            data: {
              hierarchy: this.hierarchy(),
              sites: this.writableSites(),
              names,
              siteId: this.writableSites().some((s) => s.id === scopedSite)
                ? scopedSite
                : undefined,
            },
            width: '520px',
            maxWidth: '95vw',
          })
          .afterClosed(),
      );
      if (!value) return;
      const nonce = this.launch.put(value);
      try {
        const ok = await this.router.navigate(['/dashboards', value.siteId], {
          queryParams: { draft: nonce, ...this.workflow.editorQuery() },
        });
        if (!ok) this.launch.clear();
      } catch (e) {
        this.launch.clear();
        throw e;
      }
    } catch (e) {
      this.notices.failure(e instanceof Error ? e.message : 'Could not open the dashboard editor.');
    } finally {
      this.creating.set(false);
    }
  }
}
