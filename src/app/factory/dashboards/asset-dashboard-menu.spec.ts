import { ApplicationRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AssetDashboardMenu } from './asset-dashboard-menu';
import { DashboardLibraryApi } from '../../core/api/dashboard-library';
import { EquipmentHierarchyApi } from '../../core/api/equipment-hierarchy';
import { ViewerWorkspaceStore } from '../../core/config/viewer-workspace';
import { AuthSession } from '../../core/auth/auth-session';
import type { FactoryAsset } from '../model/factory-model';
const site = '11111111-1111-4111-8111-111111111111',
  a = '22222222-2222-4222-8222-222222222222',
  b = '33333333-3333-4333-8333-333333333333';
const asset: FactoryAsset = {
  id: a,
  type: 'MACHINE',
  name: 'M10',
  model: {
    schemaVersion: 1,
    identity: {},
    telemetry: [],
    capabilities: {},
    presentation: {
      dashboards: [{ schemaVersion: 2, id: 'own', name: 'Cutting', widgets: [] }],
      defaultDashboardId: 'own',
    },
  },
};
const h = {
  assets: [
    { id: site, type: 'FACTORY', name: 'North' },
    { id: a, type: 'MACHINE', name: 'M10' },
    { id: b, type: 'MACHINE', name: 'M11' },
  ],
  links: [
    { parent: site, child: a },
    { parent: site, child: b },
  ],
};
const owner = {
  id: site,
  type: 'FACTORY',
  name: 'North',
  presentation: {
    siteDashboards: {
      schemaVersion: 1,
      dashboards: [
        {
          schemaVersion: 2,
          id: 'shared',
          name: 'Workshop',
          scope: { kind: 'assets', assetIds: [a, b] },
          widgets: [
            {
              id: 'p',
              type: 'value',
              assetId: b,
              measurementId: 'power',
              title: 'Power',
              appearance: 'standard',
              layout: { x: 0, y: 0, cols: 8, rows: 6 },
            },
          ],
        },
      ],
      defaultDashboardId: 'shared',
    },
  },
};
describe('asset dashboard selector', () => {
  const load = vi.fn(),
    allowed = vi.fn(),
    viewer = signal(false);
  beforeEach(() => {
    vi.clearAllMocks();
    viewer.set(false);
    allowed.mockReturnValue(true);
    load.mockResolvedValue([structuredClone(owner)]);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: DashboardLibraryApi, useValue: { load } },
        { provide: EquipmentHierarchyApi, useValue: { load: async () => structuredClone(h) } },
        {
          provide: ViewerWorkspaceStore,
          useValue: { ready: async () => {}, allowsAsset: allowed, allowsDashboard: () => true },
        },
        { provide: AuthSession, useValue: { viewerMode: viewer } },
      ],
    });
  });
  async function open() {
    const f = TestBed.createComponent(AssetDashboardMenu);
    f.componentRef.setInput('asset', structuredClone(asset));
    f.componentRef.setInput('dashboards', asset.model.presentation.dashboards);
    f.detectChanges();
    return f;
  }
  it('discovers only on demand, emits the original fixed reference and never edits the opening default', async () => {
    const f = await open(),
      selected = vi.fn(),
      before = structuredClone(asset);
    f.componentInstance.selectedRequested.subscribe(selected);
    expect(load).not.toHaveBeenCalled();
    (f.nativeElement.querySelector('button') as HTMLButtonElement).click();
    await TestBed.inject(ApplicationRef).whenStable();
    f.detectChanges();
    const related = [...document.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')].find(
      (e) => e.textContent?.includes('Workshop'),
    )!;
    expect(related).toBeTruthy();
    related.click();
    expect(selected).toHaveBeenCalledWith({
      schemaVersion: 1,
      ownerType: 'FACTORY',
      ownerId: site,
      dashboardId: 'shared',
    });
    expect(asset).toEqual(before);
  });
  it('uses existing viewer assignments to omit dashboards binding an unassigned asset', async () => {
    viewer.set(true);
    allowed.mockImplementation((id) => id === a);
    const f = await open();
    await f.componentInstance.loadLinked();
    f.detectChanges();
    expect(f.componentInstance.linked()).toEqual([]);
    const selected = vi.fn();
    f.componentInstance.selectedRequested.subscribe(selected);
    f.componentInstance.chooseOwn('own');
    expect(selected).toHaveBeenCalledWith({
      schemaVersion: 1,
      ownerType: 'MACHINE',
      ownerId: a,
      dashboardId: 'own',
    });
    f.componentInstance.chooseOwn('missing');
    expect(selected).toHaveBeenCalledOnce();
  });
  it('ignores a delayed catalogue response after the current asset changes', async () => {
    let resolve!: (value: unknown) => void;
    load.mockImplementation(() => new Promise((r) => (resolve = r)));
    const f = await open();
    const pending = f.componentInstance.loadLinked();
    await Promise.resolve();
    await Promise.resolve();
    f.componentRef.setInput('asset', { ...asset, id: b });
    resolve([structuredClone(owner)]);
    await pending;
    f.detectChanges();
    expect(f.componentInstance.linked()).toEqual([]);
  });
  it('keeps the current saved name in the accessible picker label even when its visible text is truncated', async () => {
    const f = await open();
    f.componentRef.setInput('name', 'Workshop monitoring — North');
    f.detectChanges();
    expect(f.nativeElement.querySelector('button')?.getAttribute('aria-label')).toContain(
      'Workshop monitoring — North',
    );
  });
});
