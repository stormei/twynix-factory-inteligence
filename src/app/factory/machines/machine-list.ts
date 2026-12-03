import { AssetDirectoryControls } from './asset-directory-controls';
import { AssetDirectoryTable } from './asset-directory-table';
import { AssetDeleteConfirmation } from './asset-delete-confirmation';
import { AssetDirectoryPresentation } from './asset-directory-presentation';
import { input, effect, Injector } from '@angular/core';
import { WorkspaceContext } from '../../core/config/workspace-context';
import { WorkflowReturn } from '../../core/layout/workflow-return';
import { AssetLocationActions } from '../organization/asset-location-actions';
import { measurementOnlyOverview } from '../model/monitoring-profile.js';
import { LocationNavigationState } from '../organization/location-navigation-state';
import { Subscription } from 'rxjs';
import { AuthSession } from '../../core/auth/auth-session.js';
import { type MachineView } from '../../shared/ui/saved-machine-views.js';
import { MachineTemplates } from '../../core/api/machine-templates.js';
import { MachineTemplateDialog } from './machine-template-dialog.js';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { ActivatedRoute, Router } from '@angular/router';
import {
  matchesOrganization,
  ORGANIZATION_FILTER_FIELDS,
  type OrganizationFilter,
} from '../model/equipment-context.js';
import { ConnectionStatus } from '../../shared/ui/connection-status.js';
import { OperationNotifications } from '../../shared/ui/operation-snackbar.js';
import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';
import { RouterLink } from '@angular/router';
import { ThingsBoardFactoryApi } from '../../core/api/thingsboard-factory-api.js';
import {
  ThingsBoardEntityData,
  type EntityDataEvent,
  type MachineOverviewValue,
} from '../../core/realtime/thingsboard-entity-data.js';
import { MACHINE_STATES } from '../model/factory-model.js';

@Component({
  selector: 'factory-machine-list',
  imports: [
    AssetDirectoryControls,
    AssetDirectoryTable,
    AssetDeleteConfirmation,
    MatDialogModule,
    ConnectionStatus,
    MatButtonModule,
    MatMenuModule,
    RouterLink,
  ],
  templateUrl: './machine-list.html',
  styleUrl: './machine-list.scss',
})
export class MachineListPage implements OnInit {
  readonly embedded = input(false);
  private readonly route = inject(ActivatedRoute);
  readonly configurationMode = computed(
    () => this.embedded() || this.route.snapshot.data['configuration'] === true,
  );
  readonly workflow = inject(WorkflowReturn);
  private readonly viewContext = inject(WorkspaceContext);
  private readonly injector = inject(Injector);

  protected readonly locationMoves = inject(AssetLocationActions);
  readonly locations = inject(LocationNavigationState);
  protected readonly access = inject(AuthSession);
  protected readonly editableAssets = signal<Record<string, boolean>>({});
  protected readonly actionChecks = signal<Record<string, boolean>>({});
  protected async loadActions(id: string): Promise<void> {
    this.editableAssets.update((values) => ({ ...values, [id]: false }));
    this.actionChecks.update((values) => ({ ...values, [id]: true }));
    try {
      const allowed = await this.access.canEditAsset(id);
      this.editableAssets.update((values) => ({ ...values, [id]: allowed }));
    } finally {
      this.actionChecks.update((values) => ({ ...values, [id]: false }));
    }
  }
  protected applySavedView(value: MachineView): void {
    this.search.set(value.search);
    this.selectedState.set(
      ['ALL', 'DATA', ...MACHINE_STATES, 'No state signal'].includes(value.filter)
        ? value.filter
        : 'ALL',
    );
    this.organizationFilter.set(value.organization);
  }

  private readonly templateApi = inject(MachineTemplates);
  protected async exportTemplate(machineId: string): Promise<void> {
    try {
      const value = await this.templateApi.export(machineId);
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }),
      );
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'machine-template.json';
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      this.notifications.success('Asset template exported.');
    } catch {
      this.notifications.failure('Could not export the saved asset configuration.');
    }
  }
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
  protected template(machineId?: string): void {
    if (!this.access.canCreateAssets()) return;
    this.dialog
      .open(MachineTemplateDialog, {
        data: { machineId },
        width: '720px',
        maxWidth: 'calc(100vw - 32px)',
      })
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((result) => {
        if (result?.id) void this.router.navigate(['/machines', result.id, 'edit']);
      });
  }

  private readonly realtime = inject(ThingsBoardEntityData);
  private readonly api = inject(ThingsBoardFactoryApi);
  private readonly notifications = inject(OperationNotifications);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly machines = signal<MachineOverviewValue[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly connection = signal<
    'connecting' | 'connected' | 'reconnecting' | 'unavailable'
  >('connecting');
  protected readonly search = signal('');
  protected readonly viewOptionsOpen = signal(false);
  protected readonly hasStateMonitoring = computed(() =>
    this.machines().some((machine) => !measurementOnlyOverview(machine)),
  );
  protected readonly hasOrganization = computed(() =>
    this.organizationContexts().some((context) =>
      ORGANIZATION_FILTER_FIELDS.some((field) => !!context?.[field]),
    ),
  );
  protected readonly filtersActive = computed(
    () =>
      !!this.search().trim() ||
      this.selectedState() !== 'ALL' ||
      Object.values(this.organizationFilter()).some(Boolean),
  );
  protected readonly organizationFilterActive = computed(() =>
    Object.values(this.organizationFilter()).some(Boolean),
  );
  protected clearFilters(): void {
    this.search.set('');
    this.selectedState.set('ALL');
    this.organizationFilter.set({});
  }

  protected readonly selectedState = signal('ALL');
  protected readonly organizationFilter = signal<OrganizationFilter>({});
  protected readonly organizationContexts = computed(() =>
    this.machines().map((machine) => machine.equipmentContext),
  );
  protected readonly pendingDelete = signal<MachineOverviewValue | null>(null);
  protected readonly deletingId = signal<string | null>(null);
  protected readonly deleteError = signal('');
  protected readonly sortDescending = signal(false);
  protected readonly filteredMachines = computed(() => {
    const query = this.search().trim().toLocaleLowerCase();
    const state = this.selectedState();
    return this.machines()
      .filter((machine) => {
        const matchesName =
          !query ||
          `${this.displayName(machine)} ${machine.name}`.toLocaleLowerCase().includes(query);
        return (
          (this.configurationMode() || this.locations.includes(machine.id)) &&
          matchesOrganization(machine.equipmentContext, this.organizationFilter()) &&
          matchesName &&
          (state === 'ALL' ||
            (state === 'DATA'
              ? !measurementOnlyOverview(machine) && !!this.freshnessLabel(machine)
              : this.stateLabel(machine) === state))
        );
      })
      .sort((left, right) => {
        const comparison = this.displayName(left).localeCompare(
          this.displayName(right),
          undefined,
          { numeric: true, sensitivity: 'base' },
        );
        return this.sortDescending() ? -comparison : comparison;
      });
  });

  protected readonly now = signal(Date.now());
  private feed?: Subscription;
  ngOnInit(): void {
    const scope = this.configurationMode() ? 'configure-directory' : 'legacy-assets-directory';
    const saved = this.viewContext.read(scope) as Record<string, unknown> | null;
    if (typeof saved?.['search'] === 'string') this.search.set(saved['search'].slice(0, 200));
    if (
      typeof saved?.['state'] === 'string' &&
      ['ALL', 'DATA', 'No state signal', ...MACHINE_STATES].includes(saved['state'])
    )
      this.selectedState.set(saved['state']);
    if (typeof saved?.['descending'] === 'boolean') this.sortDescending.set(saved['descending']);
    effect(
      () =>
        this.viewContext.write(scope, {
          search: this.search(),
          state: this.selectedState(),
          descending: this.sortDescending(),
        }),
      { injector: this.injector },
    );
    this.retry();
    const clock = setInterval(() => this.now.set(Date.now()), 15000);
    this.destroyRef.onDestroy(() => clearInterval(clock));
  }

  protected retry(): void {
    this.feed?.unsubscribe();
    this.error.set('');
    this.connection.set('connecting');
    this.loading.set(this.machines().length === 0);
    this.feed = this.realtime
      .subscribeMachineOverview()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((event) => this.applyEvent(event));
  }

  protected applyEvent(event: EntityDataEvent): void {
    if (event.type === 'connection') {
      this.connection.set(event.state);
      this.error.set(
        event.state === 'unavailable' ? (event.message ?? 'Asset data is unavailable.') : '',
      );
      this.loading.set(this.machines().length === 0 && event.state !== 'unavailable');
      return;
    }
    this.machines.update((current) => {
      const existing = event.type === 'snapshot' ? [] : current;
      const currentIds = new Set(existing.map((machine) => machine.id));
      const rows = event.machines.filter(
        (machine) =>
          this.realtime.isMachine(machine) || (!machine.type && currentIds.has(machine.id)),
      );
      const updated = new Map(existing.map((machine) => [machine.id, machine]));
      for (const machine of rows)
        updated.set(machine.id, { ...updated.get(machine.id), ...machine });
      return [...updated.values()].sort((left, right) =>
        this.displayName(left).localeCompare(this.displayName(right)),
      );
    });
    this.loading.set(false);
    this.error.set('');
  }

  private readonly presentation = new AssetDirectoryPresentation(this.now);
  protected readonly displayName = this.presentation.displayName;
  protected readonly stateLabel = this.presentation.stateLabel;
  protected readonly freshnessLabel = this.presentation.freshnessLabel;
  protected readonly stateTimestamp = this.presentation.stateTimestamp;

  protected requestDelete(machine: MachineOverviewValue): void {
    if (!this.access.canDeleteAssets()) return;
    this.pendingDelete.set(machine);
    this.deleteError.set('');
  }

  protected cancelDelete(): void {
    if (this.deletingId()) return;
    this.pendingDelete.set(null);
    this.deleteError.set('');
  }

  protected confirmDelete(): void {
    const machine = this.pendingDelete();
    if (!machine || this.deletingId()) return;
    this.deletingId.set(machine.id);
    this.deleteError.set('');
    this.api
      .deleteMachine(machine.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.machines.update((items) => items.filter((item) => item.id !== machine.id));
          this.notifications.success(`${this.displayName(machine)} deleted.`);
          this.pendingDelete.set(null);
          this.deletingId.set(null);
        },
        error: (error: unknown) => {
          this.deletingId.set(null);
          const status =
            typeof error === 'object' && error !== null && 'status' in error
              ? Number(error['status'])
              : 0;
          this.deleteError.set(
            status === 401
              ? 'Session expired. Sign in again.'
              : status === 403
                ? 'You do not have permission to delete this asset.'
                : status === 404
                  ? 'This asset no longer exists.'
                  : status === 0
                    ? 'Factory data service is unavailable.'
                    : 'Could not delete this asset.',
          );
          this.notifications.failure(this.deleteError());
        },
      });
  }
}
