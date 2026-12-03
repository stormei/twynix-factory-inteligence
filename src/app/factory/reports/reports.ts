import { ReportTypeControl } from './report-type-control';
import { ReportSelectionToolbar } from './report-selection-toolbar';
import { DailyReportResults } from './daily-report-results';
import { DailyReportExports } from './daily-report-exports';
import { ViewerWorkspaceStore } from '../../core/config/viewer-workspace';
import { resolveRequestedAsset } from '../model/asset-selection';
import { AuthSession } from '../../core/auth/auth-session';
import { AssetComparison } from './asset-comparison';
import { ReportAssetPicker, type ReportAssetPickerData } from './report-asset-picker';
import {
  comparisonSelection,
  type ComparisonSort,
  type AssetComparisonRow,
} from '../model/asset-comparison';
import {
  Component,
  computed,
  inject,
  signal,
  Injector,
  ElementRef,
  afterNextRender,
  DestroyRef,
  viewChild,
} from '@angular/core';
import { ShiftReports } from './shift-reports';
import { DowntimeReview } from '../downtime/downtime-review';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { OperationNotifications } from '../../shared/ui/operation-snackbar';
import { EquipmentOrganizationFilter } from '../../shared/ui/equipment-organization-filter';
import {
  ThingsBoardEntityData,
  type MachineOverviewValue,
} from '../../core/realtime/thingsboard-entity-data';
import {
  matchesOrganization,
  ORGANIZATION_FILTER_FIELDS,
  type OrganizationFilter,
} from '../model/equipment-context';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom, Subject, takeUntil, timeout } from 'rxjs';
import { ThingsBoardFactoryApi } from '../../core/api/thingsboard-factory-api';
import {
  AvailabilityProvisioning,
  type AvailabilitySetupStatus,
} from '../../core/api/availability-provisioning';
import { parseDailyAvailability, type DailyAvailability } from '../model/daily-availability';
@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [
    ReportTypeControl,
    ReportSelectionToolbar,
    DailyReportResults,
    AssetComparison,
    RouterLink,
    MatButtonModule,
    EquipmentOrganizationFilter,
    DowntimeReview,
    ShiftReports,
  ],
  templateUrl: './reports.html',
  styleUrl: './reports.scss',
  providers: [DailyReportExports],
})
export class ReportsPage {
  private readonly shiftReport = viewChild(ShiftReports);
  private readonly viewerWorkspace = inject(ViewerWorkspaceStore);
  readonly access = inject(AuthSession);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly fromComparison = signal(false);
  readonly comparisonDay = signal('');
  readonly comparisonIds = signal<string[] | null>(null);
  readonly comparisonSort = signal<ComparisonSort>('name');
  showDetails(report: DailyAvailability) {
    this.selected.set(report);
    void this.router.navigate([], {
      relativeTo: this.route,
      replaceUrl: true,
      queryParamsHandling: 'merge',
      queryParams: { reportDay: report.periodId },
    });
    afterNextRender(
      () => {
        const detail = this.host.nativeElement.querySelector<HTMLElement>('#daily-report-detail');
        detail?.scrollIntoView({ block: 'start' });
        detail?.focus({ preventScroll: true });
      },
      { injector: this.injector },
    );
  }
  closeDetails() {
    const day = this.selected()?.periodId;
    this.selected.set(null);
    void this.router.navigate([], {
      relativeTo: this.route,
      replaceUrl: true,
      queryParamsHandling: 'merge',
      queryParams: { reportDay: null },
    });
    afterNextRender(
      () => {
        const trigger = Array.from(
          this.host.nativeElement.querySelectorAll<HTMLButtonElement>('button[aria-label]'),
        ).find((button) => button.getAttribute('aria-label') === 'Details for ' + day);
        trigger?.focus();
      },
      { injector: this.injector },
    );
  }
  readonly reportTitle = computed(() =>
    this.insights || this.view() === 'downtime'
      ? 'Downtime'
      : this.view() === 'shift'
        ? 'Shift reports'
        : this.view() === 'comparison'
          ? 'Compare assets'
          : 'Availability',
  );
  readonly reportedDays = computed(
    () => new Set(this.reports().map((report) => report.periodId)).size,
  );
  readonly reportTimezones = computed(() =>
    [...new Set(this.reports().map((r) => r.timezone))].join(', '),
  );
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  protected reportReturnUrl(): string {
    return this.router.url;
  }
  async chooseAsset() {
    if (!this.directoryReady) return;
    const selected = await firstValueFrom(
      this.dialogs
        .open<ReportAssetPicker, ReportAssetPickerData, string[]>(ReportAssetPicker, {
          data: {
            assets: this.filteredMachines(),
            selectedIds: this.machineId ? [this.machineId] : [],
          },
          width: '520px',
          maxWidth: 'calc(100vw - 24px)',
          autoFocus: 'input[type="search"]',
        })
        .afterClosed(),
    );
    const id = selected?.[0];
    if (
      this.destroyed ||
      !id ||
      id === this.machineId ||
      !this.filteredMachines().some((asset) => asset.id === id)
    )
      return;
    this.machineId = id;
    await this.load();
  }
  changeView(view: 'daily' | 'downtime' | 'shift' | 'comparison') {
    if (this.insights) {
      void this.router.navigate(['/reports'], {
        queryParams: { view, machine: this.machineId || null, days: this.days },
      });
      return;
    }
    this.view.set(view);
    if (this.directoryReady) void this.load();
  }
  private syncQuery(preserveReview = false) {
    const previous = this.route.snapshot.queryParamMap;
    const contextChanged =
      (previous.get('machine') !== null && previous.get('machine') !== this.machineId) ||
      (previous.get('days') !== null && previous.get('days') !== String(this.days)) ||
      (previous.get('view') || 'daily') !== this.view();
    void this.router.navigate([], {
      relativeTo: this.route,
      replaceUrl: true,
      queryParamsHandling: 'merge',
      queryParams: {
        view: this.view() === 'daily' ? null : this.view(),
        machine: this.machineId || null,
        days: this.days,
        comparisonDay: this.comparisonDay() || null,
        comparisonAssets: this.comparisonIds()?.join(',') ?? null,
        comparisonSort: this.comparisonSort() === 'name' ? null : this.comparisonSort(),
        comparisonReturn: this.fromComparison() ? 'true' : null,
        ...(contextChanged && !preserveReview
          ? { day: null, reason: null, unassigned: null, reportDay: null }
          : {}),
      },
    });
  }
  readonly insights = this.route.snapshot.data['insights'] === true;
  readonly view = signal<'daily' | 'downtime' | 'shift' | 'comparison'>(
    this.insights || this.route.snapshot.queryParamMap.get('view') === 'downtime'
      ? 'downtime'
      : this.route.snapshot.queryParamMap.get('view') === 'shift'
        ? 'shift'
        : this.route.snapshot.queryParamMap.get('view') === 'comparison'
          ? 'comparison'
          : 'daily',
  );
  private readonly dialogs = inject(MatDialog);
  readonly exports = inject(DailyReportExports);
  private readonly notifications = inject(OperationNotifications);
  private readonly directory = inject(ThingsBoardEntityData);
  readonly filtersOpen = signal(false);
  readonly organization = signal<OrganizationFilter>({});
  readonly organizationActive = computed(() => Object.values(this.organization()).some(Boolean));
  readonly hasOrganization = computed(
    () =>
      this.machines().some((m) =>
        ORGANIZATION_FILTER_FIELDS.some((f) => !!m.equipmentContext?.[f]),
      ) || Object.values(this.organization()).some(Boolean),
  );
  readonly contexts = computed(() => this.machines().map((m) => m.equipmentContext));
  readonly filteredMachines = computed(() =>
    this.machines().filter(
      (m) =>
        m.monitoringPurpose !== 'measurements' &&
        matchesOrganization(m.equipmentContext, this.organization()),
    ),
  );
  private readonly api = inject(ThingsBoardFactoryApi);
  private readonly provisioning = inject(AvailabilityProvisioning);
  readonly machines = signal<MachineOverviewValue[]>([]);
  readonly reports = signal<DailyAvailability[]>([]);
  readonly selected = signal<DailyAvailability | null>(null);
  readonly setup = signal<AvailabilitySetupStatus | null>(null);
  readonly setupLoading = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly selectionUnavailable = signal(false);
  readonly invalid = signal(0);
  machineId = '';
  days = this.route.snapshot.queryParamMap.get('days') === '31' ? 31 : 7;
  protected directoryReady = false;
  private request = 0;
  private destroyed = false;
  private readonly cancelled = new Subject<void>();
  constructor() {
    const params = this.route.snapshot.queryParamMap;
    this.comparisonDay.set(params.get('comparisonDay') ?? '');
    this.comparisonIds.set(comparisonSelection(params.get('comparisonAssets')));
    const sort = params.get('comparisonSort');
    this.comparisonSort.set(
      sort === 'availability' || sort === 'downtime' || sort === 'coverage' ? sort : 'name',
    );
    this.fromComparison.set(params.get('comparisonReturn') === 'true');
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.request++;
      this.cancelled.next();
      this.cancelled.complete();
    });
    void this.initialize();
  }
  async initialize() {
    const request = ++this.request;
    this.cancelled.next();
    this.busy.set(true);
    this.error.set('');
    this.directoryReady = false;
    try {
      if (this.access.viewerMode()) await this.viewerWorkspace.ready();
      if (this.destroyed || request !== this.request) return;
      const rows = [];
      for (let page = 0; page < 100; page++) {
        const batch = await firstValueFrom(
          this.directory.loadMachineDirectory(page, 100).pipe(takeUntil(this.cancelled)),
        );
        if (this.destroyed || request !== this.request) return;
        rows.push(
          ...batch.filter(
            (row) => !this.access.viewerMode() || this.viewerWorkspace.allowsAsset(row.id),
          ),
        );
        if (batch.length < 100) break;
      }
      this.machines.set(rows);
      this.directoryReady = true;
      const requested = this.route.snapshot.queryParamMap.get('machine');
      this.machineId = resolveRequestedAsset(
        requested !== null ? rows : this.filteredMachines(),
        requested,
      );
      this.selectionUnavailable.set(requested !== null && !this.machineId);
      await this.load();
    } catch {
      if (this.destroyed || request !== this.request) return;
      this.busy.set(false);
      this.error.set('Could not load assets. Try again.');
    }
  }
  async load(preserveReview = false) {
    if (this.destroyed || !this.directoryReady) return;
    const restoreDay =
      this.route.snapshot.queryParamMap.get('machine') === this.machineId && this.view() === 'daily'
        ? this.route.snapshot.queryParamMap.get('reportDay')
        : null;
    this.syncQuery(preserveReview);
    const request = ++this.request;
    this.cancelled.next();
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    if (this.machineId) this.selectionUnavailable.set(false);
    this.selected.set(null);
    this.setup.set(null);
    this.setupLoading.set(false);
    this.reports.set([]);
    this.invalid.set(0);
    if (!this.machineId || this.view() === 'comparison' || this.view() === 'shift') {
      this.busy.set(false);
      return;
    }
    const id = this.machineId;
    try {
      const end = Date.now();
      if (this.access.canProvisionAvailability()) {
        this.setupLoading.set(true);
        void this.provisioning
          .inspect(id, true)
          .then((setup) => {
            if (request === this.request && !this.destroyed) this.setup.set(setup);
          })
          .catch(() => {
            if (request === this.request && !this.destroyed)
              this.notice.set('Daily reporting setup could not be verified.');
          })
          .finally(() => {
            if (request === this.request && !this.destroyed) this.setupLoading.set(false);
          });
      }
      const points = await firstValueFrom(
        this.api
          .loadDailyAvailability(id, end - (Number(this.days) + 2) * 86400000, end)
          .pipe(timeout(20000), takeUntil(this.cancelled)),
      );
      if (request !== this.request || this.destroyed) return;
      const reports = points
        .map(parseDailyAvailability)
        .filter((r): r is DailyAvailability => r !== null);
      this.invalid.set(points.length - reports.length);
      this.reports.set(
        reports.filter((r) => {
          const parts = new Intl.DateTimeFormat('en-CA', {
            timeZone: r.timezone,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
          }).format(end);
          const diff =
            (Date.parse(parts + 'T00:00:00Z') - Date.parse(r.periodId + 'T00:00:00Z')) / 86400000;
          return diff >= 1 && diff <= Number(this.days);
        }),
      );
      if (this.view() === 'daily') {
        const selectedDay = restoreDay;
        const selected = this.reports().find((report) => report.periodId === selectedDay);
        if (selected) this.showDetails(selected);
      }
    } catch {
      if (request === this.request) this.error.set('Could not load daily reports. Try again.');
    } finally {
      if (request === this.request) this.busy.set(false);
    }
  }
  updateComparison(
    day = this.comparisonDay(),
    ids = this.comparisonIds(),
    sort = this.comparisonSort(),
  ) {
    this.comparisonDay.set(day);
    this.comparisonIds.set(ids);
    this.comparisonSort.set(sort);
    if (this.directoryReady) this.syncQuery();
  }
  async reviewDowntime(report: DailyAvailability) {
    this.view.set('downtime');
    await this.router.navigate([], {
      relativeTo: this.route,
      replaceUrl: true,
      queryParamsHandling: 'merge',
      queryParams: {
        view: 'downtime',
        day: report.periodId,
        reason: null,
        unassigned: null,
        reportDay: null,
      },
    });
    await this.load(true);
  }
  async inspectComparison(row: AssetComparisonRow) {
    if (!row.report) return;
    this.fromComparison.set(true);
    this.machineId = row.id;
    this.days = 31;
    this.view.set('daily');
    await this.load();
    if (this.machineId === row.id && this.view() === 'daily') {
      const report = this.reports().find((report) => report.periodId === row.report?.periodId);
      if (report) this.showDetails(report);
    }
  }
  async enable() {
    this.busy.set(true);
    this.error.set('');
    try {
      this.setup.set(await this.provisioning.enable(this.machineId, true));
      this.notice.set('Yesterday’s result will appear after processing.');
      this.notifications.success('Daily reporting enabled.');
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Could not enable daily reporting.';
      this.error.set(message);
      this.notifications.failure(message);
    } finally {
      this.busy.set(false);
    }
  }
  filterOrganization(filter: OrganizationFilter) {
    this.organization.set(filter);
    if (!this.filteredMachines().some((m) => m.id === this.machineId)) {
      this.machineId = '';
      this.selectionUnavailable.set(false);
      void this.load();
    }
  }
  name() {
    const m = this.machines().find((m) => m.id === this.machineId);
    return m?.label || m?.name || '';
  }
  refresh() {
    if (this.view() === 'shift' && this.shiftReport()) return this.shiftReport()!.load();
    return this.machines().length ? this.load() : this.initialize();
  }
}
