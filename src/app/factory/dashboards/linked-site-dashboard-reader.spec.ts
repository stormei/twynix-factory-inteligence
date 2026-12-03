import { ApplicationRef, Component, input, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LinkedSiteDashboardReader } from './linked-site-dashboard-reader';
import { provideRouter } from '@angular/router';
import { DashboardScopeEmpty } from './dashboard-scope-empty';
import { MatButtonModule } from '@angular/material/button';
import { SiteDashboardReadings } from '../site-dashboards/site-dashboard-readings';
import { SiteDashboardsApi } from '../../core/api/site-dashboards';
import { EquipmentHierarchyApi } from '../../core/api/equipment-hierarchy';
import { AuthSession } from '../../core/auth/auth-session';
import { ViewerWorkspaceStore } from '../../core/config/viewer-workspace';
import type { SiteWidget } from '../model/site-dashboards';
import type { FactoryAsset } from '../model/factory-model';
import type { MachineOverviewValue } from '../../core/realtime/thingsboard-entity-data';
@Component({ selector: 'factory-site-dashboard-canvas', template: 'Saved canvas' })
class Canvas {
  readonly widgets = input<SiteWidget[]>([]);
  readonly models = input(new Map<string, FactoryAsset>());
  readonly sourceErrors = input(new Map());
  readonly readings = input(new Map());
  readonly rows = input<MachineOverviewValue[]>([]);
  readonly now = input(0);
}
const site = '11111111-1111-4111-8111-111111111111',
  a = '22222222-2222-4222-8222-222222222222',
  b = '33333333-3333-4333-8333-333333333333';
const hierarchy = {
  assets: [
    { id: site, name: 'North', type: 'FACTORY' },
    { id: a, name: 'M10', type: 'MACHINE' },
    { id: b, name: 'M11', type: 'MACHINE' },
  ],
  links: [
    { parent: site, child: a },
    { parent: site, child: b },
  ],
};
const presentation = {
  schemaVersion: 1,
  dashboards: [
    {
      id: 'saved',
      name: 'Workshop',
      schemaVersion: 2,
      scope: { kind: 'assets', assetIds: [a, b] },
      widgets: [
        {
          id: 'value',
          type: 'value',
          title: 'Power',
          assetId: a,
          measurementId: 'power',
          appearance: 'standard',
          layout: { x: 0, y: 0, cols: 8, rows: 6 },
        },
      ],
    },
  ],
  defaultDashboardId: 'saved',
};
describe('linked Site dashboard uses existing readers without changing sources or grants', () => {
  const load = vi.fn(),
    save = vi.fn(),
    allowed = vi.fn(),
    viewer = signal(false);
  let live: {
    models: ReturnType<typeof signal<Map<string, FactoryAsset>>>;
    sourceErrors: ReturnType<typeof signal<Map<string, string>>>;
    readings: ReturnType<typeof signal<Map<string, never>>>;
    rows: ReturnType<typeof signal<MachineOverviewValue[]>>;
    now: ReturnType<typeof signal<number>>;
    connection: ReturnType<typeof signal<string>>;
    reset: ReturnType<typeof vi.fn>;
    pause: ReturnType<typeof vi.fn>;
    watchOverview: ReturnType<typeof vi.fn>;
    loadBindings: ReturnType<typeof vi.fn>;
  };
  beforeEach(() => {
    vi.clearAllMocks();
    viewer.set(false);
    allowed.mockReturnValue(true);
    load.mockResolvedValue({ value: structuredClone(presentation) });
    live = {
      models: signal(new Map()),
      sourceErrors: signal(new Map()),
      readings: signal(new Map<string, never>()),
      rows: signal([]),
      now: signal(Date.now()),
      connection: signal('connected'),
      reset: vi.fn(),
      pause: vi.fn(),
      watchOverview: vi.fn(),
      loadBindings: vi.fn(async () => {}),
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: SiteDashboardsApi, useValue: { load, save } },
        {
          provide: EquipmentHierarchyApi,
          useValue: { load: async () => structuredClone(hierarchy) },
        },
        {
          provide: AuthSession,
          useValue: {
            viewerMode: viewer,
            canConfigure: () => false,
            canEditAsset: async () => false,
          },
        },
        {
          provide: ViewerWorkspaceStore,
          useValue: { ready: async () => {}, allowsAsset: allowed, allowsDashboard: () => true },
        },
      ],
    });
    TestBed.overrideComponent(LinkedSiteDashboardReader, {
      set: {
        imports: [MatButtonModule, Canvas, DashboardScopeEmpty],
        providers: [{ provide: SiteDashboardReadings, useValue: live }],
      },
    });
  });
  async function open() {
    const f = TestBed.createComponent(LinkedSiteDashboardReader);
    f.componentRef.setInput('reference', {
      schemaVersion: 1,
      ownerType: 'FACTORY',
      ownerId: site,
      dashboardId: 'saved',
    });
    f.detectChanges();
    await TestBed.inject(ApplicationRef).whenStable();
    f.detectChanges();
    return f;
  }
  it('uses exact saved widget geometry and bindings, with a scoped original transport and no writes', async () => {
    const before = structuredClone(presentation),
      f = await open();
    expect(f.nativeElement.textContent).toContain('Saved canvas');
    expect(f.componentInstance.dashboard()).toEqual(presentation.dashboards[0]);
    const context = live.watchOverview.mock.calls[0][0];
    expect(context.widgets()).toEqual(presentation.dashboards[0].widgets);
    expect([...context.allowed()]).toEqual([a, b]);
    expect(context.editing()).toBe(false);
    expect(live.loadBindings).toHaveBeenCalledOnce();
    expect(save).not.toHaveBeenCalled();
    expect(presentation).toEqual(before);
    f.destroy();
    expect(context.isCurrent()).toBe(false);
    expect(live.pause).toHaveBeenCalledOnce();
  });
  it('retains the standalone viewer rule and filters live scope by existing assignments', async () => {
    viewer.set(true);
    allowed.mockImplementation((id) => id === a);
    const f = await open();
    live.rows.set([{ id: a }, { id: b }]);
    expect(f.componentInstance.rows().map((r) => r.id)).toEqual([a]);
    expect(live.watchOverview).toHaveBeenCalledOnce();
    expect(save).not.toHaveBeenCalled();
  });
  it('never starts bindings when a viewer is denied the dashboard fixed source', async () => {
    viewer.set(true);
    allowed.mockImplementation((id) => id === b);
    const f = await open();
    expect(f.componentInstance.error()).toContain('unavailable');
    expect(live.watchOverview).not.toHaveBeenCalled();
    expect(live.loadBindings).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
  });
  it('rejects missing explicit dashboards instead of substituting the saved default', async () => {
    const f = await open();
    live.watchOverview.mockClear();
    live.loadBindings.mockClear();
    f.componentRef.setInput('reference', {
      schemaVersion: 1,
      ownerType: 'FACTORY',
      ownerId: site,
      dashboardId: 'missing',
    });
    f.detectChanges();
    await TestBed.inject(ApplicationRef).whenStable();
    f.detectChanges();
    expect(f.componentInstance.dashboard()).toBeNull();
    expect(f.componentInstance.error()).toContain('unavailable');
    expect(live.loadBindings).not.toHaveBeenCalled();
  });
  it('discards delayed metadata after navigation/destruction without opening a live stream', async () => {
    let resolve!: (v: unknown) => void;
    load.mockImplementation(() => new Promise((r) => (resolve = r)));
    const f = await open();
    f.destroy();
    resolve({ value: structuredClone(presentation) });
    await Promise.resolve();
    await Promise.resolve();
    expect(live.watchOverview).not.toHaveBeenCalled();
    expect(live.loadBindings).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
  });
  it('shows one actionable empty scope instead of three tall empty summary cards, without altering the saved view', async () => {
    const p = {
      schemaVersion: 1,
      defaultDashboardId: 'saved',
      dashboards: [
        {
          schemaVersion: 2,
          id: 'saved',
          name: 'Workshop',
          scope: { kind: 'site' },
          widgets: [
            {
              id: 'summary',
              type: 'statusGrid',
              title: 'Assets',
              appearance: 'standard',
              layout: { x: 0, y: 0, cols: 8, rows: 6 },
            },
          ],
        },
      ],
    };
    load.mockResolvedValue({ value: p });
    TestBed.overrideProvider(EquipmentHierarchyApi, {
      useValue: { load: async () => ({ assets: [hierarchy.assets[0]], links: [] }) },
    });
    const f = await open();
    expect(f.nativeElement.textContent).toContain('No assets in this dashboard');
    expect(f.nativeElement.textContent).not.toContain('Saved canvas');
    expect(save).not.toHaveBeenCalled();
  });
});
