import { ApplicationRef, Component, input } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { MatDialog } from '@angular/material/dialog';
import { Gridster, GridsterItem, type GridsterConfig } from 'angular-gridster2';
import { Subject, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DashboardBuilderPage } from './dashboard-builder';
import { DashboardEditorCanvas } from './dashboard-editor-canvas';
import { NumericWidget } from './numeric-widget';
import { AvailabilityWidget } from './availability-widget';
import { CameraViewer } from '../../shared/camera/camera-viewer';
import { ThingsBoardFactoryApi } from '../../core/api/thingsboard-factory-api';
import { QudtCatalog } from '../../shared/qudt/qudt-catalog';
import { WorkflowReturn } from '../../core/layout/workflow-return';
import { AssetNavigationContext } from '../../core/layout/asset-navigation-context';
import { AuthSession } from '../../core/auth/auth-session';
import { requireAssetEditing, requireConfiguration } from '../../core/auth/auth.guard';
import { OperationNotifications } from '../../shared/ui/operation-snackbar';
import {
  protectUnsavedChanges,
  UnsavedChangesDialog,
} from '../../shared/ui/unsaved-changes-dialog';
import { RemoveWidgetDialog } from './remove-widget-dialog';
import type {
  FactoryAsset,
  MachineDashboardWidget,
  TelemetryDefinition,
} from '../model/factory-model';

// Only browser-layout/chart engines are replaced. Real controls, inputs, outputs, draft history,
// route guards and save orchestration run together; these fixtures never write native data.
@Component({ selector: 'gridster', template: '<ng-content />' })
class GridStub {
  readonly options = input<GridsterConfig>();
}
@Component({ selector: 'gridster-item', template: '<ng-content />' })
class GridItemStub {
  readonly item = input<unknown>();
}
@Component({ selector: 'factory-numeric-widget', template: 'Numeric preview' })
class NumericStub {
  readonly widget = input<MachineDashboardWidget>();
  readonly definition = input<TelemetryDefinition | null>();
  readonly preview = input(false);
}
@Component({ selector: 'factory-availability-widget', template: 'Availability preview' })
class AvailabilityStub {
  readonly timelineMode = input(false);
  readonly preview = input(false);
  readonly target = input<number>();
}
@Component({ selector: 'factory-camera-viewer', template: 'Camera preview' })
class CameraStub {
  readonly preview = input(false);
  readonly title = input('');
}
@Component({ template: 'Destination' })
class Destination {}

const assetId = '11111111-1111-4111-8111-111111111111';
const dashboardId = 'main';
const editorUrl = `/dashboards/assets/${assetId}/${dashboardId}/edit?returnTo=%2Fdashboards`;
const asset: FactoryAsset = {
  id: assetId,
  name: 'M1',
  label: 'Mill',
  type: 'MACHINE',
  model: {
    schemaVersion: 1,
    identity: { manufacturer: 'Maker', nameplate: { schemaVersion: 1, productType: 'CNC' } },
    telemetry: [
      {
        id: 'power',
        key: 'rawPower',
        entityId: '22222222-2222-4222-8222-222222222222',
        name: 'Power',
        dataType: 'number',
        quantity: {
          kind: 'http://qudt.org/vocab/quantitykind/Power',
          unit: 'http://qudt.org/vocab/unit/KiloW',
        },
        range: { min: 0, max: 100 },
        decimals: 2,
      },
      {
        id: 'power2',
        key: 'otherPower',
        name: 'Power',
        dataType: 'integer',
        range: { min: 10, max: 200 },
      },
      { id: 'state', key: 'machineState', name: 'State', dataType: 'string' },
      { id: 'active', key: 'machineActive', name: 'Active', dataType: 'boolean' },
    ],
    capabilities: {
      stateMonitoring: { enabled: true, signal: 'state' },
      activityMonitoring: { enabled: true, label: 'Activity', active: 'active' },
      cameraMonitoring: {
        cameras: [
          {
            id: 'cam1',
            name: 'Inspection',
            cameraAssetId: '33333333-3333-4333-8333-333333333333',
            refreshIntervalMs: 5000,
            fit: 'contain',
          },
        ],
      },
    },
    presentation: {
      defaultDashboardId: 'main',
      launchDashboard: null,
      dashboards: [
        {
          schemaVersion: 2,
          id: 'main',
          name: 'Main',
          widgets: [
            {
              id: 'gauge1',
              type: 'gauge',
              signalId: 'power',
              title: 'Power gauge',
              size: 'standard',
              appearance: 'standard',
              min: 5,
              max: 90,
              layout: { x: 0, y: 0, cols: 12, rows: 6 },
            },
          ],
        },
        { schemaVersion: 2, id: 'other', name: 'Other', widgets: [] },
      ],
    },
  },
};

describe('dashboard editor regression', () => {
  const load = vi.fn();
  const save = vi.fn();
  const dialog = vi.fn();
  const returnTo = vi.fn();
  const notices = { success: vi.fn(), warning: vi.fn(), failure: vi.fn() };
  const access = { canConfigure: () => false, canEditAsset: vi.fn(async () => true) };
  let harness: RouterTestingHarness;
  beforeEach(async () => {
    vi.clearAllMocks();
    access.canEditAsset.mockResolvedValue(true);
    load.mockImplementation(() => of(structuredClone(asset)));
    save.mockImplementation((_id, presentation) =>
      of({ ...structuredClone(asset), model: { ...structuredClone(asset.model), presentation } }),
    );
    dialog.mockReturnValue({ afterClosed: () => of(false) });
    returnTo.mockResolvedValue(true);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          {
            path: 'dashboards/assets/:assetId/:dashboardId/edit',
            component: DashboardBuilderPage,
            canActivate: [requireAssetEditing],
            canDeactivate: [protectUnsavedChanges],
          },
          { path: 'machines', component: Destination },
          { path: 'reports', component: Destination },
          { path: 'overview', component: Destination },
          { path: 'configuration', component: Destination, canActivate: [requireConfiguration] },
        ]),
        { provide: AuthSession, useValue: access },
        {
          provide: ThingsBoardFactoryApi,
          useValue: { loadMachine: load, saveMachinePresentation: save },
        },
        { provide: MatDialog, useValue: { open: dialog } },
        { provide: WorkflowReturn, useValue: { returnTo } },
        { provide: AssetNavigationContext, useValue: { publish: vi.fn() } },
        { provide: QudtCatalog, useValue: { symbol: () => 'kW' } },
        { provide: OperationNotifications, useValue: notices },
      ],
    });
    TestBed.overrideComponent(DashboardEditorCanvas, {
      remove: {
        imports: [Gridster, GridsterItem, NumericWidget, AvailabilityWidget, CameraViewer],
      },
      add: { imports: [GridStub, GridItemStub, NumericStub, AvailabilityStub, CameraStub] },
    });
    harness = await RouterTestingHarness.create();
  });
  async function open() {
    const page = await harness.navigateByUrl(editorUrl, DashboardBuilderPage);
    await TestBed.inject(ApplicationRef).whenStable();
    harness.detectChanges();
    return page;
  }
  function root(): HTMLElement {
    return harness.routeNativeElement!;
  }
  function button(label: string): HTMLButtonElement {
    const result = [...root().querySelectorAll('button')].find(
      (b) => b.getAttribute('aria-label') === label || b.textContent?.trim() === label,
    );
    expect(result, `button ${label}`).toBeTruthy();
    return result!;
  }
  async function settle() {
    await TestBed.inject(ApplicationRef).whenStable();
    harness.detectChanges();
  }
  async function click(label: string) {
    button(label).click();
    await settle();
  }
  async function edit(selector: string, value: string, event = 'input') {
    const control = root().querySelector<HTMLInputElement>(selector)!;
    expect(control, selector).toBeTruthy();
    control.value = value;
    control.dispatchEvent(new Event(event, { bubbles: true }));
    await settle();
  }
  async function settings() {
    await click('Configure Power gauge');
  }

  it('reopens saved geometry and registered metadata without dirtying the dashboard', async () => {
    const page = await open();
    expect(page.hasUnsavedChanges()).toBe(false);
    expect(button('Save').disabled).toBe(true);
    expect(root().querySelector<HTMLElement>('#widget-library')!.hidden).toBe(true);
    const grid = harness.routeDebugElement!.query(By.directive(GridItemStub))
      .componentInstance as GridItemStub;
    expect(grid.item()).toEqual({ x: 0, y: 0, cols: 12, rows: 6 });
    const preview = harness.routeDebugElement!.query(By.directive(NumericStub))
      .componentInstance as NumericStub;
    expect(preview.preview()).toBe(true);
    expect(preview.definition()).toEqual(asset.model.telemetry[0]);
    await settings();
    expect(root().textContent).toContain('0 – 100');
    expect(root().textContent).toContain('2 decimals');
    expect([...root().querySelectorAll('option')].map((o) => o.textContent)).toContain(
      'Power · rawPower',
    );
    expect(save).not.toHaveBeenCalled();
  });

  it('filters the palette, stages an added widget, and undoes/redoes it without saving', async () => {
    const page = await open();
    await click('Add widget');
    await edit('[aria-label="Find a widget"]', 'ring');
    expect(root().querySelectorAll('.palette-item')).toHaveLength(1);
    await click('Add Ring gauge');
    expect(root().querySelectorAll('.canvas-widget')).toHaveLength(2);
    expect(root().querySelector('.settings-panel')).toBeNull();
    expect(page.hasUnsavedChanges()).toBe(true);
    await click('Undo dashboard change');
    expect(root().querySelectorAll('.canvas-widget')).toHaveLength(1);
    expect(page.hasUnsavedChanges()).toBe(false);
    await click('Redo dashboard change');
    expect(root().querySelectorAll('.canvas-widget')).toHaveLength(2);
    expect(save).not.toHaveBeenCalled();
  });

  it('opens properties only on configure, restores focus, and changes a registered signal without old range overrides', async () => {
    const page = await open();
    button('Configure Power gauge').focus();
    await settings();
    expect(document.activeElement).toBe(button('Close widget properties'));
    await edit('.settings-panel select', 'power2', 'change');
    expect(
      root().querySelector<HTMLInputElement>('.settings-panel input[type=number]')!.value,
    ).toBe('');
    await edit('.settings-panel input[type=text]', 'Changed title');
    await click('Accent');
    expect(root().querySelector('.canvas-widget--accent')).not.toBeNull();
    await click('Close widget properties');
    expect(document.activeElement).toBe(button('Configure Changed title'));
    expect(page.hasUnsavedChanges()).toBe(true);
    await click('Save');
    const presentation = save.mock.calls[0][1];
    expect(presentation.dashboards[0].widgets[0]).toMatchObject({
      signalId: 'power2',
      title: 'Changed title',
      appearance: 'accent',
    });
    expect(presentation.dashboards[0].widgets[0].min).toBeUndefined();
    expect(presentation.dashboards[0].widgets[0].max).toBeUndefined();
  });

  it('keeps removed widgets on dismissal, confirms draft deletion, and supports undo', async () => {
    const page = await open();
    await click('Remove Power gauge');
    expect(dialog.mock.calls[0][0]).toBe(RemoveWidgetDialog);
    expect(dialog.mock.calls[0][1].data.title).toBe('Power gauge');
    expect(page.hasUnsavedChanges()).toBe(false);
    dialog.mockReturnValue({ afterClosed: () => of(true) });
    await click('Remove Power gauge');
    expect(root().querySelectorAll('.canvas-widget')).toHaveLength(0);
    expect(page.hasUnsavedChanges()).toBe(true);
    await click('Undo dashboard change');
    expect(page.hasUnsavedChanges()).toBe(false);
    expect(save).not.toHaveBeenCalled();
  });

  it('duplicates configured widgets into free space while preserving original bindings and dimensions', async () => {
    await open();
    await settings();
    await click('Duplicate widget');
    await click('Save');
    const [original, copy] = save.mock.calls[0][1].dashboards[0].widgets;
    expect(copy.id).not.toBe(original.id);
    expect(copy).toMatchObject({
      type: original.type,
      signalId: original.signalId,
      min: 5,
      max: 90,
      layout: { cols: 12, rows: 6 },
    });
    expect(copy.layout).not.toEqual(original.layout);
    expect(original).toEqual(asset.model.presentation.dashboards[0].widgets[0]);
  });

  it('validates names, widget titles and gauge bounds before any write', async () => {
    await open();
    await edit('[aria-label="Dashboard name"]', ' Other ');
    await click('Save');
    expect(root().textContent).toContain('A dashboard with this name already exists.');
    await edit('[aria-label="Dashboard name"]', 'Renamed');
    await settings();
    await edit('.settings-panel input[type=text]', '');
    await click('Save');
    expect(root().textContent).toContain('Enter a widget title.');
    await edit('.settings-panel input[type=text]', 'Gauge');
    await edit('.settings-panel input[type=number]', '500');
    await click('Save');
    expect(root().textContent).toContain('Make the gauge maximum greater than its minimum.');
    expect(save).not.toHaveBeenCalled();
  });

  it('blocks leaving during save, preserves failed drafts, and writes presentation only with its expected baseline', async () => {
    const page = await open();
    await edit('[aria-label="Dashboard name"]', '  Renamed  ');
    const pending = new Subject<FactoryAsset>();
    save.mockReturnValue(pending);
    await click('Save');
    expect(button('Saving…').disabled).toBe(true);
    expect(await page.canLeave()).toBe(false);
    const [id, submitted, expected] = save.mock.calls[0];
    expect(id).toBe(assetId);
    expect(expected).toEqual(asset.model.presentation);
    expect(submitted.dashboards[0].name).toBe('Renamed');
    expect(submitted.dashboards[1]).toEqual(asset.model.presentation.dashboards[1]);
    expect(submitted.defaultDashboardId).toBe('main');
    expect(submitted.launchDashboard).toBeNull();
    expect(asset.model.identity.nameplate?.productType).toBe('CNC');
    pending.error(new Error('Readback failed'));
    await settle();
    expect(page.hasUnsavedChanges()).toBe(true);
    expect(root().textContent).toContain('Readback failed');
    expect(notices.success).not.toHaveBeenCalled();
    expect(returnTo).not.toHaveBeenCalled();
    save.mockImplementation((_id, presentation) =>
      of({ ...structuredClone(asset), model: { ...structuredClone(asset.model), presentation } }),
    );
    await click('Save');
    expect(page.hasUnsavedChanges()).toBe(false);
    expect(returnTo).toHaveBeenCalledWith(`/dashboards/assets/${assetId}/${dashboardId}`);
    expect(notices.success).toHaveBeenCalledWith('Dashboard saved.');
  });

  it('keeps Stay on route departure and delegates standalone Cancel through the existing return service', async () => {
    const page = await open();
    await edit('[aria-label="Dashboard name"]', 'Draft');
    await click('Cancel');
    expect(returnTo).toHaveBeenCalledWith(`/dashboards/assets/${assetId}/${dashboardId}`);
    await harness.navigateByUrl('/reports');
    expect(TestBed.inject(Router).url).toContain('/edit');
    expect(page.hasUnsavedChanges()).toBe(true);
    expect(dialog.mock.calls.at(-1)![0]).toBe(UnsavedChangesDialog);
    dialog.mockReturnValue({ afterClosed: () => of(true) });
    await harness.navigateByUrl('/reports');
    expect(TestBed.inject(Router).url).toBe('/reports');
    expect(save).not.toHaveBeenCalled();
  });

  it('uses the same specific dashboard read destination for a successful save and clean Done fallback', async () => {
    await open();
    await click('Done');
    expect(returnTo).toHaveBeenCalledWith(`/dashboards/assets/${assetId}/${dashboardId}`);
    expect(save).not.toHaveBeenCalled();
    expect(dialog).not.toHaveBeenCalled();
  });
  it('retains embedded save/cancel outputs without standalone navigation', async () => {
    const fixture = TestBed.createComponent(DashboardBuilderPage);
    fixture.componentRef.setInput('context', { assetId, dashboardId });
    await fixture.whenStable();
    const saved = vi.fn();
    const busy = vi.fn();
    const cancelled = vi.fn();
    fixture.componentInstance.saved.subscribe(saved);
    fixture.componentInstance.busy.subscribe(busy);
    fixture.componentInstance.cancelled.subscribe(cancelled);
    fixture.componentInstance['rename']('Embedded');
    fixture.componentInstance['save']();
    await fixture.whenStable();
    expect(saved).toHaveBeenCalledOnce();
    expect(busy.mock.calls).toEqual([[true], [false]]);
    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(false);
    await fixture.componentInstance['cancel']();
    expect(cancelled).toHaveBeenCalledOnce();
    expect(returnTo).not.toHaveBeenCalled();
  });

  it('limits machine-only and camera sources to the saved registered configuration', async () => {
    const limited = structuredClone(asset);
    limited.model.capabilities = {};
    limited.model.telemetry = [];
    load.mockReturnValue(of(limited));
    await open();
    await click('Add widget');
    expect(root().textContent).toContain('Add a measurement or camera first.');
    expect(root().querySelectorAll('.palette-item')).toHaveLength(0);
    expect(save).not.toHaveBeenCalled();
  });

  it('keeps grid drop, coalesced geometry history and keyboard movement in one draft', async () => {
    const page = await open();
    const grid = harness.routeDebugElement!.query(By.directive(GridStub))
      .componentInstance as GridStub;
    const options = grid.options()!;
    const item = root().querySelector('.drag-handle')!;
    item.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }),
    );
    await settle();
    expect(page['widgets']()[0].layout!.x).toBe(1);
    await click('Undo dashboard change');
    expect(page.hasUnsavedChanges()).toBe(false);
    // Gridster mutates all affected item layouts before emitting its callbacks.
    page['widgets']()[0].layout!.y = 8;
    const changed = options.itemChangeCallback as () => void;
    changed();
    changed();
    await settle();
    await click('Undo dashboard change');
    expect(page['widgets']()[0].layout!.y).toBe(0);
    const drop = options.emptyCellDropCallback as (event: DragEvent, item: object) => void;
    drop({ dataTransfer: { getData: () => 'ringGauge' } } as unknown as DragEvent, {
      x: 12,
      y: 0,
      cols: 12,
      rows: 6,
    });
    await settle();
    expect(page['widgets']()[1]).toMatchObject({
      type: 'ringGauge',
      signalId: 'power',
      layout: { x: 12, y: 0, cols: 12, rows: 6 },
    });
    const reload = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(reload);
    expect(reload.defaultPrevented).toBe(true);
    expect(save).not.toHaveBeenCalled();
  });

  it('binds cameras and normalized state to their registered sources and rejects invalid targets', async () => {
    await open();
    await click('Add widget');
    await click('Add Camera');
    expect(root().querySelector('.settings-panel select')!.textContent?.trim()).toBe('Inspection');
    expect(pageWidgetTypes()).toContain('camera');
    await click('Close widget properties');
    await click('Add Asset state');
    await click('Configure Asset state');
    expect(root().querySelector<HTMLSelectElement>('.settings-panel select')!.disabled).toBe(true);
    expect(root().querySelectorAll('.settings-panel select option')).toHaveLength(1);
    await click('Close widget properties');
    await click('Add Availability');
    await click('Configure Availability');
    await edit('.settings-panel input[step="0.1"]', '101', 'change');
    expect(root().textContent).toContain('Enter a target between 0 and 100%.');
    await edit('.settings-panel input[step="0.1"]', '85', 'change');
    await click('Save');
    expect(save.mock.calls[0][1].dashboards[0].widgets).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: 'camera', cameraSourceId: 'cam1', signalId: '' }),
        expect.objectContaining({ type: 'state', signalId: 'state' }),
        expect.objectContaining({
          type: 'availability',
          signalId: 'state',
          availabilityTarget: 85,
        }),
      ]),
    );
  });
  function pageWidgetTypes() {
    return harness.routeDebugElement!.queryAll(By.directive(CameraStub)).map(() => 'camera');
  }

  it('shows failed/missing loads and preserves native edit/configuration guards', async () => {
    access.canEditAsset.mockResolvedValue(false);
    await harness.navigateByUrl(editorUrl);
    expect(TestBed.inject(Router).url).toBe('/machines');
    expect(load).not.toHaveBeenCalled();
    await harness.navigateByUrl('/configuration');
    expect(TestBed.inject(Router).url).toBe('/overview');
    access.canEditAsset.mockResolvedValue(true);
    load.mockReturnValue(throwError(() => new Error('Denied')));
    await open();
    expect(root().textContent).toContain('Could not load this asset.');
    await harness.navigateByUrl('/reports');
    const missing = structuredClone(asset);
    missing.model.presentation.dashboards = [];
    load.mockReturnValue(of(missing));
    await open();
    expect(root().textContent).toContain('Dashboard not found on this asset.');
    expect(save).not.toHaveBeenCalled();
  });
  it('View live opens the independent saved dashboard without falling back into asset navigation', async () => {
    await open();
    const link = root().querySelector<HTMLAnchorElement>('factory-engineering-editor-header a');
    expect(link?.textContent?.trim()).toBe('View live');
    expect(link?.getAttribute('href')).toBe(`/dashboards/assets/${assetId}/${dashboardId}`);
    expect(save).not.toHaveBeenCalled();
  });
});
