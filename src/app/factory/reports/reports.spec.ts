import { ApplicationRef, Component, input, output, signal, type TemplateRef } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { MatDialog } from '@angular/material/dialog';
import { Subject, of, throwError } from 'rxjs';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { ReportsPage } from './reports';
import { DailyReportResults } from './daily-report-results';
import { AssetComparison } from './asset-comparison';
import { PeriodTrend } from './period-trend';
import { ShiftReports } from './shift-reports';
import { DowntimeReview } from '../downtime/downtime-review';
import { ReportAssetPicker } from './report-asset-picker';
import { ReportExportDialog } from './report-export-dialog';
import { ReportPdf } from './report-pdf';
import { ThingsBoardFactoryApi } from '../../core/api/thingsboard-factory-api';
import { ThingsBoardEntityData } from '../../core/realtime/thingsboard-entity-data';
import { AvailabilityProvisioning } from '../../core/api/availability-provisioning';
import { AuthSession } from '../../core/auth/auth-session';
import { ViewerWorkspaceStore } from '../../core/config/viewer-workspace';
import { ApplicationSettingsStore } from '../../core/config/application-settings';
import { ReportTemplateStore } from '../../core/config/report-template-store';
import { LocationNavigationState } from '../organization/location-navigation-state';
import { OperationNotifications } from '../../shared/ui/operation-snackbar';
import type { DailyAvailability } from '../model/daily-availability';
import type { AssetComparisonRow, ComparisonSort } from '../model/asset-comparison';

// Charts and the already separate analytical tools are boundaries. Report controls, daily parser,
// result/detail markup, selection, native grants, routing and exports run together.
@Component({ selector: 'factory-period-trend', template: 'Trend' })
class TrendStub {
  readonly reports = input.required<DailyAvailability[]>();
  readonly days = input(7);
  readonly selected = output<DailyAvailability>();
}
@Component({ selector: 'factory-downtime-review', template: 'Downtime' })
class DowntimeStub {
  readonly machineId = input('');
  readonly reports = input<DailyAvailability[]>([]);
  readonly insights = input(false);
}
@Component({
  selector: 'factory-asset-comparison',
  imports: [NgTemplateOutlet],
  template: '<ng-container [ngTemplateOutlet]="typeControl() ?? null" />Comparison',
})
class ComparisonStub {
  readonly typeControl = input<TemplateRef<unknown>>();
  readonly assets = input<unknown[]>([]);
  readonly initialDay = input('');
  readonly initialIds = input<string[] | null>(null);
  readonly initialSort = input<ComparisonSort>('name');
  readonly selectionChange = output<string[]>();
  readonly sortChange = output<ComparisonSort>();
  readonly daySelected = output<string>();
  readonly inspect = output<AssetComparisonRow>();
}
@Component({ template: 'Destination' })
class Destination {}
const assetId = '11111111-1111-4111-8111-111111111111',
  otherId = '22222222-2222-4222-8222-222222222222';
const directoryRows = [
  { id: assetId, name: 'M1', label: 'Mill' },
  { id: otherId, name: 'M2', label: 'Lathe' },
  { id: 'meter', name: 'Meter', monitoringPurpose: 'measurements' },
];
function report(offset: number, changes: Record<string, unknown> = {}) {
  const today = new Date().toISOString().slice(0, 10);
  const start = Date.parse(today + 'T00:00:00Z') - offset * 86400000,
    end = start + 86400000;
  const value = {
    schemaVersion: 1,
    periodId: new Date(start).toISOString().slice(0, 10),
    timezone: 'UTC',
    periodStart: start,
    periodEnd: end,
    calculatedAt: end + 300000,
    finalizedAt: end + 300000,
    calendarRevision: 'r1',
    finalizerVersion: 1,
    finalized: true,
    reportRevision: 1,
    scheduledSeconds: 3600,
    uptimeSeconds: 2700,
    downtimeSeconds: 900,
    unknownSeconds: 0,
    pendingSeconds: 0,
    status: 'COMPLETE',
    availabilityValid: true,
    availabilityPercent: 75,
    coveragePercent: 100,
    stateSeconds: { RUNNING: 2700, IDLE: 0, STOPPED: 900, SETUP: 0, FAULT: 0 },
    ...changes,
  };
  return { timestamp: end - 1, value };
}
const zeroStates = { RUNNING: 0, IDLE: 0, STOPPED: 0, SETUP: 0, FAULT: 0 };
const points = [
  report(1),
  report(2, {
    uptimeSeconds: 0,
    downtimeSeconds: 3600,
    availabilityPercent: 0,
    stateSeconds: { ...zeroStates, STOPPED: 3600 },
  }),
  report(3, {
    uptimeSeconds: 0,
    downtimeSeconds: 0,
    unknownSeconds: 3600,
    availabilityValid: false,
    availabilityPercent: undefined,
    status: 'INCOMPLETE',
    coveragePercent: 0,
    stateSeconds: zeroStates,
  }),
  report(4, {
    scheduledSeconds: 0,
    uptimeSeconds: 0,
    downtimeSeconds: 0,
    availabilityValid: false,
    availabilityPercent: undefined,
    status: 'NO_PLANNED_TIME',
    stateSeconds: zeroStates,
  }),
  report(0),
  report(9),
  { timestamp: 1, value: 'bad' },
];
describe('Reports page regression', () => {
  const history = vi.fn(),
    directory = vi.fn(),
    dialog = vi.fn(),
    inspect = vi.fn(),
    enable = vi.fn(),
    generate = vi.fn(),
    download = vi.fn();
  const viewer = signal(false),
    configure = signal(false),
    canProvision = signal(false),
    location = signal('');
  const allowsAsset = vi.fn(),
    includes = vi.fn();
  const notices = { failure: vi.fn(), success: vi.fn(), warning: vi.fn() };
  let harness: RouterTestingHarness;
  let scrollDescriptor: PropertyDescriptor | undefined;
  beforeEach(async () => {
    vi.clearAllMocks();
    viewer.set(false);
    configure.set(false);
    canProvision.set(false);
    location.set('');
    allowsAsset.mockReturnValue(true);
    includes.mockReturnValue(true);
    directory.mockReturnValue(of(structuredClone(directoryRows)));
    history.mockReturnValue(of(structuredClone(points)));
    dialog.mockReturnValue({ afterClosed: () => of(undefined) });
    inspect.mockResolvedValue({ configured: true });
    enable.mockResolvedValue({ configured: true });
    generate.mockResolvedValue(new Blob(['pdf'], { type: 'application/pdf' }));
    scrollDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView');
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      value: vi.fn(),
    });
    vi.spyOn(ShiftReports.prototype, 'load').mockResolvedValue();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'reports', component: ReportsPage },
          { path: 'insights', component: ReportsPage, data: { insights: true } },
          { path: 'machines/:assetId', component: Destination },
        ]),
        { provide: ThingsBoardFactoryApi, useValue: { loadDailyAvailability: history } },
        { provide: ThingsBoardEntityData, useValue: { loadMachineDirectory: directory } },
        {
          provide: AuthSession,
          useValue: {
            viewerMode: viewer,
            canConfigure: configure,
            canProvisionAvailability: canProvision,
          },
        },
        { provide: ViewerWorkspaceStore, useValue: { ready: async () => {}, allowsAsset } },
        { provide: LocationNavigationState, useValue: { selected: location, includes } },
        { provide: MatDialog, useValue: { open: dialog } },
        { provide: AvailabilityProvisioning, useValue: { inspect, enable } },
        { provide: OperationNotifications, useValue: notices },
        { provide: ReportPdf, useValue: { generate, download } },
        { provide: ReportTemplateStore, useValue: { template: () => ({ title: 'Report' }) } },
        {
          provide: ApplicationSettingsStore,
          useValue: {
            settings: signal({
              brand: { organizationName: 'Workshop', productName: 'Monitoring', logoUrl: '' },
            }),
          },
        },
      ],
    });
    TestBed.overrideComponent(ReportsPage, {
      remove: { imports: [AssetComparison, DowntimeReview] },
      add: { imports: [ComparisonStub, DowntimeStub] },
    });
    TestBed.overrideComponent(DailyReportResults, {
      remove: { imports: [PeriodTrend] },
      add: { imports: [TrendStub] },
    });
    TestBed.overrideComponent(ShiftReports, { set: { template: 'Shift reports', imports: [] } });
    harness = await RouterTestingHarness.create();
  });
  afterEach(() => {
    vi.restoreAllMocks();
    if (scrollDescriptor)
      Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', scrollDescriptor);
    else Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
  });
  async function settle() {
    await TestBed.inject(ApplicationRef).whenStable();
    harness.detectChanges();
  }
  async function open(query = 'machine=' + assetId) {
    const page = await harness.navigateByUrl('/reports?' + query, ReportsPage);
    await settle();
    await vi.waitFor(() => expect(page.busy()).toBe(false));
    await settle();
    return page;
  }
  function root(): HTMLElement {
    return harness.routeNativeElement!;
  }
  function button(name: string, scope: HTMLElement = root()) {
    const b = [...scope.querySelectorAll('button')].find(
      (b) => b.getAttribute('aria-label') === name || b.textContent?.trim() === name,
    );
    expect(b, name).toBeTruthy();
    return b!;
  }
  async function select(label: string, value: string) {
    const el = root().querySelector<HTMLSelectElement>(`select[aria-label="${label}"]`)!;
    el.value = [...el.options].find(
      (o) => o.value === value || o.textContent?.trim() === value,
    )!.value;
    el.dispatchEvent(new Event('change', { bubbles: true }));
    await settle();
  }
  async function click(name: string) {
    button(name).click();
    await settle();
  }
  it('opens the selected asset with an exact return to the current report and its detail filters', async () => {
    const day = report(1).value.periodId!;
    await open(`machine=${assetId}&days=31&reportDay=${day}`);
    const origin = TestBed.inject(Router).url;
    await click('Report actions');
    const link = [...document.body.querySelectorAll<HTMLAnchorElement>('a')].find(
      (a) => a.textContent?.trim() === 'Open asset',
    )!;
    const target = TestBed.inject(Router).parseUrl(link.getAttribute('href')!);
    expect(target.queryParams['reportReturn']).toBe(origin);
    link.click();
    await settle();
    expect(
      TestBed.inject(Router).parseUrl(TestBed.inject(Router).url).queryParams['reportReturn'],
    ).toBe(origin);
    expect(enable).not.toHaveBeenCalled();
  });
  it('presents only validated completed days, retaining true zero, incomplete and unscheduled status', async () => {
    const page = await open();
    expect(page.reports()).toHaveLength(4);
    expect(page.invalid()).toBe(1);
    const text = root().textContent!;
    expect(text).toContain('75.0%');
    expect(text).toContain('0.0%');
    expect(text).toContain('Incomplete data');
    expect(text).toContain('Not scheduled');
    expect(text).toContain('1 invalid report(s) excluded.');
    expect(root().querySelectorAll('tbody tr')).toHaveLength(4);
    expect(root().textContent).toContain('4 of 7 days reported · UTC');
    expect(inspect).not.toHaveBeenCalled();
    expect(enable).not.toHaveBeenCalled();
  });
  it('restores daily details from the URL and returns focus to the originating day', async () => {
    const day = report(1).value.periodId!;
    const page = await open(`machine=${assetId}&reportDay=${day}`);
    expect(page.selected()?.periodId).toBe(day);
    expect(document.activeElement?.id).toBe('daily-report-detail');
    await click('Close report details');
    expect(page.selected()).toBeNull();
    expect(TestBed.inject(Router).url).not.toContain('reportDay=');
    expect(document.activeElement).toBe(button('Details for ' + day));
    await click('Details for ' + day);
    expect(root().querySelector('#daily-report-detail')!.textContent).toContain('r1');
    await click('Review downtime');
    expect(page.view()).toBe('downtime');
    expect(TestBed.inject(Router).url).toContain('day=' + day);
  });
  it('expands day details directly beneath their row and toggles them without changing report scope', async () => {
    const page = await open('machine=' + assetId + '&days=31');
    const day = report(1).value.periodId!;
    await click('Details for ' + day);
    const detail = root().querySelector('#daily-report-detail')!;
    const row = detail.closest('tr')!;
    expect(row, 'details belong to the selected report row').not.toBeNull();
    expect(row.previousElementSibling?.textContent).toContain(day);
    expect(button('Details for ' + day).getAttribute('aria-expanded')).toBe('true');
    expect(detail.querySelector('details > summary')?.textContent?.trim()).toBe('Report evidence');
    expect(detail.textContent).toContain('r1');
    await click('Details for ' + day);
    expect(page.selected()).toBeNull();
    expect(root().querySelector('#daily-report-detail')).toBeNull();
    expect(button('Details for ' + day).getAttribute('aria-expanded')).toBe('false');
    expect(page.days).toBe(31);
    expect(page.machineId).toBe(assetId);
    expect(enable).not.toHaveBeenCalled();
  });
  it('stages asset selection, rejects unavailable IDs and reloads only an explicitly accepted asset', async () => {
    const page = await open();
    dialog.mockReturnValue({ afterClosed: () => of(['meter']) });
    await page.chooseAsset();
    expect(page.machineId).toBe(assetId);
    expect(dialog.mock.calls[0][0]).toBe(ReportAssetPicker);
    expect(dialog.mock.calls[0][1].data.assets.map((a: { id: string }) => a.id)).toEqual([
      assetId,
      otherId,
    ]);
    dialog.mockReturnValue({ afterClosed: () => of([otherId]) });
    await page.chooseAsset();
    await settle();
    expect(page.machineId).toBe(otherId);
    expect(history.mock.calls.at(-1)![0]).toBe(otherId);
    dialog.mockReturnValue({ afterClosed: () => of(undefined) });
    await page.chooseAsset();
    expect(page.machineId).toBe(otherId);
  });
  it('keeps unavailable explicit and viewer-disallowed asset selections empty instead of substituting', async () => {
    viewer.set(true);
    allowsAsset.mockImplementation((id: string) => id === assetId);
    const page = await open('machine=' + otherId);
    expect(page.machineId).toBe('');
    expect(root().textContent).toContain('Requested asset unavailable');
    expect(history).not.toHaveBeenCalled();
    expect(page.machines().map((a) => a.id)).toEqual([assetId]);
  });
  it('keeps report selection independent of the local Monitor location filter', async () => {
    includes.mockReturnValue(false);
    const page = await open();
    expect(page.machineId).toBe(assetId);
    const original = page.reports();
    const reads = history.mock.calls.length;
    expect(root().textContent).not.toContain('outside the selected location');
    location.set('new-location');
    await settle();
    expect(page.machineId).toBe(assetId);
    expect(page.reports()).toEqual(original);
    expect(history.mock.calls.length).toBe(reads);
    expect(page.filteredMachines()).toHaveLength(2);
  });
  it('changes period and report type without altering calculations or performing daily reads for shifts/comparison', async () => {
    const page = await open();
    await select('Report period', 'Last 31 days');
    expect(page.days).toBe(31);
    expect(TestBed.inject(Router).url).toContain('days=31');
    await select('Report type', 'shift');
    expect(root().textContent).toContain('Shift reports');
    const reads = history.mock.calls.length;
    const shift = harness.routeDebugElement!.query(By.directive(ShiftReports))
      .componentInstance as ShiftReports;
    const reload = vi.spyOn(shift, 'load');
    page.refresh();
    expect(reload).toHaveBeenCalled();
    await select('Report type', 'comparison');
    expect(root().textContent).toContain('Comparison');
    expect(history).toHaveBeenCalledTimes(reads);
  });
  it('waits for authorized directory initialization before applying a report-type change', async () => {
    const pending = new Subject<typeof directoryRows>();
    directory.mockReturnValue(pending);
    const page = await harness.navigateByUrl('/reports?machine=' + assetId, ReportsPage);
    page.changeView('comparison');
    expect(history).not.toHaveBeenCalled();
    pending.next(structuredClone(directoryRows));
    pending.complete();
    await settle();
    expect(page.view()).toBe('comparison');
    expect(history).not.toHaveBeenCalled();
    expect(root().textContent).toContain('Comparison');
  });
  it('cancels superseded history and ignores late responses for the previous selection', async () => {
    const page = await open();
    const pending = new Subject<typeof points>();
    history.mockReturnValueOnce(pending);
    const first = page.load();
    expect(pending.observed).toBe(true);
    page.machineId = otherId;
    await page.load();
    await first;
    pending.next([report(1, { availabilityPercent: 99 })]);
    await settle();
    expect(pending.observed).toBe(false);
    expect(page.reports()[0].availabilityPercent).toBe(75);
    expect(page.error()).toBe('');
  });
  it('keeps history usable when administrative setup inspection fails and hides provisioning for readers', async () => {
    canProvision.set(true);
    inspect.mockRejectedValue(new Error('Unavailable'));
    const page = await open();
    expect(page.reports()).toHaveLength(4);
    expect(page.error()).toBe('');
    expect(page.notice()).toContain('could not be verified');
    canProvision.set(false);
    history.mockReturnValue(of([]));
    await page.load();
    await settle();
    expect(root().textContent).toContain('Contact your administrator');
    expect(root().textContent).not.toContain('Enable daily reports');
  });
  it('exports exact report CSV and freezes PDF inputs/context while preparation is pending', async () => {
    const page = await open();
    page.exports.csv(page.reports(), page.name());
    const [blob, filename] = download.mock.calls[0];
    expect(filename).toBe('daily-availability.csv');
    const csv = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.readAsText(blob);
    });
    expect(csv).toContain('"2700"');
    expect(csv).toContain('"75"');
    expect(csv).toContain('"INCOMPLETE"');
    let resolve!: (b: Blob) => void;
    generate.mockReturnValue(new Promise<Blob>((r) => (resolve = r)));
    const exporting = page.exports.exportPdf(page.reports(), page.name());
    expect(page.exports.exporting()).toBe(true);
    const frozen = generate.mock.calls[0][0];
    page.reports.set([]);
    page.machineId = otherId;
    expect(frozen).toHaveLength(4);
    expect(generate.mock.calls[0][2].machine).toBe('Mill');
    resolve(new Blob(['pdf']));
    await exporting;
    expect(dialog.mock.calls.at(-1)![0]).toBe(ReportExportDialog);
    expect(dialog.mock.calls.at(-1)![1].data.filename).toBe('daily-availability.pdf');
    expect(page.exports.exporting()).toBe(false);
  });
  it('reports export/read failures and enables retry without fabricating empty success', async () => {
    const page = await open();
    generate.mockRejectedValue(new Error('PDF failed'));
    await page.exports.exportPdf(page.reports(), page.name());
    expect(notices.failure).toHaveBeenCalledWith('PDF failed');
    expect(page.exports.exporting()).toBe(false);
    history.mockReturnValueOnce(throwError(() => new Error('Denied')));
    await page.load();
    await settle();
    expect(root().textContent).toContain('Could not load daily reports. Try again.');
    expect(root().textContent).toContain('Report results unavailable');
    await page.refresh();
    await settle();
    expect(page.reports()).toHaveLength(4);
    expect(page.error()).toBe('');
  });
  it('preserves comparison selections/return context and keeps explicit empty selections empty', async () => {
    const page = await open(
      `view=comparison&comparisonAssets=&comparisonDay=${report(1).value.periodId}&comparisonSort=downtime`,
    );
    expect(page.comparisonIds()).toEqual([]);
    expect(page.comparisonSort()).toBe('downtime');
    page.updateComparison(undefined, [assetId], 'coverage');
    await settle();
    expect(TestBed.inject(Router).url).toContain('comparisonSort=coverage');
    expect(page.comparisonIds()).toEqual([assetId]);
    page.fromComparison.set(true);
    page.changeView('daily');
    await settle();
    expect(root().textContent).toContain('Back to comparison');
  });

  it('wires the rendered Export menu to CSV/PDF and preserves template administration visibility', async () => {
    await open();
    await click('Export');
    expect(document.body.textContent).not.toContain('PDF template');
    button('CSV data', document.body).click();
    await settle();
    expect(download).toHaveBeenCalledOnce();
    configure.set(true);
    await settle();
    await click('Report actions');
    expect(
      [...document.body.querySelectorAll('a')].some(
        (a) =>
          a.textContent?.includes('PDF template') &&
          a.getAttribute('href')?.startsWith('/configuration'),
      ),
    ).toBe(true);
    button('Report actions').click();
    await settle();
    await click('Export');
    button('PDF report', document.body).click();
    await settle();
    expect(generate).toHaveBeenCalledOnce();
    expect(dialog.mock.calls.at(-1)![0]).toBe(ReportExportDialog);
  });

  it('does not open a prepared PDF preview after the report page has been destroyed', async () => {
    const page = await open();
    let resolve!: (blob: Blob) => void;
    generate.mockReturnValue(new Promise<Blob>((r) => (resolve = r)));
    const pending = page.exports.exportPdf(page.reports(), page.name());
    await harness.navigateByUrl('/machines/' + assetId);
    resolve(new Blob(['pdf']));
    await pending;
    expect(dialog).not.toHaveBeenCalled();
  });
});
