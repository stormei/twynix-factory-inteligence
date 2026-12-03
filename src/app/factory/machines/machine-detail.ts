import { AssetViewNavigation } from './asset-view-navigation';
import { AssetDashboardMenu } from '../dashboards/asset-dashboard-menu';
import { LinkedDashboardReader } from '../dashboards/linked-dashboard-reader';
import {
  reportReturnUrl,
  assetSectionQuery,
  assetSwitchQuery,
  workspaceReturnUrl,
} from '../../core/layout/navigation-model.js';
import { measurementInvestigationId } from '../model/measurement-investigation';
import { DashboardLibraryApi } from '../../core/api/dashboard-library';
import {
  assetDashboardLaunch,
  parseAssetDashboardLaunch,
  type AssetDashboardLaunch,
  savedDashboardChoices,
} from '../model/asset-dashboard-launch';
import { LocationNavigationState } from '../organization/location-navigation-state';
import { WorkflowReturn } from '../../core/layout/workflow-return';
import { AssetLocationActions } from '../organization/asset-location-actions';
import { usesMachineMonitoring } from '../model/monitoring-profile.js';
import { OperatorDowntime } from '../downtime/operator-downtime';
import { alarmViewScope, alarmScopeQuery } from '../model/machine-alarms';
import { AssetShortcutStore } from '../../core/config/asset-shortcuts';
import { ViewerWorkspaceStore } from '../../core/config/viewer-workspace';
import { MeasurementAccessDialog } from './measurement-access-dialog';
import { ViewerShiftSummary } from './viewer-shift-summary';
import { FormsModule } from '@angular/forms';
import { AssetSwitcherDialog } from './asset-switcher-dialog';
import { acceptsCurrentReading } from '../model/current-reading.js';
import { CdkTrapFocus } from '@angular/cdk/a11y';
import { AssetNavigationContext } from '../../core/layout/asset-navigation-context.js';
import { AuthSession } from '../../core/auth/auth-session.js';
import { MachineAlarms } from '../operations/machine-alarms';
import { MachineNotes } from '../operations/machine-notes';
import { MatDialog } from '@angular/material/dialog';
import { UnsavedChangesDialog } from '../../shared/ui/unsaved-changes-dialog';
import { resolveWidgetCamera } from '../model/machine-cameras.js';
import { CameraViewer } from '../../shared/camera/camera-viewer.js';
import {
  AUTOMATIC_DASHBOARD_ID,
  machineDashboards,
  resolveMachineDashboard,
} from '../model/automatic-dashboard.js';
import { MachineTimeline } from './machine-timeline.js';
import {
  compactEmptyAvailabilityLayout,
  expandAvailabilityLayout,
} from '../model/dashboard-layout.js';
import { machineLoadErrorMessage } from '../../core/api/machine-read-recovery.js';
import { AvailabilityWidget } from './availability-widget.js';
import {
  availabilityPresentation,
  type AvailabilityReading,
} from '../model/availability-report.js';
import {
  stateHistorySamples,
  stateHistoryTransitions,
  type HistoricalStatePoint,
} from '../model/state-history.js';
import { NumericWidget } from './numeric-widget.js';
import { ConnectionStatus } from '../../shared/ui/connection-status.js';
import { StateBadge } from '../../shared/ui/state-badge.js';
import { QudtUnitSymbol } from '../../shared/qudt/qudt-unit-symbol.js';
import { Gridster, GridsterItem } from 'angular-gridster2';
import { dashboardGridOptions } from './dashboard-grid-options.js';
import { StateHistoryChart } from './state-history-chart.js';
import { DatePipe, NgTemplateOutlet } from '@angular/common';
import {
  Component,
  computed,
  DestroyRef,
  inject,
  OnDestroy,
  OnInit,
  input,
  output,
  signal,
  viewChild,
  HostListener,
  ElementRef,
  Injector,
  afterNextRender,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { MatMenuModule } from '@angular/material/menu';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, Router, RouterLink, type UrlTree } from '@angular/router';
import {
  EMPTY,
  combineLatest,
  from,
  firstValueFrom,
  distinctUntilChanged,
  catchError,
  filter,
  forkJoin,
  map,
  merge,
  of,
  Subject,
  switchMap,
  tap,
} from 'rxjs';
import { Subscription } from 'rxjs';
import {
  ThingsBoardFactoryApi,
  type MachineActivityReading,
  type MachineMeasurementReading,
  type MachineStateReading,
  type TelemetryPoint,
} from '../../core/api/thingsboard-factory-api.js';
import {
  ThingsBoardRealtime,
  type RealtimeConnectionState,
} from '../../core/realtime/thingsboard-realtime.js';
import { planTelemetrySubscriptions } from '../../core/realtime/telemetry-subscriptions.js';
import { MACHINE_STATES } from '../model/factory-model.js';
import type { FactoryAsset, MachineDashboardWidget } from '../model/factory-model.js';

@Component({
  selector: 'factory-machine-detail',
  imports: [
    AssetViewNavigation,
    AssetDashboardMenu,
    LinkedDashboardReader,
    NgTemplateOutlet,
    ViewerShiftSummary,
    OperatorDowntime,
    MatMenuModule,
    FormsModule,
    CdkTrapFocus,
    CameraViewer,
    MachineAlarms,
    MachineNotes,
    StateBadge,
    ConnectionStatus,
    QudtUnitSymbol,
    DatePipe,
    MatButtonModule,
    RouterLink,
    Gridster,
    GridsterItem,
    StateHistoryChart,
    NumericWidget,
    AvailabilityWidget,
    MachineTimeline,
  ],
  templateUrl: './machine-detail.html',
  styleUrls: [
    './machine-detail.scss',
    './machine-dashboard.scss',
    './asset-display.scss',
    './viewer-dashboard.scss',
  ],
})
export class MachineDetailPage implements OnInit, OnDestroy {
  protected readonly workflow = inject(WorkflowReturn);
  protected readonly machineMonitoring = computed(() => {
    const model = this.machine()?.model;
    return model ? usesMachineMonitoring(model) : false;
  });
  protected readonly shortcuts = inject(AssetShortcutStore);
  private readonly access = inject(AuthSession);
  protected readonly canMoveAsset = this.access.canConfigure;
  protected readonly locationMoves = inject(AssetLocationActions);
  protected readonly viewerMode = this.access.viewerMode;
  protected readonly viewerWorkspace = inject(ViewerWorkspaceStore);
  protected readonly rotationPaused = signal(false);
  private rotationTimer: ReturnType<typeof setInterval> | null = null;
  protected readonly equipmentNavigation = inject(LocationNavigationState);
  protected readonly assignedAssetChoices = computed(() =>
    this.equipmentNavigation
      .hierarchy()
      .assets.filter((a) => a.type === 'MACHINE' && this.viewerWorkspace.allowsAsset(a.id))
      .sort((a, b) => a.name.localeCompare(b.name)),
  );
  protected readonly quickAssetChoices = computed(() => {
    const choices = this.assignedAssetChoices();
    if (choices.length <= 12) return choices;
    const current = choices.find((a) => a.id === this.assetId());
    return [
      ...(current ? [current] : []),
      ...choices.filter((a) => a.id !== current?.id).slice(0, current ? 11 : 12),
    ];
  });
  protected readonly canSwitchAsset = computed(
    () =>
      this.equipmentNavigation.loading() ||
      !!this.equipmentNavigation.error() ||
      this.assignedAssetChoices().length > 1,
  );
  protected restoreAssetMenuFocus(): void {
    afterNextRender(
      () => {
        if (!this.loading())
          this.host.nativeElement
            .querySelector<HTMLButtonElement>('.viewer-asset-selector')
            ?.focus();
      },
      { injector: this.injector },
    );
  }
  protected async openAssignedAsset(id: string): Promise<void> {
    if (
      this.loading() ||
      id === this.assetId() ||
      !this.assignedAssetChoices().some((a) => a.id === id) ||
      !this.viewerWorkspace.allowsAsset(id)
    )
      return;
    await this.router.navigate(['/machines', id], {
      queryParams: assetSwitchQuery(this.route.snapshot.queryParams, this.assetId()),
    });
  }
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  protected readonly operatorMode = signal(false);
  private displayTrigger: HTMLElement | null = null;
  protected enterDisplay(): void {
    if (this.context() || this.workspaceView() !== 'dashboard' || this.loading() || !this.machine())
      return;
    this.displayTrigger = this.host.nativeElement.ownerDocument.activeElement as HTMLElement;
    this.operatorMode.set(true);
    this.startRotation();
    afterNextRender(
      () =>
        this.host.nativeElement.querySelector<HTMLButtonElement>('.exit-asset-display')?.focus(),
      { injector: this.injector },
    );
  }
  protected exitDisplay(): void {
    this.operatorMode.set(false);
    this.stopRotation();
    if (!this.context())
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParamsHandling: 'merge',
        queryParams: { display: null, rotationPaused: null },
        replaceUrl: true,
      });
    afterNextRender(
      () => {
        if (this.displayTrigger?.isConnected) this.displayTrigger.focus();
        else
          this.host.nativeElement.querySelector<HTMLButtonElement>('.enter-asset-display')?.focus();
      },
      { injector: this.injector },
    );
  }
  @HostListener('document:keydown.escape')
  protected displayEscape(): void {
    if (this.operatorMode() && !this.dialogs.openDialogs.length) this.exitDisplay();
  }
  protected readonly editable = signal(false);
  protected measurementError(widget: MachineDashboardWidget): string | null {
    return this.measurements().find((item) => item.signal.id === widget.signalId)?.error || null;
  }
  protected measurementStatus(widget: MachineDashboardWidget): string {
    return (
      this.measurements().find((item) => item.signal.id === widget.signalId)?.error ||
      'No current value'
    );
  }
  readonly context = input<{ assetId: string; dashboardId: string } | null>(null);
  readonly embeddedRead = input(false);
  protected readonly catalogueMode = computed(() => this.route.snapshot.data['catalogue'] === true);
  readonly editRequested = output<void>();
  private readonly contextChanges = toObservable(this.context);

  private readonly assetNavigation = inject(AssetNavigationContext);
  private readonly api = inject(ThingsBoardFactoryApi);
  private readonly dashboardDirectory = inject(DashboardLibraryApi);
  protected readonly noDashboardSelected = signal(false);
  private readonly realtimeApi = inject(ThingsBoardRealtime);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly retryRequests = new Subject<void>();
  private realtimeSubscription?: Subscription;
  private historySubscription?: Subscription;
  private timelineStateSubscription?: Subscription;

  private readonly notesPanel = viewChild(MachineNotes);
  private readonly downtimePanel = viewChild(OperatorDowntime);
  private readonly dialogs = inject(MatDialog);
  private readonly router = inject(Router);
  protected openMeasurementAccess() {
    if (this.machine())
      this.dialogs.open(MeasurementAccessDialog, {
        data: this.machine(),
        width: '600px',
        maxWidth: '95vw',
      });
  }
  protected toggleRotation() {
    this.rotationPaused.update((p) => !p);
  }
  private stopRotation() {
    if (this.rotationTimer) clearInterval(this.rotationTimer);
    this.rotationTimer = null;
  }
  private startRotation() {
    this.stopRotation();
    const p = this.viewerWorkspace.profile();
    if (!p?.display.rotate) return;
    this.rotationTimer = setInterval(() => {
      if (
        !this.operatorMode() ||
        this.rotationPaused() ||
        this.host.nativeElement.ownerDocument.hidden ||
        this.dialogs.openDialogs.length ||
        this.realtimeState() !== 'connected'
      )
        return;
      const dashboards = this.machineDashboards();
      if (dashboards.length < 2) return;
      const i = dashboards.findIndex((d) => d.id === this.selectedDashboardId());
      void this.selectDashboard(dashboards[(i + 1) % dashboards.length]!.id);
    }, p.display.intervalSeconds * 1000);
  }
  protected async switchAsset(): Promise<void> {
    if (this.context() || this.loading() || !this.machine()) return;
    const id = await firstValueFrom(
      this.dialogs
        .open(AssetSwitcherDialog, {
          width: '480px',
          maxWidth: 'calc(100vw - 32px)',
          autoFocus: 'input',
          restoreFocus: true,
          data: { currentId: this.assetId() },
        })
        .afterClosed(),
    );
    // Path changes run the existing canDeactivate guard; do not prompt twice.
    if (!id || id === this.assetId()) return;
    await this.router.navigate(['/machines', id], {
      queryParams: assetSwitchQuery(this.route.snapshot.queryParams, this.assetId()),
    });
  }
  protected async openAssetDashboard(): Promise<void> {
    await this.setWorkspace('dashboard');
    if (this.workspaceView() === 'dashboard') this.retry();
  }
  protected async selectDashboard(id: string): Promise<void> {
    const asset = this.machine();
    if (
      !asset ||
      !this.machineDashboards().some((dashboard) => dashboard.id === id) ||
      !(await this.canLeave())
    )
      return;
    await this.router.navigate(['/machines', asset.id, 'dashboard', id], {
      queryParams: {
        ...assetSectionQuery(this.route.snapshot.queryParams, 'dashboard'),
        dashboard: null,
        dashboardOwner: null,
        dashboardType: null,
        display: this.operatorMode() ? '1' : null,
        rotationPaused: this.rotationPaused() ? '1' : null,
      },
    });
  }
  protected readonly workspaceView = signal('dashboard');
  protected readonly alarmReturn = signal<{
    route: string;
    query: Record<string, string | number | null>;
  } | null>(null);
  protected readonly reportBack = signal<UrlTree | null>(null);
  protected readonly reviewReturn = signal<Record<string, string | number | null> | null>(null);
  protected readonly investigationStart = signal(0);
  protected readonly investigationEnd = signal(0);
  protected readonly investigationSignals = signal<string[] | null>(null);
  private readonly requestedMeasurementReturn = signal<string | null>(null);
  protected readonly measurementOrigin = signal('/machines');
  protected readonly measurementReturn = computed(() =>
    this.editable() && this.machine()
      ? measurementInvestigationId(
          this.requestedMeasurementReturn(),
          this.machine()!.model.telemetry,
        )
      : null,
  );
  async canLeave(): Promise<boolean> {
    if (this.downtimePanel() && !(await this.downtimePanel()!.canLeave())) return false;
    if (this.notesPanel()?.busy()) return false;
    if (!this.notesPanel()?.hasUnsavedChanges()) return true;
    return (
      (await firstValueFrom(
        this.dialogs.open(UnsavedChangesDialog, { width: '420px' }).afterClosed(),
      )) === true
    );
  }
  @HostListener('window:beforeunload', ['$event'])
  protectReload(event: BeforeUnloadEvent): void {
    if (
      this.downtimePanel()?.hasUnsavedChanges() ||
      this.notesPanel()?.hasUnsavedChanges() ||
      this.notesPanel()?.busy()
    ) {
      event.preventDefault();
      event.returnValue = '';
    }
  }
  protected async setWorkspace(view: string): Promise<void> {
    if (view !== this.workspaceView() && !(await this.canLeave())) {
      if (!this.context())
        void this.router.navigate([], {
          relativeTo: this.route,
          queryParamsHandling: 'merge',
          queryParams: { view: this.workspaceView() === 'dashboard' ? null : this.workspaceView() },
          replaceUrl: true,
        });
      return;
    }
    this.workspaceView.set(view);
    this.setTimeline(view === 'timeline');
    if (
      view === 'trends' ||
      view === 'alarms' ||
      view === 'notes' ||
      view === 'shift' ||
      view === 'downtime'
    ) {
      this.stopRealtime();
      this.stopHistory();
    }
    if (!this.context())
      await this.router.navigate([], {
        relativeTo: this.route,
        queryParamsHandling: 'merge',
        queryParams: { view: view === 'dashboard' ? null : view },
        replaceUrl: true,
      });
  }
  protected readonly timelineVisible = signal(false);
  protected readonly availability = signal<AvailabilityReading | null>(null);
  protected readonly availabilityError = signal('');
  protected readonly gridOptions = dashboardGridOptions(false);
  protected readonly assetId = signal('');
  protected readonly linkedReference = signal<AssetDashboardLaunch | null>(null);
  protected readonly linkedName = signal('');
  protected readonly linkedEditable = signal(false);
  protected readonly dashboardName = computed(
    () => this.linkedName() || this.selectedDashboard()?.name || 'Dashboard',
  );
  protected readonly dashboardReference = computed<AssetDashboardLaunch | null>(
    () =>
      this.linkedReference() ||
      (this.selectedDashboardId()
        ? {
            schemaVersion: 1,
            ownerType: 'MACHINE',
            ownerId: this.assetId(),
            dashboardId: this.selectedDashboardId()!,
          }
        : null),
  );
  protected dashboardEdit() {
    const ref = this.dashboardReference();
    if (
      !ref ||
      ref.dashboardId === '__automatic' ||
      !(this.linkedReference() ? this.linkedEditable() : this.editable())
    )
      return null;
    return ref.ownerType === 'FACTORY'
      ? {
          href: ['/dashboards', ref.ownerId, ref.dashboardId],
          query: { edit: '1', ...this.workflow.editorQuery() },
        }
      : {
          href: ['/dashboards/assets', ref.ownerId, ref.dashboardId, 'edit'],
          query: this.workflow.editorQuery(),
        };
  }
  protected async selectReference(ref: AssetDashboardLaunch): Promise<void> {
    if (ref.ownerType === 'MACHINE' && ref.ownerId === this.assetId()) {
      await this.selectDashboard(ref.dashboardId);
      return;
    }
    if (!(await this.canLeave())) return;
    await this.router.navigate(['/machines', this.assetId()], {
      queryParams: {
        ...assetSectionQuery(this.route.snapshot.queryParams, 'dashboard'),
        dashboardOwner: ref.ownerId,
        dashboardType: ref.ownerType,
        dashboard: ref.dashboardId,
      },
    });
  }
  protected readonly requestedDashboardId = signal<string | null>(null);
  protected readonly selectedDashboardId = signal<string | null>(null);
  protected readonly machine = signal<FactoryAsset | null>(null);
  protected readonly activity = signal<MachineActivityReading | null>(null);
  protected readonly machineState = signal<MachineStateReading | null>(null);
  protected readonly currentStateObservation = computed<HistoricalStatePoint | null>(() => {
    const point = this.machineState()?.point;
    if (
      !point ||
      typeof point.value !== 'string' ||
      !MACHINE_STATES.includes(point.value as (typeof MACHINE_STATES)[number])
    )
      return null;
    return { state: point.value as (typeof MACHINE_STATES)[number], timestamp: point.timestamp };
  });
  protected readonly historySamples = signal<HistoricalStatePoint[]>([]);
  protected readonly historyStart = signal(0);
  protected readonly historyEnd = signal(0);
  protected readonly historyLoading = signal(false);
  protected readonly historyError = signal('');
  protected readonly historyLimited = signal(false);
  protected readonly historyMinutes = signal(15);
  protected readonly recentHistory = computed(() =>
    stateHistoryTransitions(this.historySamples(), this.historyStart(), this.historyEnd())
      .reverse()
      .slice(0, 3),
  );
  protected readonly measurements = signal<MachineMeasurementReading[]>([]);
  protected readonly loading = signal(true);
  protected readonly activityLoading = signal(false);
  protected readonly error = signal('');
  protected readonly realtimeState = signal<RealtimeConnectionState | 'idle'>('idle');
  protected readonly realtimeMessage = signal('');
  protected readonly expandedAvailability = signal<string[]>([]);
  protected readonly dashboardWidgets = computed(() =>
    expandAvailabilityLayout(
      this.isAutomaticDashboard() &&
        !availabilityPresentation(this.availability(), Date.now()).report
        ? compactEmptyAvailabilityLayout(this.selectedDashboard()?.widgets ?? [])
        : (this.selectedDashboard()?.widgets ?? []),
      this.expandedAvailability(),
    ),
  );
  protected expandAvailability(id: string, open: boolean): void {
    this.expandedAvailability.update((ids) =>
      open ? [...new Set([...ids, id])] : ids.filter((item) => item !== id),
    );
    if (
      !open &&
      !this.expandedAvailability().length &&
      !this.dashboardWidgets().some(
        (widget) => widget.type === 'stateChanges' || widget.type === 'availabilityTimeline',
      )
    )
      this.stopHistory();
  }
  protected readonly machineDashboards = computed(() =>
    this.machine()
      ? machineDashboards(this.machine()!.model).filter((d) =>
          this.viewerWorkspace.allowsDashboard(this.machine()!.id, d.id),
        )
      : [],
  );
  protected readonly automaticOverviewAvailable = computed(() =>
    this.machineDashboards().some((d) => d.id === AUTOMATIC_DASHBOARD_ID),
  );
  protected openAssetOverview(): Promise<void> {
    return this.selectDashboard(AUTOMATIC_DASHBOARD_ID);
  }
  protected readonly selectedDashboard = computed(
    () => this.machineDashboards().find((item) => item.id === this.selectedDashboardId()) ?? null,
  );
  protected readonly dashboardFallback = computed(() => {
    const requested = this.requestedDashboardId();
    return (
      !!requested &&
      !!this.machine() &&
      !this.machineDashboards().some((dashboard) => dashboard.id === requested)
    );
  });
  protected readonly isAutomaticDashboard = computed(
    () => this.selectedDashboardId() === AUTOMATIC_DASHBOARD_ID,
  );
  protected readonly hasCustomDashboard = computed(() => this.machineDashboards().length > 0);

  ngOnDestroy(): void {
    this.stopRotation();
    this.stopRealtime();
    this.stopHistory();
    this.timelineStateSubscription?.unsubscribe();
  }

  ngOnInit(): void {
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const view = params.get('view') || 'dashboard';
      if (
        !['dashboard', 'trends', 'timeline', 'alarms', 'notes', 'shift', 'downtime'].includes(view)
      )
        return;
      this.rotationPaused.set(params.get('rotationPaused') === '1');
      const returnKind = params.get('alarmReturn');
      const alarmScope = alarmViewScope({
        get: (key) => params.get('alarm' + key[0]!.toUpperCase() + key.slice(1)),
      });
      const currentAsset = this.route.snapshot.paramMap.get('assetId');
      this.alarmReturn.set(
        (returnKind === 'inbox' || returnKind === 'asset') && alarmScope.assetId === currentAsset
          ? {
              route: returnKind === 'inbox' ? '/alarms' : '/machines/' + currentAsset,
              query:
                returnKind === 'inbox'
                  ? alarmScopeQuery(alarmScope)
                  : { view: 'alarms', ...alarmScopeQuery(alarmScope, true) },
            }
          : null,
      );
      const reportOrigin = reportReturnUrl(params.get('reportReturn'));
      this.reportBack.set(reportOrigin ? this.router.parseUrl(reportOrigin) : null);
      const reviewDay = params.get('reviewDay') || '';
      this.reviewReturn.set(
        /^\d{4}-\d{2}-\d{2}$/.test(reviewDay)
          ? {
              view: 'downtime',
              machine: params.get('reviewMachine') || this.route.snapshot.paramMap.get('assetId'),
              day: params.get('reviewSelectionDay') === 'all' ? 'all' : reviewDay,
              days: params.get('reviewDays') === '31' ? 31 : 7,
              reason: params.get('reviewReason'),
              unassigned: params.get('reviewUnassigned') === 'true' ? 'true' : null,
            }
          : null,
      );
      let signals: string[] | null = null;
      if (params.has('signals')) {
        try {
          const parsed: unknown = JSON.parse(params.get('signals')!);
          signals = Array.isArray(parsed)
            ? parsed.filter((id): id is string => typeof id === 'string').slice(0, 3)
            : [];
        } catch {
          signals = [];
        }
      }
      this.investigationSignals.set(signals);
      this.requestedMeasurementReturn.set(params.get('returnMeasurement'));
      this.measurementOrigin.set(workspaceReturnUrl(params.get('measurementOrigin'), '/machines'));
      const start = Number(params.get('from')),
        end = Number(params.get('to'));
      this.investigationStart.set(start > 0 && end > start && end - start <= 86400000 ? start : 0);
      this.investigationEnd.set(this.investigationStart() ? end : 0);
      if (view !== this.workspaceView()) void this.setWorkspace(view);
    });
    const routeState = combineLatest([this.route.paramMap, this.route.queryParamMap]).pipe(
      map(([params, query]) => ({
        selection: [
          query.get('dashboardType'),
          query.get('dashboardOwner'),
          query.get('dashboard'),
        ].join(':'),
        assetId: params.get('assetId'),
        dashboardId: params.get('dashboardId'),
      })),
      distinctUntilChanged(
        (a, b) =>
          a.assetId === b.assetId && a.dashboardId === b.dashboardId && a.selection === b.selection,
      ),
      filter((value): value is typeof value & { assetId: string } => !!value.assetId),
    );
    const requests = merge(
      routeState.pipe(filter(() => !this.context())),
      this.contextChanges.pipe(filter((context) => context !== null)),
      this.retryRequests.pipe(
        map(() => ({ assetId: this.assetId(), dashboardId: this.requestedDashboardId() })),
      ),
    );

    requests
      .pipe(
        tap(({ assetId, dashboardId }) => {
          this.stopRealtime();
          this.timelineStateSubscription?.unsubscribe();
          this.timelineVisible.set(this.workspaceView() === 'timeline');
          this.assetId.set(assetId);
          this.requestedDashboardId.set(dashboardId);
          this.machine.set(null);
          this.noDashboardSelected.set(false);
          this.selectedDashboardId.set(null);
          this.linkedReference.set(null);
          this.linkedName.set('');
          this.linkedEditable.set(false);
          this.activity.set(null);
          this.machineState.set(null);
          this.availability.set(null);
          this.availabilityError.set('');
          this.stopHistory();
          this.historyStart.set(0);
          this.historyEnd.set(0);
          this.expandedAvailability.set([]);
          this.historySamples.set([]);
          this.measurements.set([]);
          this.activityLoading.set(false);
          this.error.set('');
          this.loading.set(true);
        }),
        switchMap(({ assetId, dashboardId }) =>
          from(this.viewerMode() ? this.viewerWorkspace.ready() : Promise.resolve()).pipe(
            switchMap(() => {
              if (!this.viewerWorkspace.allowsAsset(assetId))
                throw new Error('This asset is not assigned to your viewer workspace.');
              return this.api.loadMachine(assetId);
            }),
            switchMap((machine) => {
              if (dashboardId || this.context() || this.workspaceView() !== 'dashboard')
                return of(machine);
              const query = this.route.snapshot.queryParamMap;
              const explicit =
                query.has('dashboard') || query.has('dashboardOwner') || query.has('dashboardType');
              const ref = explicit
                ? parseAssetDashboardLaunch({
                    schemaVersion: 1,
                    ownerType: query.get('dashboardType'),
                    ownerId: query.get('dashboardOwner'),
                    dashboardId: query.get('dashboard'),
                  })
                : assetDashboardLaunch(machine.model.presentation, machine.id);
              if (!ref) {
                this.noDashboardSelected.set(true);
                return of(machine);
              }
              if (
                this.viewerMode() &&
                ref.ownerType === 'MACHINE' &&
                (!this.viewerWorkspace.allowsAsset(ref.ownerId) ||
                  !this.viewerWorkspace.allowsDashboard(ref.ownerId, ref.dashboardId))
              )
                throw new Error('This dashboard is not assigned to your viewer workspace.');
              if (ref.ownerType === 'MACHINE' && ref.ownerId === machine.id) {
                if (!machineDashboards(machine.model).some((d) => d.id === ref.dashboardId))
                  throw new Error(
                    'The selected dashboard is unavailable. Choose another dashboard in asset configuration.',
                  );
                this.requestedDashboardId.set(ref.dashboardId);
                return of(machine);
              }
              return from(this.dashboardDirectory.load(ref.ownerType, [ref.ownerId])).pipe(
                map((owners) => {
                  const choice = owners
                    .flatMap((owner) => savedDashboardChoices(owner))
                    .find(
                      (c) =>
                        c.ref.dashboardId === ref.dashboardId &&
                        c.ref.ownerId === ref.ownerId &&
                        c.ref.ownerType === ref.ownerType,
                    );
                  if (!choice)
                    throw new Error(
                      'The selected dashboard is unavailable. Choose another dashboard in asset configuration.',
                    );
                  this.linkedReference.set(ref);
                  this.linkedName.set(choice.name);
                  void this.access.canEditAsset(ref.ownerId).then((allowed) => {
                    if (this.linkedReference() === ref) this.linkedEditable.set(allowed);
                  });
                  return machine;
                }),
              );
            }),
            switchMap((machine) => {
              this.machine.set(machine);
              this.shortcuts.visited(machine.id);
              if (!this.embeddedRead())
                this.assetNavigation.publish(machine.id, machine.label || machine.name);
              this.editable.set(false);
              void this.access.canEditAsset(machine.id).then((allowed) => {
                if (this.machine()?.id === machine.id) this.editable.set(allowed);
              });
              if (this.linkedReference() && this.workspaceView() === 'dashboard') {
                this.loading.set(false);
                return EMPTY;
              }
              if (this.workspaceView() === 'trends') {
                this.loading.set(false);
                return EMPTY;
              }
              if (this.noDashboardSelected() && this.workspaceView() === 'dashboard') {
                this.selectedDashboardId.set(null);
                this.loading.set(false);
                return EMPTY;
              }
              const available = this.machineDashboards();
              const selectedRequest = this.requestedDashboardId();
              if (
                (this.viewerMode() || this.embeddedRead() || this.catalogueMode()) &&
                selectedRequest &&
                !available.some((d) => d.id === selectedRequest)
              )
                throw new Error(
                  this.viewerMode()
                    ? 'This dashboard is not assigned to your viewer workspace.'
                    : 'The selected dashboard is unavailable.',
                );
              const normal = resolveMachineDashboard(machine.model, selectedRequest);
              const dashboard =
                this.viewerMode() && !available.some((d) => d.id === normal?.id)
                  ? available[0]
                  : normal;
              if (this.viewerMode() && !dashboard)
                throw new Error('No dashboards are assigned for this asset.');
              this.selectedDashboardId.set(dashboard?.id ?? null);
              this.loading.set(false);
              if (this.route.snapshot.queryParamMap.get('display') === '1') this.enterDisplay();
              this.activityLoading.set(true);
              const requested = dashboard
                ? new Set(
                    dashboard.widgets
                      .filter(
                        (widget) =>
                          widget.type !== 'availability' &&
                          widget.type !== 'availabilityTimeline' &&
                          widget.type !== 'camera',
                      )
                      .map((widget) => widget.signalId),
                  )
                : undefined;
              const activityId = machine.model.capabilities.activityMonitoring?.active;
              const stateId = machine.model.capabilities.stateMonitoring?.signal;
              const fallback = !dashboard;
              const showAvailability =
                fallback ||
                dashboard?.widgets.some(
                  (w) => w.type === 'availability' || w.type === 'availabilityTimeline',
                );
              return forkJoin({
                availability: showAvailability
                  ? this.api.loadAvailability(machine.id).pipe(
                      catchError(() => {
                        this.availabilityError.set('Availability unavailable');
                        return of(null);
                      }),
                    )
                  : of(null),
                activity:
                  fallback || (!!activityId && requested?.has(activityId))
                    ? this.api.loadActivity(machine)
                    : of({ signal: null, label: 'Activity', point: null, source: null }),
                machineState:
                  fallback || (!!stateId && requested?.has(stateId))
                    ? this.api
                        .loadMachineState(machine)
                        .pipe(catchError(() => of({ signal: null, point: null, source: null })))
                    : of({ signal: null, point: null, source: null }),
                measurements: this.api.loadMachineMeasurements(machine, requested),
              }).pipe(
                tap(({ activity, machineState, measurements, availability }) => {
                  this.availability.set(availability);
                  this.activity.set(activity);
                  this.machineState.set(machineState);
                  this.measurements.set(measurements);
                  this.activityLoading.set(false);
                  if (this.workspaceView() === 'dashboard')
                    this.startRealtime(activity, machineState, measurements, !!showAvailability);
                  else if (this.workspaceView() === 'timeline') this.setTimeline(true);
                  if (
                    this.workspaceView() === 'dashboard' &&
                    dashboard?.widgets.some(
                      (widget) =>
                        widget.type === 'stateChanges' || widget.type === 'availabilityTimeline',
                    )
                  )
                    this.loadHistory(machine);
                }),
                map(({ activity }) => ({ activity, error: '' })),
                catchError((error: unknown) =>
                  of({ activity: null, error: this.errorMessage(error) }),
                ),
              );
            }),
            catchError((error: unknown) => of({ activity: null, error: this.errorMessage(error) })),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((result) => {
        this.activity.set(result.activity);
        this.error.set(result.error);
        this.loading.set(false);
        this.activityLoading.set(false);
      });
  }

  protected setTimeline(open: boolean): void {
    this.timelineVisible.set(open);
    this.stopRealtime();
    this.stopHistory();
    this.timelineStateSubscription?.unsubscribe();
    const machine = this.machine();
    if (!machine) return;
    const empty = { signal: null, point: null, source: null };
    if (open) {
      const state = this.machineState();
      if (state?.signal && state.source)
        this.startRealtime({ ...empty, label: '' }, state, [], false);
      else
        this.timelineStateSubscription = this.api
          .loadMachineState(machine)
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: (reading) => {
              if (!this.timelineVisible() || this.machine()?.id !== machine.id) return;
              this.machineState.set(reading);
              this.startRealtime({ ...empty, label: '' }, reading, [], false);
            },
            error: () => {
              /* Current state remains independent of history. */
            },
          });
    } else if (
      this.workspaceView() === 'dashboard' &&
      !this.linkedReference() &&
      !this.noDashboardSelected()
    ) {
      this.startRealtime(
        this.activity() ?? { ...empty, label: '' },
        this.machineState() ?? empty,
        this.measurements(),
        !this.hasCustomDashboard() ||
          this.dashboardWidgets().some(
            (widget) => widget.type === 'availability' || widget.type === 'availabilityTimeline',
          ),
      );
      if (
        this.expandedAvailability().length ||
        this.dashboardWidgets().some(
          (widget) => widget.type === 'stateChanges' || widget.type === 'availabilityTimeline',
        )
      )
        this.loadHistory(machine);
    }
  }

  protected retry(): void {
    if (this.assetId()) this.retryRequests.next();
  }

  protected selectHistoryRange(event: Event): void {
    this.historyMinutes.set(Number((event.target as HTMLSelectElement).value));
    const machine = this.machine();
    if (machine) this.loadHistory(machine);
  }

  protected refreshHistory(): void {
    const machine = this.machine();
    if (machine) this.loadHistory(machine);
  }

  private loadHistory(machine: FactoryAsset): void {
    this.stopHistory();
    this.historyLoading.set(true);
    this.historyError.set('');
    this.historyLimited.set(false);
    const end = Date.now();
    const start = end - this.historyMinutes() * 60 * 1000;
    this.historyStart.set(start);
    this.historyEnd.set(end);
    this.historySamples.set([]);
    this.historySubscription = this.api.loadMachineStateHistory(machine, start, end).subscribe({
      next: (history) => {
        const live = this.historySamples().filter((point) => point.timestamp > end);
        const visibleEnd = Math.max(Date.now(), live.at(-1)?.timestamp ?? 0);
        const samples = stateHistorySamples(
          [...history.samples, ...live].map((point) => ({
            ts: point.timestamp,
            value: point.state,
          })),
          start,
          visibleEnd,
        );
        this.historySamples.set(samples);
        this.historyEnd.set(visibleEnd);
        this.historyLimited.set(history.limited);
        this.historyLoading.set(false);
      },
      error: (error: unknown) => {
        this.historyError.set(this.errorMessage(error));
        this.historyLoading.set(false);
      },
    });
  }

  private stopHistory(): void {
    this.historySubscription?.unsubscribe();
    this.historySubscription = undefined;
    this.historyLoading.set(false);
  }

  protected displayValue(value: boolean | number | string): string {
    return typeof value === 'boolean' ? (value ? 'Active' : 'Inactive') : String(value);
  }

  protected dashboardPoint(widget: MachineDashboardWidget): TelemetryPoint | null {
    if (this.activity()?.signal?.id === widget.signalId) return this.activity()?.point ?? null;
    if (this.machineState()?.signal?.id === widget.signalId)
      return this.machineState()?.point ?? null;
    return this.measurements().find((item) => item.signal.id === widget.signalId)?.point ?? null;
  }

  protected dashboardCamera(widget: MachineDashboardWidget) {
    return resolveWidgetCamera(this.machine()?.model, widget);
  }

  protected dashboardSignal(widget: MachineDashboardWidget) {
    return this.machine()?.model.telemetry.find((item) => item.id === widget.signalId) ?? null;
  }

  protected dashboardValue(widget: MachineDashboardWidget): string {
    const point = this.dashboardPoint(widget);
    if (!point) return 'No current value';
    if (widget.type === 'activity')
      return point.value === true
        ? 'Active'
        : point.value === false
          ? 'Inactive'
          : this.displayValue(point.value);
    const definition = this.dashboardSignal(widget);
    if (typeof point.value === 'number' && definition?.decimals !== undefined)
      return point.value.toFixed(definition.decimals);
    return this.displayValue(point.value);
  }

  protected gaugePercent(widget: MachineDashboardWidget): number {
    const value = this.dashboardPoint(widget)?.value;
    if (typeof value !== 'number') return 0;
    const min = widget.min ?? 0;
    const max = widget.max ?? 100;
    if (max <= min) return 0;
    return Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
  }

  protected stateClass(): string {
    const value = this.machineState()?.point?.value;
    return typeof value === 'string' &&
      MACHINE_STATES.includes(value.toUpperCase() as (typeof MACHINE_STATES)[number])
      ? value.toUpperCase()
      : '';
  }

  protected connectionLabel(): string {
    switch (this.realtimeState()) {
      case 'connected':
        return 'Live';
      case 'connecting':
        return 'Connecting';
      case 'reconnecting':
        return 'Reconnecting';
      case 'unavailable':
        return 'Live unavailable';
      default:
        return '';
    }
  }

  private startRealtime(
    reading: MachineActivityReading,
    machineState: MachineStateReading,
    measurements: MachineMeasurementReading[],
    showAvailability: boolean,
  ): void {
    const visibleMeasurements = measurements.filter((item) => item.source !== null);
    const signals = [
      ...(showAvailability
        ? [
            {
              signal: {
                id: '__availabilitySummary',
                key: 'availabilitySummary',
                name: 'Availability',
                dataType: 'string' as const,
              },
              source: { entityType: 'ASSET' as const, id: this.assetId() },
            },
          ]
        : []),
      ...(reading.signal && reading.source
        ? [{ signal: reading.signal, source: reading.source }]
        : []),
      ...(machineState.signal && machineState.source
        ? [{ signal: machineState.signal, source: machineState.source }]
        : []),
      ...visibleMeasurements.flatMap((item) =>
        item.source ? [{ signal: item.signal, source: item.source }] : [],
      ),
    ];
    if (!signals.length) return;
    const groups = planTelemetrySubscriptions(
      this.assetId(),
      signals.map((item) => item.signal),
      signals.map((item) => item.signal.id),
      signals.map((item) => item.source),
    );
    this.realtimeSubscription = this.realtimeApi.subscribe(groups).subscribe((event) => {
      if (event.type === 'connection') {
        this.realtimeState.set(event.state);
        this.realtimeMessage.set(event.message ?? '');
        return;
      }
      if (
        event.signalIds.includes('__availabilitySummary') &&
        acceptsCurrentReading(this.availability()?.timestamp, event.timestamp)
      ) {
        this.availability.set({ value: event.value, timestamp: event.timestamp });
        this.availabilityError.set('');
      }
      const current = this.activity();
      if (
        current?.signal &&
        event.signalIds.includes(current.signal.id) &&
        acceptsCurrentReading(current.point?.timestamp, event.timestamp)
      ) {
        const value = this.api.parseRealtimeValue(event.value, current.signal.dataType);
        if (value !== null)
          this.activity.set({ ...current, point: { value, timestamp: event.timestamp } });
      }
      const currentState = this.machineState();
      if (
        currentState?.signal &&
        event.signalIds.includes(currentState.signal.id) &&
        acceptsCurrentReading(currentState.point?.timestamp, event.timestamp)
      ) {
        const value = this.api.parseRealtimeValue(event.value, currentState.signal.dataType);
        if (value !== null) {
          const next = { value, timestamp: event.timestamp };
          if (
            !this.timelineVisible() &&
            this.historyStart() &&
            (this.expandedAvailability().length ||
              this.dashboardWidgets().some(
                (widget) =>
                  widget.type === 'stateChanges' || widget.type === 'availabilityTimeline',
              ))
          ) {
            const visibleEnd = Math.max(Date.now(), next.timestamp);
            const samples = stateHistorySamples(
              [
                ...this.historySamples().map((item) => ({ ts: item.timestamp, value: item.state })),
                { ts: next.timestamp, value: next.value },
              ],
              this.historyStart() || Date.now() - this.historyMinutes() * 60 * 1000,
              visibleEnd,
            );
            this.historySamples.set(samples);
            this.historyEnd.set(visibleEnd);
          }
          this.machineState.set({ ...currentState, point: next });
        }
      }
      // One entity/key may back several measurement definitions. Update every binding,
      // parsing each declared data type and rejecting replayed/out-of-order samples.
      this.measurements.update((items) =>
        items.map((item) => {
          if (
            !event.signalIds.includes(item.signal.id) ||
            !acceptsCurrentReading(item.point?.timestamp, event.timestamp)
          )
            return item;
          const value = this.api.parseRealtimeValue(event.value, item.signal.dataType);
          return value === null ? item : { ...item, point: { value, timestamp: event.timestamp } };
        }),
      );
    });
  }

  private stopRealtime(): void {
    this.realtimeSubscription?.unsubscribe();
    this.realtimeSubscription = undefined;
    this.realtimeState.set('idle');
    this.realtimeMessage.set('');
  }

  private errorMessage(error: unknown): string {
    return machineLoadErrorMessage(error);
  }
}
