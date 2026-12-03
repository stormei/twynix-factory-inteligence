import { AlarmFilters } from './alarm-filters';
import { AlarmResults } from './alarm-results';
import { ViewerWorkspaceStore } from '../../core/config/viewer-workspace';
import { AuthSession } from '../../core/auth/auth-session.js';
import { Component, untracked, DestroyRef, effect, inject, input, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { AlarmDetailDialog } from './alarm-detail-dialog';
import { MatButtonModule } from '@angular/material/button';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { firstValueFrom, Subject } from 'rxjs';
import { MachineAlarmsApi } from '../../core/api/machine-alarms';
import {
  ThingsBoardEntityData,
  type MachineOverviewValue,
} from '../../core/realtime/thingsboard-entity-data';
import { OperationNotifications } from '../../shared/ui/operation-snackbar';
import {
  type MachineAlarm,
  type AlarmListSort,
  alarmInvestigationRange,
  alarmViewScope,
  alarmScopeQuery,
} from '../model/machine-alarms';
@Component({
  selector: 'factory-machine-alarms',
  imports: [AlarmFilters, AlarmResults, MatButtonModule],
  styleUrl: './operations.scss',
  templateUrl: './machine-alarms.html',
})
export class MachineAlarms {
  private readonly workspace = inject(ViewerWorkspaceStore);
  protected readonly access = inject(AuthSession);
  readonly machineId = input('');
  readonly machineName = input('');
  readonly start = input<number | undefined>();
  readonly end = input<number | undefined>();
  private readonly api = inject(MachineAlarmsApi);
  private readonly directory = inject(ThingsBoardEntityData);
  private readonly notifications = inject(OperationNotifications);
  readonly selectedId = signal('');
  readonly machines = signal<MachineOverviewValue[]>([]);
  readonly alarms = signal<MachineAlarm[]>([]);
  readonly loading = signal(false);
  readonly directoryLoading = signal(false);
  readonly working = signal(false);
  readonly scopeError = signal('');
  readonly directoryReady = signal(false);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly standalone = this.route.snapshot.routeConfig?.path === 'alarms';
  private routeScope = alarmViewScope(
    this.standalone
      ? this.route.snapshot.queryParamMap
      : {
          get: (key) =>
            this.route.snapshot.queryParamMap.get('alarm' + key[0]!.toUpperCase() + key.slice(1)),
        },
  );
  readonly error = signal('');
  readonly page = signal(0);
  readonly readAt = signal<number | null>(null);
  readonly total = signal(0);
  readonly hasNext = signal(false);
  status = 'ACTIVE';
  search = '';
  appliedSearch = '';
  private readonly readCancelled = new Subject<void>();
  private readonly destroyRef = inject(DestroyRef);
  sort: AlarmListSort = 'newest';
  private readonly dialog = inject(MatDialog);
  private generation = 0;
  private destroyed = false;
  constructor() {
    if (this.standalone) {
      this.status = this.routeScope.status;
      this.sort = this.routeScope.sort;
      this.search = this.routeScope.search;
      this.appliedSearch = this.routeScope.search;
      this.page.set(this.routeScope.page);
      if (this.routeScope.assetId) this.selectedId.set(this.routeScope.assetId);
    }
    if (this.standalone) {
      this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
        const scope = alarmViewScope(params);
        this.routeScope = scope;
        if (!this.directoryReady()) return;
        const requestedId = scope.assetId;
        const unavailable =
          scope.invalidAsset ||
          (!!requestedId && !this.machines().some((row) => row.id === requestedId));
        const id = unavailable ? '' : requestedId || this.machines()[0]?.id || '';
        if (
          id === this.selectedId() &&
          scope.status === this.status &&
          scope.sort === this.sort &&
          scope.search === this.appliedSearch &&
          scope.page === this.page() &&
          !unavailable
        )
          return;
        this.scopeError.set(
          unavailable ? 'The requested asset is unavailable. Select an accessible asset.' : '',
        );
        this.status = scope.status;
        this.sort = scope.sort;
        this.search = scope.search;
        this.appliedSearch = scope.search;
        this.page.set(scope.page);
        const previousId = this.selectedId();
        this.selectedId.set(id);
        if (previousId === id) void this.load();
      });
    }
    inject(DestroyRef).onDestroy(() => {
      this.generation++;
      this.destroyed = true;
      this.readCancelled.next();
      this.readCancelled.complete();
    });
    effect(() => {
      const id = this.machineId();
      if (id)
        untracked(() => {
          this.selectedId.set(id);
          if (this.routeScope.assetId === id && !this.routeScope.invalidAsset) {
            this.status = this.routeScope.status;
            this.sort = this.routeScope.sort;
            this.search = this.routeScope.search;
            this.appliedSearch = this.routeScope.search;
            this.page.set(this.routeScope.page);
          }
        });
      else void this.loadDirectory();
    });
    effect(() => {
      this.selectedId();
      this.start();
      this.end();
      if (this.machineId() || this.directoryReady()) untracked(() => void this.load());
    });
  }
  async loadDirectory() {
    this.directoryLoading.set(true);
    this.error.set('');
    try {
      if (this.access.viewerMode()) await this.workspace.ready();
      if (this.destroyed) return;
      const rows: MachineOverviewValue[] = [];
      for (let page = 0; page < 100; page++) {
        if (this.destroyed) return;
        const result = await firstValueFrom(
          this.directory.loadMachineDirectory(page, 100).pipe(takeUntilDestroyed(this.destroyRef)),
        );
        rows.push(...result.filter((row) => this.workspace.allowsAsset(row.id)));
        if (result.length < 100) break;
      }
      if (this.destroyed) return;
      this.machines.set(rows);
      if (
        this.standalone &&
        (this.routeScope.invalidAsset ||
          (this.selectedId() && !rows.some((row) => row.id === this.selectedId())))
      ) {
        this.selectedId.set('');
        this.scopeError.set('The requested asset is unavailable. Select an accessible asset.');
      } else if (!this.selectedId()) this.selectedId.set(rows[0]?.id ?? '');
      this.directoryReady.set(true);
    } catch {
      if (this.destroyed) return;
      this.error.set('Could not load assets. Try Refresh.');
    } finally {
      if (!this.destroyed) this.directoryLoading.set(false);
    }
  }
  async load() {
    const generation = ++this.generation;
    this.readCancelled.next();
    this.error.set('');
    this.alarms.set([]);
    this.readAt.set(null);
    this.total.set(0);
    this.hasNext.set(false);
    if (!this.selectedId()) {
      this.loading.set(false);
      return;
    }
    this.loading.set(true);
    this.syncScope();
    try {
      if (this.access.viewerMode()) await this.workspace.ready();
      if (generation !== this.generation || this.destroyed) return;
      if (!this.workspace.allowsAsset(this.selectedId()))
        throw new Error('This asset is not assigned to your viewer workspace.');
      const result = await this.api.load(
        this.selectedId(),
        this.status,
        this.page(),
        this.start(),
        this.end(),
        { search: this.appliedSearch, sort: this.sort },
        this.readCancelled,
      );
      if (generation === this.generation) {
        this.alarms.set(result.data);
        this.readAt.set(Date.now());
        this.total.set(result.totalElements);
        this.hasNext.set(result.hasNext);
      }
    } catch {
      if (generation === this.generation)
        this.error.set('Could not load asset alarms. Check access and try Refresh.');
    } finally {
      if (generation === this.generation) this.loading.set(false);
    }
  }
  refresh() {
    return !this.machineId() && !this.directoryReady()
      ? this.loadDirectory()
      : this.selectedId()
        ? this.load()
        : this.loadDirectory();
  }
  changePage(delta: number) {
    this.page.update((p) => Math.max(0, p + delta));
    void this.load();
  }
  applyFilters() {
    this.appliedSearch = this.search.trim();
    this.page.set(0);
    void this.load();
  }
  clearSearch() {
    this.search = '';
    this.applyFilters();
  }
  changeAsset(id: string) {
    this.scopeError.set('');
    this.page.set(0);
    this.selectedId.set(id);
  }
  readonly investigation = (a: MachineAlarm) => {
    return {
      ...alarmInvestigationRange(a, Date.now()),
      alarmReturn: this.standalone ? 'inbox' : 'asset',
      alarmAsset: this.selectedId(),
      alarmStatus: this.status,
      alarmSearch: this.appliedSearch || null,
      alarmSort: this.sort,
      alarmPage: this.page(),
    };
  };
  showDetails(alarm: MachineAlarm) {
    const assetId = this.selectedId();
    const asset = this.machines().find((row) => row.id === assetId);
    this.dialog.open(AlarmDetailDialog, {
      data: {
        alarm: structuredClone(alarm),
        assetId,
        assetName: this.machineName() || asset?.label || asset?.name || '',
        investigation: this.investigation(alarm),
      },
      width: '640px',
      maxWidth: 'calc(100vw - 32px)',
      maxHeight: 'calc(100vh - 32px)',
      panelClass: ['twx-app-dialog', 'twx-modal'],
      ariaLabel: 'Alarm details',
    });
  }
  private syncScope() {
    if (!this.selectedId()) return;
    const values = alarmScopeQuery(
      {
        assetId: this.selectedId(),
        invalidAsset: false,
        status: this.status,
        search: this.appliedSearch,
        sort: this.sort,
        page: this.page(),
      },
      !this.standalone,
    );
    void this.router.navigate([], {
      relativeTo: this.route,
      replaceUrl: true,
      queryParams: values,
      ...(this.standalone ? {} : { queryParamsHandling: 'merge' as const }),
    });
  }
  async acknowledge(alarm: MachineAlarm) {
    if (!this.access.canConfigure()) return;
    if (this.working()) return;
    this.working.set(true);
    try {
      await this.api.acknowledge(alarm.id.id);
      if (this.destroyed) return;
      this.notifications.success('Alarm acknowledged.');
      await this.load();
    } catch (e) {
      this.notifications.failure(
        e instanceof Error ? e.message : 'Acknowledgement failed. Check permissions and refresh.',
      );
    } finally {
      this.working.set(false);
    }
  }
}
