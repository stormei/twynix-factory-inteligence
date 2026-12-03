import { OverviewControls } from './overview-controls';
import { OverviewAssetTiles } from './overview-asset-tiles';
import { OverviewPresentation } from './overview-presentation';
import { measurementOnlyOverview } from '../model/monitoring-profile.js';
import { LocationNavigationState } from '../organization/location-navigation-state';
import { MonitoringToolbar, type MonitoringView } from './monitoring-toolbar';
import { AssetDirectoryTable } from '../machines/asset-directory-table';
import { AuthSession } from '../../core/auth/auth-session';
import { CdkTrapFocus } from '@angular/cdk/a11y';
import { monitoringPriority } from '../model/monitoring-order.js';
import { WorkspaceContext } from '../../core/config/workspace-context';
import { FloorPlanCanvas } from '../floor-plan/floor-plan';
import { type MachineView } from '../../shared/ui/saved-machine-views.js';
import { DOCUMENT, DatePipe } from '@angular/common';
import {
  matchesOrganization,
  ORGANIZATION_FILTER_FIELDS,
  type OrganizationFilter,
} from '../model/equipment-context.js';
import { ConnectionStatus } from '../../shared/ui/connection-status.js';
import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  HostListener,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { Subscription } from 'rxjs';
import {
  ThingsBoardEntityData,
  type EntityDataEvent,
  type MachineOverviewValue,
} from '../../core/realtime/thingsboard-entity-data.js';
import { MACHINE_STATES } from '../model/factory-model.js';

@Component({
  selector: 'factory-overview',
  imports: [
    OverviewControls,
    OverviewAssetTiles,
    MonitoringToolbar,
    AssetDirectoryTable,
    CdkTrapFocus,
    FloorPlanCanvas,
    ConnectionStatus,
    DatePipe,
    MatButtonModule,
  ],
  templateUrl: './overview.html',
  styleUrl: './overview.scss',
})
export class OverviewPage {
  private readonly presentation = new OverviewPresentation(() => this.now());
  readonly measurementOnly = measurementOnlyOverview;
  readonly locations = inject(LocationNavigationState);
  private readonly context = inject(WorkspaceContext);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  readonly auth = inject(AuthSession);
  readonly optionsOpen = signal(false);
  togglePanel(panel: 'filters' | 'options'): void {
    if (panel === 'filters') {
      this.filtersOpen.update((open) => !open);
      this.optionsOpen.set(false);
    } else {
      this.optionsOpen.update((open) => !open);
      this.filtersOpen.set(false);
    }
    if (this.filtersOpen() || this.optionsOpen()) {
      afterNextRender(
        () => {
          const panel = this.host.nativeElement.querySelector<HTMLElement>(
            this.filtersOpen() ? '#overview-filters' : '#overview-options',
          );
          panel?.querySelector<HTMLElement>('input, select, button')?.focus();
        },
        { injector: this.injector },
      );
    }
  }
  readonly operatorMode = signal(false);
  readonly sortOrder = signal<'name' | 'attention'>('name');
  private returnFocus: HTMLElement | null = null;
  async enterOperatorMode(): Promise<void> {
    // Return to the saved layout before hiding its engineering controls.
    if (this.floor()?.editing()) await this.floor()?.cancel();
    if (this.floor()?.editing()) return;
    this.returnFocus = this.host.nativeElement.querySelector<HTMLButtonElement>('.enter-display');
    this.optionsOpen.set(false);
    this.operatorMode.set(true);
    afterNextRender(
      () => this.host.nativeElement.querySelector<HTMLButtonElement>('.exit-display')?.focus(),
      { injector: this.injector },
    );
  }
  exitOperatorMode(): void {
    this.operatorMode.set(false);
    afterNextRender(
      () => {
        if (this.returnFocus?.isConnected) this.returnFocus.focus();
        else this.host.nativeElement.querySelector<HTMLButtonElement>('.enter-display')?.focus();
      },
      { injector: this.injector },
    );
  }
  closePanels(): void {
    const trigger = '.enter-display';
    this.optionsOpen.set(false);
    this.filtersOpen.set(false);
    this.host.nativeElement.querySelector<HTMLButtonElement>(trigger)?.focus();
  }
  @HostListener('document:keydown.escape') onEscape(): void {
    if (this.operatorMode()) this.exitOperatorMode();
    else if (this.optionsOpen() || this.filtersOpen()) this.closePanels();
  }
  readonly countsOpen = signal(false);
  readonly sortDescending = signal(false);
  readonly noActions: Record<string, boolean> = {};
  readonly overviewMode = signal<MonitoringView>('tiles');
  private readonly floor = viewChild(FloorPlanCanvas);
  canLeave() {
    return this.floor()?.canLeave() ?? true;
  }
  async setOverviewMode(mode: MonitoringView) {
    if (mode !== this.overviewMode() && (await this.canLeave())) this.overviewMode.set(mode);
  }

  applySavedView(value: MachineView): void {
    this.search.set(value.search);
    this.focus.set(
      ['ALL', 'ATTENTION', 'DATA', 'OTHER', ...MACHINE_STATES].includes(value.filter)
        ? value.filter
        : 'ALL',
    );
    this.organizationFilter.set(value.organization);
    if (value.tileSize) this.setTileSize(value.tileSize);
  }

  private readonly document = inject(DOCUMENT);
  readonly tileSize = signal<'compact' | 'standard' | 'large'>(this.loadTileSize());
  setTileSize(value: string): void {
    if (value !== 'compact' && value !== 'standard' && value !== 'large') return;
    this.tileSize.set(value);
    try {
      this.document.defaultView?.localStorage.setItem('factory.shop-floor.tile-size.v1', value);
    } catch {
      /* The current view still works when browser storage is unavailable. */
    }
  }
  private loadTileSize(): 'compact' | 'standard' | 'large' {
    try {
      const value = this.document.defaultView?.localStorage.getItem(
        'factory.shop-floor.tile-size.v1',
      );
      return value === 'compact' || value === 'large' ? value : 'standard';
    } catch {
      return 'standard';
    }
  }
  private readonly realtime = inject(ThingsBoardEntityData);
  private readonly destroyRef = inject(DestroyRef);
  private readonly machineState = signal<readonly MachineOverviewValue[]>([]);
  readonly floorMachines = this.machineState.asReadonly();
  readonly floorVisibleIds = computed(() => this.visibleMachines().map((m) => m.id));
  readonly connection = signal<'connecting' | 'connected' | 'reconnecting' | 'unavailable'>(
    'connecting',
  );
  readonly error = signal<string | null>(null);
  readonly organizationFilter = signal<OrganizationFilter>({});
  readonly organizationContexts = computed(() =>
    this.machineState().map((machine) => machine.equipmentContext),
  );
  readonly organizationFilterCount = computed(
    () => Object.values(this.organizationFilter()).filter(Boolean).length,
  );
  readonly hasOrganizationOptions = computed(
    () =>
      this.organizationFilterCount() > 0 ||
      this.organizationContexts().some(
        (context) => context && ORGANIZATION_FILTER_FIELDS.some((field) => !!context[field]),
      ),
  );
  readonly now = signal(Date.now());
  readonly search = signal('');
  readonly focus = signal('ALL');
  readonly filtersOpen = signal(false);
  readonly loading = signal(true);
  readonly total = signal(0);
  readonly states = MACHINE_STATES;
  private subscription: Subscription | undefined;
  readonly filtersActive = computed(
    () =>
      !!this.search().trim() ||
      this.focus() !== 'ALL' ||
      Object.values(this.organizationFilter()).some(Boolean),
  );
  clearFilters(): void {
    this.search.set('');
    this.focus.set('ALL');
    this.organizationFilter.set({});
  }
  count(state: string): number {
    return this.machines().filter(
      (machine) => this.isFresh(machine) && this.machineStateClass(machine) === state,
    ).length;
  }
  readonly otherStateCount = computed(
    () =>
      this.machines().filter((machine) => this.isFresh(machine) && !this.machineStateClass(machine))
        .length,
  );
  readonly stateName = this.presentation.stateName;
  retry(): void {
    this.subscription?.unsubscribe();
    this.error.set(null);
    this.loading.set(true);
    this.subscription = this.realtime
      .subscribeMachineOverview(true)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (event) => this.applyEvent(event),
        error: () => {
          this.error.set('Asset data is unavailable.');
          this.loading.set(false);
        },
      });
  }
  readonly visibleMachines = computed(() =>
    this.machines()
      .filter((machine) => {
        const match = `${this.displayName(machine)} ${machine.name ?? ''}`
          .toLowerCase()
          .includes(this.search().trim().toLowerCase());
        return (
          match &&
          (this.focus() === 'ALL' ||
            (this.focus() === 'OTHER' &&
              this.isFresh(machine) &&
              !this.machineStateClass(machine)) ||
            (this.isFresh(machine) && this.focus() === this.machineStateClass(machine)) ||
            (this.focus() === 'ATTENTION' &&
              this.isFresh(machine) &&
              ['STOPPED', 'FAULT'].includes(this.machineStateClass(machine))) ||
            (this.focus() === 'DATA' && !this.measurementOnly(machine) && !this.isFresh(machine)))
        );
      })
      .sort((a, b) => {
        const priority =
          this.sortOrder() === 'attention'
            ? monitoringPriority(a.machineState?.value, this.timestamp(a), this.now()) -
              monitoringPriority(b.machineState?.value, this.timestamp(b), this.now())
            : 0;
        return (
          priority ||
          (this.sortDescending() ? -1 : 1) * this.displayName(a).localeCompare(this.displayName(b))
        );
      }),
  );
  readonly availability = this.presentation.availability;
  readonly freshness = this.presentation.freshness;
  readonly isFresh = this.presentation.isFresh;
  readonly machines = computed(() =>
    this.machineState().filter(
      (machine) =>
        this.locations.includes(machine.id) &&
        matchesOrganization(machine.equipmentContext, this.organizationFilter()),
    ),
  );
  readonly missingStateCount = computed(
    () =>
      this.machines().filter((machine) => !this.measurementOnly(machine) && !this.isFresh(machine))
        .length,
  );

  constructor() {
    const saved = this.context.read('overview') as Record<string, unknown> | null;
    if (saved) {
      if (saved['sort'] === 'attention') this.sortOrder.set('attention');
      if (saved['mode'] === 'layout' || saved['mode'] === 'list')
        this.overviewMode.set(saved['mode']);
      if (typeof saved['search'] === 'string') this.search.set(saved['search'].slice(0, 200));
      if (
        typeof saved['focus'] === 'string' &&
        ['ALL', 'ATTENTION', 'DATA', 'OTHER', ...MACHINE_STATES].includes(saved['focus'])
      )
        this.focus.set(saved['focus']);
      const org = saved['organization'];
      if (
        org &&
        typeof org === 'object' &&
        !Array.isArray(org) &&
        Object.values(org).every((v) => typeof v === 'string')
      )
        this.organizationFilter.set(org as OrganizationFilter);
    }
    effect(() =>
      this.context.write('overview', {
        mode: this.overviewMode(),
        sort: this.sortOrder(),
        search: this.search(),
        focus: this.focus(),
        organization: this.organizationFilter(),
      }),
    );
    const timer = setInterval(() => this.now.set(Date.now()), 15000);
    this.destroyRef.onDestroy(() => clearInterval(timer));
    this.retry();
  }

  readonly displayName = this.presentation.displayName;

  readonly stateLabel = this.presentation.stateLabel;

  readonly machineStateClass = this.presentation.machineStateClass;

  readonly stateIcon = this.presentation.stateIcon;

  readonly timestamp = this.presentation.timestamp;

  private applyEvent(event: EntityDataEvent): void {
    if (event.type === 'connection') {
      this.connection.set(event.state);
      if (event.state === 'unavailable') this.loading.set(false);
      this.error.set(
        event.state === 'unavailable' ? (event.message ?? 'Asset data is unavailable.') : null,
      );
      return;
    }
    if (event.type === 'snapshot') {
      this.loading.set(event.loading ?? false);
      this.total.set(event.total ?? event.machines.length);
    }
    const rows = event.machines;
    this.machineState.update((current) => {
      if (event.type === 'snapshot')
        return this.mergeRows(
          [],
          rows.filter((machine) => this.realtime.isMachine(machine)),
        );
      const currentIds = new Set(current.map((machine) => machine.id));
      return this.mergeRows(
        current,
        rows.filter((machine) =>
          machine.type ? this.realtime.isMachine(machine) : currentIds.has(machine.id),
        ),
      );
    });
  }

  private mergeRows(
    current: readonly MachineOverviewValue[],
    updates: readonly MachineOverviewValue[],
  ): MachineOverviewValue[] {
    const rows = new Map(current.map((machine) => [machine.id, machine]));
    for (const update of updates) rows.set(update.id, { ...rows.get(update.id), ...update });
    return [...rows.values()].sort((left, right) =>
      this.displayName(left).localeCompare(this.displayName(right)),
    );
  }
}
