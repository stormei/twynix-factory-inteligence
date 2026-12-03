import { DashboardScopeEmpty } from '../dashboards/dashboard-scope-empty';
import { emptySummaryScope } from '../model/dashboard-read-presentation';
import { SiteDashboardDraft } from './site-dashboard-draft';
import { SiteDashboardReadings, type SiteDashboardReadContext } from './site-dashboard-readings';
import { SiteDashboardCanvas } from './site-dashboard-canvas';
import { SiteDashboardEditorToolbar } from './site-dashboard-editor-toolbar';
import { SiteDashboardWidgetLibrary } from './site-dashboard-widget-library';
import { SiteDashboardWidgetProperties } from './site-dashboard-widget-properties';
import { EngineeringEditorHeader } from '../../shared/ui/engineering-editor-header';
import { libraryEntries, visibleLibraryEntries } from '../model/dashboard-library';
import { MatMenuModule } from '@angular/material/menu';
import { OperationsViewSelector } from '../../shared/ui/operations-view-selector';
import { WorkflowReturn } from '../../core/layout/workflow-return';
import { NewSiteDashboardDialog } from '../dashboards/new-site-dashboard-dialog';
import { DashboardLaunch, type NewSiteDashboard } from '../../core/config/dashboard-launch';
import { LocationNavigationState } from '../organization/location-navigation-state';
import {
  Component,
  DestroyRef,
  HostListener,
  computed,
  effect,
  inject,
  signal,
  ElementRef,
  Injector,
  afterNextRender,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { AuthSession } from '../../core/auth/auth-session';
import { ViewerWorkspaceStore } from '../../core/config/viewer-workspace';
import { EquipmentHierarchyApi } from '../../core/api/equipment-hierarchy';
import { SiteDashboardsApi, type LoadedSitePresentation } from '../../core/api/site-dashboards';
import {
  SITE_AUTOMATIC,
  automaticSiteDashboard,
  parseSitePresentation,
  siteAssetIds,
  dashboardAssetIds,
  dashboardScopeLabel,
  siteNumeric,
  validateSiteBindings,
  type SiteDashboard,
  type SiteWidget,
} from '../model/site-dashboards';
import type { EquipmentHierarchy } from '../model/equipment-hierarchy';

import { RemoveDashboardDialog } from '../machines/remove-dashboard-dialog';
import { UnsavedChangesDialog } from '../../shared/ui/unsaved-changes-dialog';
import { OperationNotifications } from '../../shared/ui/operation-snackbar';
import { LocationDialog } from '../organization/location-dialog';

@Component({
  selector: 'factory-site-dashboards',
  imports: [
    EngineeringEditorHeader,
    SiteDashboardCanvas,
    DashboardScopeEmpty,
    SiteDashboardEditorToolbar,
    SiteDashboardWidgetLibrary,
    SiteDashboardWidgetProperties,
    RouterLink,
    OperationsViewSelector,
    MatMenuModule,
    MatButtonModule,
  ],
  templateUrl: './site-dashboards.html',
  styleUrls: ['./site-dashboard-text.scss', './site-dashboards.scss'],
  providers: [SiteDashboardReadings],
})
export class SiteDashboardsPage {
  readonly locations = inject(LocationNavigationState);
  readonly access = inject(AuthSession);
  private profile = inject(ViewerWorkspaceStore);
  private launch = inject(DashboardLaunch);
  private hierarchyApi = inject(EquipmentHierarchyApi);
  private store = inject(SiteDashboardsApi);
  readonly live = inject(SiteDashboardReadings);
  private dialog = inject(MatDialog);
  private notices = inject(OperationNotifications);
  readonly saving = signal(false);
  readonly editor = new SiteDashboardDraft(this.saving, this.dialog, this.notices);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private destroy = inject(DestroyRef);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private injector = inject(Injector);
  private propertiesTrigger: HTMLElement | null = null;
  readonly hierarchy = signal<EquipmentHierarchy>({ assets: [], links: [] });
  readonly sites = computed(() => this.hierarchy().assets.filter((a) => a.type === 'FACTORY'));
  readonly siteId = signal('');
  readonly site = computed(() => this.sites().find((a) => a.id === this.siteId()));
  readonly allowed = computed(() => {
    if (!this.siteId()) return new Set<string>();
    try {
      return dashboardAssetIds(
        this.hierarchy(),
        this.siteId(),
        this.draft() ?? this.selected() ?? automaticSiteDashboard(),
      );
    } catch {
      return new Set<string>();
    }
  });
  readonly scopeLabel = computed(() =>
    dashboardScopeLabel(
      this.draft() ?? this.selected() ?? automaticSiteDashboard(),
      this.hierarchy(),
    ),
  );
  readonly emptyScope = computed(() =>
    emptySummaryScope(this.widgets(), this.allowed(), !!this.draft()),
  );
  readonly assets = computed(() =>
    this.hierarchy().assets.filter(
      (a) => this.allowed().has(a.id) && this.profile.allowsAsset(a.id),
    ),
  );
  readonly loaded = signal<LoadedSitePresentation | null>(null);
  readonly selectedId = signal(SITE_AUTOMATIC);
  readonly dashboards = computed(() => {
    const dashboards = [automaticSiteDashboard(), ...(this.loaded()?.value.dashboards ?? [])];
    if (!this.access.viewerMode() || !this.loaded()) return dashboards;
    const h = this.hierarchy();
    const readable = new Set(h.assets.filter((a) => a.type === 'MACHINE').map((a) => a.id));
    const entries = libraryEntries(
      {
        id: this.siteId(),
        name: this.site()?.name || 'Site',
        type: 'FACTORY',
        presentation: { siteDashboards: this.loaded()!.value },
      },
      h,
    );
    const visible = new Set(
      visibleLibraryEntries(
        entries,
        true,
        (id) => readable.has(id) && this.profile.allowsAsset(id),
        (id, dashboard) => this.profile.allowsDashboard(id, dashboard),
      ).map((d) => d.id),
    );
    return dashboards.filter((d) => visible.has(d.id));
  });
  readonly selected = computed(
    () => this.dashboards().find((d) => d.id === this.selectedId()) ?? null,
  );
  readonly workflow = inject(WorkflowReturn);
  readonly draft = this.editor.value;
  readonly operationViews = computed(() =>
    this.dashboards().map((d) => ({
      id: d.id,
      name: d.id === '__automatic' ? 'Overview' : d.name,
    })),
  );
  browseViews(): void {
    void this.router.navigate(['/dashboards']);
  }

  readonly draftDefault = this.editor.isDefault;
  readonly editable = signal(false);
  readonly busy = signal(true);
  readonly error = signal('');
  readonly notice = signal('');
  readonly selectedWidgetId = this.editor.selectedId;
  readonly settings = this.editor.settings;
  readonly paletteOpen = signal(true);
  readonly visibleRows = computed(() =>
    this.live.rows().filter((a) => this.allowed().has(a.id) && this.profile.allowsAsset(a.id)),
  );
  readonly widgets = computed(() => this.draft()?.widgets ?? this.selected()?.widgets ?? []);
  private generation = 0;
  private editReturn: string | null = null;
  constructor() {
    effect(() => this.workflow.focusedEditor.set(!!this.draft()));
    this.destroy.onDestroy(() => this.workflow.focusedEditor.set(false));
    this.destroy.onDestroy(() => {
      this.generation++;
      this.live.pause();
    });
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe(() => void this.load());
  }
  async load() {
    const generation = ++this.generation;
    this.live.pause();
    this.draft.set(null);
    this.loaded.set(null);
    this.live.reset();
    this.editable.set(false);
    this.error.set('');
    this.busy.set(true);
    this.siteId.set('');
    try {
      if (this.access.viewerMode()) await this.profile.ready();
      const h = await this.hierarchyApi.load();
      if (generation !== this.generation) return;
      this.hierarchy.set(h);
      const requested = this.route.snapshot.paramMap.get('siteId');
      const candidateSites = h.assets.filter((a) => a.type === 'FACTORY');
      const relevant = this.access.viewerMode()
        ? candidateSites.find((s) =>
            [...siteAssetIds(h, s.id)].some((asset) => this.profile.allowsAsset(asset)),
          )
        : undefined;
      const scopeSite = this.locations
        .path(this.locations.selected())
        .find((a) => a.type === 'FACTORY')?.id;
      const id = requested ?? scopeSite ?? relevant?.id ?? candidateSites[0]?.id;
      if (!id) {
        this.busy.set(false);
        return;
      }
      if (!h.assets.some((a) => a.id === id && a.type === 'FACTORY'))
        throw new Error('Requested site is unavailable.');
      siteAssetIds(h, id);
      this.siteId.set(id);
      const loaded = await this.store.load(id);
      if (generation !== this.generation) return;
      this.loaded.set(loaded);
      const requestedDashboard = this.route.snapshot.paramMap.get('dashboardId');
      const dashboardId = requestedDashboard ?? loaded.value.defaultDashboardId;
      if (!this.dashboards().some((d) => d.id === dashboardId))
        throw new Error('Requested dashboard was not found.');
      this.selectedId.set(dashboardId);
      dashboardAssetIds(h, id, this.selected()!);
      this.busy.set(false);
      const can = await this.access.canEditAsset(id);
      if (generation !== this.generation) return;
      this.editable.set(can);
      const nonce = this.route.snapshot.queryParamMap.get('draft');
      if (nonce) {
        const creation = this.launch.take(nonce, id);
        await this.router.navigate([], {
          relativeTo: this.route,
          queryParams: { draft: null },
          queryParamsHandling: 'merge',
          replaceUrl: true,
        });
        this.beginDraft(creation);
        return;
      }
      if (this.route.snapshot.queryParamMap.get('edit') === '1' && this.editable()) {
        await this.router.navigate([], {
          relativeTo: this.route,
          queryParams: { edit: null },
          queryParamsHandling: 'merge',
          replaceUrl: true,
        });
        await this.edit();
        return;
      }
      this.live.watchOverview(this.readContext());
      await this.live.loadBindings(this.readContext(generation));
    } catch (e) {
      if (generation !== this.generation) return;
      this.loaded.set(null);
      this.error.set(this.message(e));
      this.busy.set(false);
    }
  }
  private message(e: unknown) {
    return e instanceof Error
      ? e.message
      : 'Could not load site dashboards. Retry or check your access.';
  }
  async createSite() {
    if (!this.access.canConfigure() || !this.access.canCreateAssets()) return;
    await firstValueFrom(
      this.dialog
        .open(LocationDialog, {
          data: { type: 'FACTORY', hierarchy: this.hierarchy() },
          width: '440px',
          maxWidth: 'calc(100vw - 32px)',
        })
        .afterClosed(),
    );
    await this.load();
  }
  async navigate(siteId: string, dashboardId?: string) {
    if (!(await this.canLeave())) return;
    this.draft.set(null);
    await this.router.navigate(
      dashboardId ? ['/dashboards', siteId, dashboardId] : ['/dashboards', siteId],
    );
  }
  async edit() {
    if (!this.editable() || this.selectedId() === SITE_AUTOMATIC || this.busy() || this.saving())
      return;
    if (!(await this.access.canEditAsset(this.siteId()))) return;
    this.editReturn = this.workflow.target(this.router.url);
    this.draft.set(structuredClone(this.selected()!));
    this.draftDefault.set(this.loaded()?.value.defaultDashboardId === this.selectedId());
    this.selectedWidgetId.set(null);
    this.paletteOpen.set(false);
    this.live.pause();
  }
  async create() {
    if (!this.editable() || this.saving() || !(await this.canLeave())) return;
    if ((this.loaded()?.value.dashboards.length ?? 0) >= 20) {
      this.notices.warning('A site can have up to 20 dashboards.');
      return;
    }
    const value = await firstValueFrom(
      this.dialog
        .open(NewSiteDashboardDialog, {
          data: {
            hierarchy: this.hierarchy(),
            sites: [this.site()!],
            siteId: this.siteId(),
            fixedSite: true,
            names: { [this.siteId()]: this.loaded()?.value.dashboards.map((d) => d.name) ?? [] },
          },
          width: '520px',
          maxWidth: '95vw',
        })
        .afterClosed(),
    );
    if (value) {
      try {
        this.beginDraft(value);
      } catch (e) {
        this.notices.failure(this.message(e));
      }
    }
  }
  private beginDraft(value: NewSiteDashboard) {
    this.editReturn = this.workflow.target('') || null;
    if (!this.editable() || value.siteId !== this.siteId())
      throw new Error('You cannot create dashboards in this site.');
    if ((this.loaded()?.value.dashboards.length ?? 0) >= 20)
      throw new Error('A site can have up to 20 dashboards.');
    if (
      this.loaded()?.value.dashboards.some(
        (d) => d.name.toLocaleLowerCase() === value.name.toLocaleLowerCase(),
      )
    )
      throw new Error('That dashboard name already exists in this site.');
    const draft: SiteDashboard = {
      id: 'site-dashboard-' + crypto.randomUUID(),
      name: value.name,
      schemaVersion: 2,
      scope: value.scope,
      widgets: [],
    };
    dashboardAssetIds(this.hierarchy(), this.siteId(), draft);
    this.draft.set(draft);
    this.draftDefault.set(value.isDefault);
    this.paletteOpen.set(true);
    this.selectedWidgetId.set(null);
    this.live.pause();
  }
  async changeScope() {
    const draft = this.draft();
    if (!draft || this.saving()) return;
    const value = await firstValueFrom(
      this.dialog
        .open(NewSiteDashboardDialog, {
          data: {
            hierarchy: this.hierarchy(),
            sites: [this.site()!],
            fixedSite: true,
            names: {
              [this.siteId()]:
                this.loaded()
                  ?.value.dashboards.filter((d) => d.id !== draft.id)
                  .map((d) => d.name) ?? [],
            },
            initial: {
              siteId: this.siteId(),
              name: draft.name,
              isDefault: this.draftDefault(),
              scope: draft.scope ?? { kind: 'site' },
            },
          },
          width: '520px',
          maxWidth: '95vw',
        })
        .afterClosed(),
    );
    if (!value || this.saving()) return;
    try {
      const updated: SiteDashboard = {
        ...draft,
        name: value.name,
        schemaVersion: 2,
        scope: value.scope,
      };
      const ids = dashboardAssetIds(this.hierarchy(), this.siteId(), updated);
      validateSiteBindings(
        { schemaVersion: 1, dashboards: [updated], defaultDashboardId: updated.id },
        ids,
        this.live.models(),
      );
      this.draft.set(updated);
      this.draftDefault.set(value.isDefault);
      this.error.set('');
    } catch {
      this.notices.warning('Remove or rebind widgets outside the new scope before changing it.');
    }
  }
  rename(name: string) {
    this.draft.update((d) => (d ? { ...d, name } : d));
  }
  async chooseAsset(id: string) {
    if (!this.assets().some((a) => a.id === id)) return;
    const widgetId = this.selectedWidgetId();
    this.editor.patch({ assetId: id, measurementId: undefined, cameraId: undefined });
    await this.live.loadAsset(id, this.readContext());
    if (widgetId !== this.selectedWidgetId()) return;
  }
  signals() {
    const w = this.settings(),
      asset = w?.assetId ? this.live.models().get(w.assetId) : null;
    if (!w || !asset) return [];
    return asset.model.telemetry.filter((s) =>
      siteNumeric(w.type)
        ? ['number', 'integer'].includes(s.dataType)
        : w.type === 'state' || w.type === 'availability'
          ? s.id === asset.model.capabilities.stateMonitoring?.signal
          : w.type === 'activity'
            ? s.id === asset.model.capabilities.activityMonitoring?.active
            : true,
    );
  }
  cameras() {
    return (
      this.live.models().get(this.settings()?.assetId ?? '')?.model.capabilities.cameraMonitoring
        ?.cameras ?? []
    );
  }
  chooseMeasurement(id: string) {
    const signal = this.signals().find((s) => s.id === id);
    if (signal)
      this.editor.patch({ measurementId: id, title: signal.name, min: undefined, max: undefined });
  }
  chooseCamera(id: string) {
    const camera = this.cameras().find((c) => c.id === id);
    if (camera) this.editor.patch({ cameraId: id, title: camera.name });
  }
  async save() {
    const d = this.draft(),
      loaded = this.loaded();
    if (!d || !loaded || this.saving()) return;
    this.error.set('');
    this.saving.set(true);
    try {
      const dashboards = loaded.value.dashboards.some((x) => x.id === d.id)
        ? loaded.value.dashboards.map((x) => (x.id === d.id ? d : x))
        : [...loaded.value.dashboards, d];
      const value = parseSitePresentation({
        ...loaded.value,
        dashboards,
        defaultDashboardId: this.draftDefault()
          ? d.id
          : loaded.value.defaultDashboardId === d.id
            ? SITE_AUTOMATIC
            : loaded.value.defaultDashboardId,
      });
      validateSiteBindings(
        { ...value, dashboards: [d], defaultDashboardId: d.id },
        new Set(this.assets().map((a) => a.id)),
        this.live.models(),
      );
      const saved = await this.store.save(this.siteId(), value, loaded);
      if (this.destroy.destroyed) return;
      this.loaded.set(saved);
      this.selectedId.set(d.id);
      this.draft.set(null);
      this.selectedWidgetId.set(null);
      this.notices.success('Site dashboard saved.');
      this.saving.set(false);
      const target = this.editReturn || '/dashboards/' + this.siteId() + '/' + d.id;
      this.editReturn = null;
      if (this.router.url === target) {
        this.live.watchOverview(this.readContext());
        await this.live.loadBindings(this.readContext());
      } else await this.router.navigateByUrl(target);
    } catch (e) {
      this.error.set(this.message(e));
      this.notices.failure(this.error());
    } finally {
      this.saving.set(false);
    }
  }
  async makeDefault() {
    if (!this.loaded() || !this.editable() || this.saving()) return;
    await this.persist({ ...this.loaded()!.value, defaultDashboardId: this.selectedId() });
  }
  async removeDashboard() {
    const d = this.selected();
    if (!d || d.id === SITE_AUTOMATIC || !this.editable() || this.saving()) return;
    const ok = await firstValueFrom(
      this.dialog
        .open(RemoveDashboardDialog, {
          data: { name: d.name, widgets: d.widgets.length },
          width: '420px',
        })
        .afterClosed(),
    );
    if (!ok) return;
    const p = this.loaded()!.value;
    await this.persist({
      ...p,
      dashboards: p.dashboards.filter((x) => x.id !== d.id),
      defaultDashboardId: p.defaultDashboardId === d.id ? SITE_AUTOMATIC : p.defaultDashboardId,
    });
  }
  private async persist(value: LoadedSitePresentation['value']) {
    if (!this.loaded()) return;
    this.saving.set(true);
    try {
      this.loaded.set(await this.store.save(this.siteId(), value, this.loaded()!));
      this.notices.success('Site dashboards updated.');
      this.saving.set(false);
      this.selectedId.set(value.defaultDashboardId);
      await this.router.navigate(['/dashboards', this.siteId(), value.defaultDashboardId]);
    } catch (e) {
      this.error.set(this.message(e));
      this.notices.failure(this.error());
    } finally {
      this.saving.set(false);
    }
  }
  async cancel() {
    if (await this.canLeave()) {
      this.draft.set(null);
      this.selectedWidgetId.set(null);
      this.error.set('');
      const target = this.editReturn || this.workflow.target('');
      this.editReturn = null;
      if (target && target !== this.router.url) await this.router.navigateByUrl(target);
      else await this.load();
    }
  }
  hasUnsavedChanges() {
    const d = this.draft();
    if (!d) return false;
    const saved = this.loaded()?.value.dashboards.find((x) => x.id === d.id);
    return (
      JSON.stringify(d) !== JSON.stringify(saved) ||
      this.draftDefault() !== (this.loaded()?.value.defaultDashboardId === d.id)
    );
  }
  async canLeave() {
    if (this.saving()) return false;
    return (
      !this.hasUnsavedChanges() ||
      (await firstValueFrom(
        this.dialog.open(UnsavedChangesDialog, { width: '420px' }).afterClosed(),
      )) === true
    );
  }
  @HostListener('window:beforeunload', ['$event']) reload(event: BeforeUnloadEvent) {
    if (this.saving() || this.hasUnsavedChanges()) {
      event.preventDefault();
      event.returnValue = '';
    }
  }
  openProperties(id: string) {
    this.propertiesTrigger = this.host.nativeElement.ownerDocument.activeElement as HTMLElement;
    this.selectedWidgetId.set(id);
    afterNextRender(
      () => {
        this.host.nativeElement
          .querySelector<HTMLElement>('.properties')
          ?.scrollIntoView({ block: 'start' });
        this.host.nativeElement
          .querySelector<HTMLButtonElement>('.close-properties')
          ?.focus({ preventScroll: true });
      },
      { injector: this.injector },
    );
  }
  @HostListener('document:keydown.escape') closeSettings() {
    this.selectedWidgetId.set(null);
    if (this.propertiesTrigger?.isConnected) this.propertiesTrigger.focus();
    this.propertiesTrigger = null;
  }
  /** One route-load generation, while all scope callbacks resolve current native/profile choices. */
  private readContext(generation = this.generation): SiteDashboardReadContext {
    return {
      siteId: () => this.siteId(),
      allowed: () => this.allowed(),
      allowsAsset: (id) => this.profile.allowsAsset(id),
      widgets: () => this.selected()?.widgets ?? [],
      editing: () => !!this.draft(),
      isCurrent: () => generation === this.generation,
    };
  }

  sourceError(w: SiteWidget) {
    return (
      this.live.sourceErrors().get(w.assetId ?? '') ??
      this.live.readings().get((w.assetId ?? '') + '/' + w.measurementId)?.error ??
      ''
    );
  }
}
