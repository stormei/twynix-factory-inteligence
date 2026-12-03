import { ApplicationRef, Component, input, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { MatDialog } from '@angular/material/dialog';
import { Gridster, GridsterItem, type GridsterConfig } from 'angular-gridster2';
import { Subject, of } from 'rxjs';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { SiteDashboardsPage } from './site-dashboards';
import { SiteDashboardCanvas } from './site-dashboard-canvas';
import { SiteWidgetView } from './site-widget';
import { SiteSummary } from './site-summary';
import { SiteDashboardsApi, type LoadedSitePresentation } from '../../core/api/site-dashboards';
import { ThingsBoardFactoryApi, type TelemetryPoint } from '../../core/api/thingsboard-factory-api';
import { EquipmentHierarchyApi } from '../../core/api/equipment-hierarchy';
import { ThingsBoardEntityData } from '../../core/realtime/thingsboard-entity-data';
import { ThingsBoardRealtime } from '../../core/realtime/thingsboard-realtime';
import { AuthSession } from '../../core/auth/auth-session';
import { ViewerWorkspaceStore } from '../../core/config/viewer-workspace';
import { DashboardLaunch } from '../../core/config/dashboard-launch';
import { WorkflowReturn } from '../../core/layout/workflow-return';
import { LocationNavigationState } from '../organization/location-navigation-state';
import { OperationNotifications } from '../../shared/ui/operation-snackbar';
import {
  protectUnsavedChanges,
  UnsavedChangesDialog,
} from '../../shared/ui/unsaved-changes-dialog';
import { RemoveWidgetDialog } from '../machines/remove-widget-dialog';
import { NewSiteDashboardDialog } from '../dashboards/new-site-dashboard-dialog';
import type { EquipmentHierarchy } from '../model/equipment-hierarchy';
import type { FactoryAsset } from '../model/factory-model';
import type { SiteWidget, SiteWidgetType } from '../model/site-dashboards';

// Browser layout/rendering only is stubbed. Real controls, scope projection, native permission
// decisions, source selection, save/readback orchestration and route protection remain active.
@Component({ selector: 'gridster', template: '<ng-content />' })
class GridStub {
  readonly options = input<GridsterConfig>();
}
@Component({ selector: 'gridster-item', template: '<ng-content />' })
class GridItemStub {
  readonly item = input<unknown>();
}
@Component({ selector: 'factory-site-widget', template: '{{point()?.value}} {{error()}}' })
class WidgetStub {
  readonly widget = input.required<SiteWidget>();
  readonly asset = input<FactoryAsset | null>();
  readonly loading = input(false);
  readonly point = input<TelemetryPoint | null>();
  readonly overview = input<unknown>();
  readonly error = input('');
  readonly now = input(0);
  readonly preview = input(false);
}
@Component({ selector: 'factory-site-summary', template: 'Summary' })
class SummaryStub {
  readonly type = input<SiteWidgetType>();
  readonly rows = input<unknown[]>([]);
  readonly now = input(0);
  readonly preview = input(false);
}
@Component({ template: 'Destination' })
class Destination {}
const siteId = '11111111-1111-4111-8111-111111111111';
const areaId = '22222222-2222-4222-8222-222222222222';
const assetId = '33333333-3333-4333-8333-333333333333';
const otherId = '44444444-4444-4444-8444-444444444444';
const h: EquipmentHierarchy = {
  assets: [
    { id: siteId, name: 'Workshop', type: 'FACTORY' },
    { id: areaId, name: 'Machining', type: 'AREA' },
    { id: assetId, name: 'Mill', type: 'MACHINE' },
    { id: otherId, name: 'Robot', type: 'MACHINE' },
  ],
  links: [
    { parent: siteId, child: areaId },
    { parent: areaId, child: assetId },
    { parent: siteId, child: otherId },
  ],
};
const asset: FactoryAsset = {
  id: assetId,
  name: 'M1',
  label: 'Mill',
  type: 'MACHINE',
  model: {
    schemaVersion: 1,
    identity: { manufacturer: 'Maker' },
    telemetry: [
      {
        id: 'power',
        name: 'Power',
        key: 'power',
        dataType: 'number',
        entityId: '55555555-5555-4555-8555-555555555555',
        range: { min: 0, max: 100 },
        decimals: 2,
      },
      { id: 'temperature', name: 'Temperature', key: 'temperature', dataType: 'number' },
      { id: 'state', name: 'State', key: 'machineState', dataType: 'string' },
      { id: 'active', name: 'Activity', key: 'machineActive', dataType: 'boolean' },
    ],
    capabilities: {
      stateMonitoring: { enabled: true, signal: 'state' },
      activityMonitoring: { enabled: true, active: 'active', label: 'Activity' },
      cameraMonitoring: {
        cameras: [
          {
            id: 'cam',
            name: 'Inspection',
            cameraAssetId: '66666666-6666-4666-8666-666666666666',
            refreshIntervalMs: 5000,
            fit: 'contain',
          },
        ],
      },
    },
    presentation: { dashboards: [] },
  },
};
const loaded: LoadedSitePresentation = {
  raw: { keep: { customer: 'untouched' }, siteDashboards: { schemaVersion: 1 } },
  value: {
    schemaVersion: 1,
    defaultDashboardId: 'main',
    dashboards: [
      {
        id: 'main',
        name: 'Workshop monitoring',
        schemaVersion: 2,
        scope: { kind: 'area', areaId },
        widgets: [
          {
            id: 'gauge',
            type: 'gauge',
            title: 'Power gauge',
            assetId,
            measurementId: 'power',
            appearance: 'standard',
            min: 5,
            max: 95,
            layout: { x: 0, y: 0, cols: 8, rows: 7 },
          },
          {
            id: 'status',
            type: 'statusGrid',
            title: 'Status',
            appearance: 'standard',
            layout: { x: 8, y: 0, cols: 16, rows: 7 },
          },
        ],
      },
      {
        id: 'legacy',
        name: 'Other dashboard',
        schemaVersion: 1,
        widgets: [
          {
            id: 'other',
            type: 'value',
            title: 'Other asset',
            assetId: otherId,
            measurementId: 'power',
            appearance: 'standard',
            layout: { x: 0, y: 0, cols: 8, rows: 7 },
          },
        ],
      },
    ],
  },
};
function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: Error) => void;
  const promise = new Promise<T>((a, b) => {
    resolve = a;
    reject = b;
  });
  return { promise, resolve, reject };
}

describe('Site dashboard editor regression', () => {
  const load = vi.fn(),
    save = vi.fn(),
    dialog = vi.fn(),
    canEdit = vi.fn();
  const loadAsset = vi.fn(),
    loadMeasurements = vi.fn(),
    overview = vi.fn(),
    realtime = vi.fn();
  const hierarchy = vi.fn();
  const viewer = signal(false),
    configure = signal(false);
  const allowsAsset = vi.fn();
  const notices = { success: vi.fn(), warning: vi.fn(), failure: vi.fn() };
  const workflow = { focusedEditor: signal(false), target: vi.fn(() => '/dashboards') };
  let directoryEvents: Subject<unknown>;
  let sourceEvents: Subject<unknown>;
  let harness: RouterTestingHarness;
  let scrollDescriptor: PropertyDescriptor | undefined;
  beforeEach(async () => {
    vi.clearAllMocks();
    viewer.set(false);
    configure.set(false);
    workflow.focusedEditor.set(false);
    workflow.target.mockReturnValue('/dashboards');
    allowsAsset.mockReturnValue(true);
    canEdit.mockResolvedValue(true);
    hierarchy.mockResolvedValue(structuredClone(h));
    load.mockResolvedValue(structuredClone(loaded));
    save.mockImplementation(async (_id, value, expected) => ({
      raw: { ...expected.raw, siteDashboards: value },
      value: structuredClone(value),
    }));
    loadAsset.mockImplementation((id: string) => of({ ...structuredClone(asset), id }));
    loadMeasurements.mockImplementation((a: FactoryAsset, ids: Set<string>) =>
      of(
        a.model.telemetry
          .filter((s) => ids.has(s.id))
          .map((signal) => ({
            signal,
            source: {
              id: signal.entityId ?? a.id,
              entityType: signal.entityId ? 'DEVICE' : 'ASSET',
            },
            point: { value: 10, timestamp: 100 },
          })),
      ),
    );
    directoryEvents = new Subject();
    sourceEvents = new Subject();
    overview.mockReturnValue(directoryEvents);
    realtime.mockReturnValue(sourceEvents);
    dialog.mockReturnValue({ afterClosed: () => of(false) });
    scrollDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView');
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      value: vi.fn(),
    });
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          {
            path: 'dashboards/:siteId/:dashboardId',
            component: SiteDashboardsPage,
            canDeactivate: [protectUnsavedChanges],
          },
          { path: 'dashboards', component: Destination },
          { path: 'reports', component: Destination },
        ]),
        {
          provide: AuthSession,
          useValue: {
            viewerMode: viewer,
            canConfigure: configure,
            canCreateAssets: () => false,
            canEditAsset: canEdit,
          },
        },
        {
          provide: ViewerWorkspaceStore,
          useValue: { ready: async () => {}, allowsAsset, allowsDashboard: () => true },
        },
        { provide: SiteDashboardsApi, useValue: { load, save } },
        { provide: EquipmentHierarchyApi, useValue: { load: hierarchy } },
        {
          provide: ThingsBoardFactoryApi,
          useValue: {
            loadMachine: loadAsset,
            loadMachineMeasurements: loadMeasurements,
            parseRealtimeValue: (v: unknown) => v,
          },
        },
        { provide: ThingsBoardEntityData, useValue: { subscribeMachineOverview: overview } },
        { provide: ThingsBoardRealtime, useValue: { subscribe: realtime } },
        { provide: MatDialog, useValue: { open: dialog } },
        { provide: OperationNotifications, useValue: notices },
        { provide: WorkflowReturn, useValue: workflow },
        { provide: DashboardLaunch, useValue: { take: vi.fn() } },
        {
          provide: LocationNavigationState,
          useValue: { hierarchy: signal(h), selected: signal(''), path: () => [] },
        },
      ],
    });
    TestBed.overrideComponent(SiteDashboardCanvas, {
      remove: { imports: [Gridster, GridsterItem, SiteWidgetView, SiteSummary] },
      add: { imports: [GridStub, GridItemStub, WidgetStub, SummaryStub] },
    });
    harness = await RouterTestingHarness.create();
  });
  afterEach(() => {
    if (scrollDescriptor)
      Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', scrollDescriptor);
    else Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
  });
  async function settle() {
    await TestBed.inject(ApplicationRef).whenStable();
    harness.detectChanges();
  }
  async function open(id = 'main') {
    const page = await harness.navigateByUrl(`/dashboards/${siteId}/${id}`, SiteDashboardsPage);
    await vi.waitFor(() => expect(page.busy()).toBe(false));
    await settle();
    return page;
  }
  async function editPage() {
    const page = await open();
    await vi.waitFor(() => expect(page.live.models().has(assetId)).toBe(true));
    await page.edit();
    await settle();
    return page;
  }
  function root(): HTMLElement {
    return harness.routeNativeElement!;
  }
  function button(name: string) {
    const b = [...root().querySelectorAll('button')].find(
      (b) => b.getAttribute('aria-label') === name || b.textContent?.trim() === name,
    );
    expect(b, name).toBeTruthy();
    return b!;
  }
  async function click(name: string) {
    button(name).click();
    await settle();
  }
  async function field(label: string, value: string) {
    const el = [...root().querySelectorAll('label')]
      .find((l) => l.querySelector('span')?.textContent?.trim() === label)!
      .querySelector<HTMLInputElement | HTMLSelectElement>('input,select')!;
    el.value = value;
    el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
    await settle();
  }

  it('reopens scoped saved geometry and metadata and suspends subscriptions for editing', async () => {
    const page = await editPage();
    expect(page.draft()).toEqual(loaded.value.dashboards[0]);
    expect(page.hasUnsavedChanges()).toBe(false);
    expect(button('Save').disabled).toBe(true);
    expect(root().querySelector('.palette')).toBeNull();
    expect(page.assets().map((a) => a.id)).toEqual([assetId]);
    expect(
      harness.routeDebugElement!.query(By.directive(GridItemStub)).componentInstance.item(),
    ).toEqual({ x: 0, y: 0, cols: 8, rows: 7 });
    expect(sourceEvents.observed).toBe(false);
    expect(directoryEvents.observed).toBe(false);
    button('Configure Power gauge').focus();
    await click('Configure Power gauge');
    expect(document.activeElement).toBe(button('Close widget properties'));
    expect(root().querySelector<HTMLSelectElement>('.properties select')!.value).toBe(assetId);
    expect(page.signals().map((s) => s.id)).toEqual(['power', 'temperature']);
    await click('Close widget properties');
    expect(document.activeElement).toBe(button('Configure Power gauge'));
    expect(save).not.toHaveBeenCalled();
  });
  it('adds a draft widget, binds only an allowed asset/registered measurement and clears range overrides', async () => {
    const page = await editPage();
    await click('Add widget');
    await click('Add Ring gauge');
    expect(page.draft()!.widgets).toHaveLength(3);
    expect(page.hasUnsavedChanges()).toBe(true);
    expect(page.settings()?.type).toBe('ringGauge');
    await field('Asset', assetId);
    await field('Registered measurement', 'power');
    await field('Minimum', '10');
    await field('Maximum', '80');
    await field('Registered measurement', 'temperature');
    expect(page.settings()).toMatchObject({
      assetId,
      measurementId: 'temperature',
      title: 'Temperature',
    });
    expect(page.settings()!.min).toBeUndefined();
    expect(page.settings()!.max).toBeUndefined();
    await page.chooseAsset(otherId);
    expect(page.settings()!.assetId).toBe(assetId);
    expect(loadAsset.mock.calls.every(([id]) => id === assetId)).toBe(true);
    expect(save).not.toHaveBeenCalled();
  });
  it('restricts state/activity/camera source choices to registered capability sources', async () => {
    const page = await editPage();
    await click('Add widget');
    await click('Add Asset state');
    await field('Asset', assetId);
    expect(page.signals().map((s) => s.id)).toEqual(['state']);
    await field('Registered measurement', 'state');
    expect(page.settings()?.measurementId).toBe('state');
    await click('Add Activity');
    await field('Asset', assetId);
    expect(page.signals().map((s) => s.id)).toEqual(['active']);
    await click('Add Camera');
    await field('Asset', assetId);
    await field('Registered camera', 'cam');
    expect(page.settings()).toMatchObject({ type: 'camera', cameraId: 'cam', title: 'Inspection' });
    page.chooseCamera('unregistered');
    expect(page.settings()!.cameraId).toBe('cam');
    expect(save).not.toHaveBeenCalled();
  });
  it('keeps removal draft-only and retains widgets when its confirmation is cancelled', async () => {
    const page = await editPage();
    await click('Remove Power gauge');
    expect(dialog.mock.calls[0][0]).toBe(RemoveWidgetDialog);
    expect(page.draft()!.widgets).toHaveLength(2);
    dialog.mockReturnValue({ afterClosed: () => of(true) });
    await click('Remove Power gauge');
    expect(page.draft()!.widgets.map((w) => w.id)).toEqual(['status']);
    expect(page.hasUnsavedChanges()).toBe(true);
    expect(save).not.toHaveBeenCalled();
  });
  it('preserves widget/default/scope metadata and the expected raw presentation during save', async () => {
    const page = await editPage();
    await field('Dashboard name', 'Renamed');
    await click('Save');
    await vi.waitFor(() => expect(save).toHaveBeenCalledOnce());
    const [id, value, expected] = save.mock.calls[0];
    expect(id).toBe(siteId);
    expect(expected).toEqual(loaded);
    expect(value.dashboards[0]).toEqual({ ...loaded.value.dashboards[0], name: 'Renamed' });
    expect(value.dashboards[1]).toEqual(loaded.value.dashboards[1]);
    expect(value.defaultDashboardId).toBe('main');
    expect(expected.raw.keep).toEqual({ customer: 'untouched' });
    await vi.waitFor(() => expect(page.draft()).toBeNull());
    expect(notices.success).toHaveBeenCalledWith('Site dashboard saved.');
  });
  it('blocks leaving during an uncertain save, retains failed drafts and permits retry', async () => {
    const page = await editPage();
    await field('Dashboard name', 'Draft');
    const pending = deferred<LoadedSitePresentation>();
    save.mockReturnValue(pending.promise);
    await click('Save');
    expect(page.saving()).toBe(true);
    expect(await page.canLeave()).toBe(false);
    expect(button('Saving…').disabled).toBe(true);
    pending.reject(new Error('Readback failed'));
    await vi.waitFor(() => expect(page.saving()).toBe(false));
    await settle();
    expect(page.draft()?.name).toBe('Draft');
    expect(page.hasUnsavedChanges()).toBe(true);
    expect(root().textContent).toContain('Readback failed');
    expect(notices.success).not.toHaveBeenCalled();
    save.mockImplementation(async (_id, value, expected) => ({ raw: expected.raw, value }));
    await click('Save');
    await vi.waitFor(() => expect(page.draft()).toBeNull());
    expect(save).toHaveBeenCalledTimes(2);
  });
  it('rejects invalid dashboard/binding drafts before a write and retains their correction context', async () => {
    const page = await editPage();
    await field('Dashboard name', '');
    await page.save();
    await settle();
    expect(save).not.toHaveBeenCalled();
    expect(page.draft()).not.toBeNull();
    page.rename('Valid');
    page.editor.add('gauge');
    await page.save();
    await settle();
    expect(root().textContent).toContain('Select an asset for each widget.');
    expect(save).not.toHaveBeenCalled();
  });
  it('guards scope changes that would exclude a current binding', async () => {
    const page = await editPage();
    dialog.mockReturnValue({
      afterClosed: () =>
        of({
          siteId,
          name: 'Changed',
          scope: { kind: 'assets', assetIds: [otherId] },
          isDefault: false,
        }),
    });
    await page.changeScope();
    expect(dialog.mock.calls[0][0]).toBe(NewSiteDashboardDialog);
    expect(page.draft()).toEqual(loaded.value.dashboards[0]);
    expect(notices.warning).toHaveBeenCalledWith(
      'Remove or rebind widgets outside the new scope before changing it.',
    );
    expect(save).not.toHaveBeenCalled();
  });
  it('protects navigation/reload, keeps Stay and returns to the catalogue after confirmed Cancel', async () => {
    const page = await editPage();
    await field('Dashboard name', 'Unsaved');
    const reload = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(reload);
    expect(reload.defaultPrevented).toBe(true);
    await harness.navigateByUrl('/reports');
    expect(TestBed.inject(Router).url).toContain('/main');
    expect(dialog.mock.calls.at(-1)![0]).toBe(UnsavedChangesDialog);
    expect(page.draft()?.name).toBe('Unsaved');
    dialog.mockReturnValue({ afterClosed: () => of(true) });
    await page.cancel();
    expect(TestBed.inject(Router).url).toBe('/dashboards');
    expect(save).not.toHaveBeenCalled();
  });
  it('keeps viewers scoped/read-only and rechecks native edit access on entering edit mode', async () => {
    viewer.set(true);
    canEdit.mockResolvedValue(false);
    allowsAsset.mockImplementation((id: string) => id === assetId);
    const page = await open();
    expect(page.dashboards().map((d) => d.id)).not.toContain('legacy');
    expect(root().textContent).not.toContain('Edit dashboard');
    await page.edit();
    expect(page.draft()).toBeNull();
    expect(page.assets().map((a) => a.id)).toEqual([assetId]);
    expect(save).not.toHaveBeenCalled();
    viewer.set(false);
    canEdit.mockResolvedValue(true);
    await page.load();
    await settle();
    canEdit.mockResolvedValue(false);
    await page.edit();
    expect(page.draft()).toBeNull();
  });
  it('merges current readings by source time, keeps scoped inventory and unsubscribes on teardown', async () => {
    const page = await open();
    await vi.waitFor(() => expect(sourceEvents.observed).toBe(true));
    sourceEvents.next({
      type: 'telemetry',
      signalIds: [assetId + '/power'],
      timestamp: 200,
      value: 20,
    });
    sourceEvents.next({
      type: 'telemetry',
      signalIds: [assetId + '/power'],
      timestamp: 150,
      value: 99,
    });
    expect(page.live.readings().get(assetId + '/power')?.point).toEqual({
      value: 20,
      timestamp: 200,
    });
    directoryEvents.next({
      type: 'snapshot',
      loading: false,
      machines: [
        { id: assetId, name: 'Mill', machineState: { value: 'RUNNING', timestamp: 200 } },
        { id: otherId, name: 'Robot' },
      ],
    });
    directoryEvents.next({
      type: 'update',
      machines: [{ id: assetId, name: 'Mill', machineState: { value: 'STOPPED', timestamp: 100 } }],
    });
    expect(page.visibleRows().map((r) => r.id)).toEqual([assetId]);
    expect(page.visibleRows()[0].machineState?.value).toBe('RUNNING');
    await harness.navigateByUrl('/reports');
    expect(sourceEvents.observed).toBe(false);
    expect(directoryEvents.observed).toBe(false);
    expect(workflow.focusedEditor()).toBe(false);
  });
  it('supports keyboard movement/grid drops without changing saved geometry', async () => {
    const page = await editPage();
    const move = button('Move Power gauge');
    move.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
    );
    await settle();
    expect(page.draft()!.widgets[0].layout.y).toBe(1);
    expect(loaded.value.dashboards[0].widgets[0].layout.y).toBe(0);
    const grid = harness.routeDebugElement!.query(By.directive(GridStub))
      .componentInstance as GridStub;
    const drop = grid.options()!.emptyCellDropCallback as (e: DragEvent, p: object) => void;
    drop({ dataTransfer: { getData: () => 'statusGrid' } } as unknown as DragEvent, {
      x: 0,
      y: 10,
      cols: 24,
      rows: 4,
    });
    await settle();
    expect(page.draft()!.widgets.at(-1)).toMatchObject({
      type: 'statusGrid',
      layout: { x: 0, y: 10, cols: 24, rows: 4 },
    });
    expect(save).not.toHaveBeenCalled();
  });
  it('does not substitute another dashboard on an unavailable request', async () => {
    const page = await open('missing');
    expect(page.error()).toBe('Requested dashboard was not found.');
    expect(page.loaded()).toBeNull();
    expect(save).not.toHaveBeenCalled();
  });

  it('ignores delayed source results from the previous dashboard scope', async () => {
    const pending = new Subject<FactoryAsset>();
    loadAsset.mockImplementation((id: string) =>
      id === assetId ? pending : of({ ...structuredClone(asset), id }),
    );
    const page = await open();
    expect(page.live.models().has(assetId)).toBe(false);
    await harness.navigateByUrl(`/dashboards/${siteId}/legacy`);
    await vi.waitFor(() => expect(page.live.models().has(otherId)).toBe(true));
    pending.next(structuredClone(asset));
    pending.complete();
    await settle();
    expect(page.live.models().has(assetId)).toBe(false);
    expect([...page.live.readings().keys()]).toEqual([otherId + '/power']);
    expect(page.selectedId()).toBe('legacy');
    expect(save).not.toHaveBeenCalled();
  });
  it('uses one recoverable empty scope view for a summary dashboard and retains the normal canvas in edit mode', async () => {
    const empty = structuredClone(loaded);
    empty.value.dashboards[0].scope = { kind: 'site' };
    empty.value.dashboards[0].widgets = [
      {
        id: 'summary',
        type: 'statusGrid',
        title: 'Asset status',
        appearance: 'standard',
        layout: { x: 0, y: 0, cols: 12, rows: 6 },
      },
    ];
    load.mockResolvedValue(empty);
    hierarchy.mockResolvedValue({
      assets: h.assets.filter((a) => a.type !== 'MACHINE'),
      links: [],
    });
    const page = await open();
    expect(root().textContent).toContain('No assets in this dashboard');
    expect(root().querySelector('factory-site-dashboard-canvas')).toBeNull();
    await click('Review dashboard scope');
    expect(page.draft()).not.toBeNull();
    expect(root().querySelector('factory-site-dashboard-canvas')).toBeTruthy();
    expect(save).not.toHaveBeenCalled();
    await page.cancel();
    await settle();
    expect(save).not.toHaveBeenCalled();
  });
  it('does not expose source or hierarchy editing when native access is read-only', async () => {
    const empty = structuredClone(loaded);
    empty.value.dashboards[0].scope = { kind: 'site' };
    empty.value.dashboards[0].widgets = [
      {
        id: 'summary',
        type: 'statusGrid',
        title: 'Asset status',
        appearance: 'standard',
        layout: { x: 0, y: 0, cols: 12, rows: 6 },
      },
    ];
    load.mockResolvedValue(empty);
    hierarchy.mockResolvedValue({
      assets: h.assets.filter((a) => a.type !== 'MACHINE'),
      links: [],
    });
    canEdit.mockResolvedValue(false);
    await open();
    expect(root().textContent).toContain('Ask an engineer');
    expect(root().textContent).not.toContain('Review dashboard scope');
    expect(root().querySelector('a[href="/organization"]')).toBeNull();
    expect(save).not.toHaveBeenCalled();
  });
});
