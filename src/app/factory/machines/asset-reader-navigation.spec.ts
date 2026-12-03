import { ApplicationRef, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { MatDialog } from '@angular/material/dialog';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MachineDetailPage } from './machine-detail';
import { ThingsBoardFactoryApi } from '../../core/api/thingsboard-factory-api';
import { ThingsBoardRealtime } from '../../core/realtime/thingsboard-realtime';
import { DashboardLibraryApi } from '../../core/api/dashboard-library';
import { AuthSession } from '../../core/auth/auth-session';
import { AssetLocationActions } from '../organization/asset-location-actions';
import { LocationNavigationState } from '../organization/location-navigation-state';
import { AssetNavigationContext } from '../../core/layout/asset-navigation-context';
import { AssetShortcutStore } from '../../core/config/asset-shortcuts';
import { ViewerWorkspaceStore } from '../../core/config/viewer-workspace';
import type { FactoryAsset } from '../model/factory-model';
@Component({ selector: 'test-asset-navigation-destination', template: 'Destination' })
class Destination {}
const assetId = '11111111-1111-4111-8111-111111111111',
  siteId = '22222222-2222-4222-8222-222222222222',
  otherId = '33333333-3333-4333-8333-333333333333';
const asset: FactoryAsset = {
  id: assetId,
  name: 'M10',
  label: 'Mill',
  type: 'MACHINE',
  model: {
    schemaVersion: 1,
    identity: { monitoringPurpose: 'measurements' },
    telemetry: [],
    capabilities: {},
    presentation: {
      dashboards: [{ schemaVersion: 2, id: 'saved', name: 'Cutting', widgets: [] }],
      defaultDashboardId: 'saved',
    },
  },
};
/** Real orchestration/router with heavyweight canvases replaced at the view boundary. No persistence APIs. */
describe('asset viewing preserves sources, choices and navigation context', () => {
  const viewer = signal(false),
    allow = vi.fn(),
    canEdit = vi.fn(),
    loadMachine = vi.fn(),
    directory = vi.fn(),
    measurements = vi.fn(),
    subscribe = vi.fn(),
    publish = vi.fn();
  beforeEach(() => {
    vi.clearAllMocks();
    viewer.set(false);
    allow.mockReturnValue(true);
    canEdit.mockResolvedValue(true);
    loadMachine.mockImplementation((id: string) => of({ ...structuredClone(asset), id }));
    directory.mockResolvedValue([
      {
        id: siteId,
        type: 'FACTORY',
        name: 'North',
        presentation: {
          siteDashboards: {
            schemaVersion: 1,
            dashboards: [
              {
                id: 'site-view',
                name: 'Workshop',
                schemaVersion: 2,
                scope: { kind: 'assets', assetIds: [assetId] },
                widgets: [],
              },
            ],
            defaultDashboardId: 'site-view',
          },
        },
      },
    ]);
    measurements.mockReturnValue(of([]));
    subscribe.mockReturnValue(of());
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'machines/:assetId/dashboard/:dashboardId', component: MachineDetailPage },
          { path: 'machines/:assetId', component: MachineDetailPage },
          {
            path: 'dashboards/assets/:assetId/:dashboardId',
            component: MachineDetailPage,
            data: { catalogue: true },
          },
          { path: 'reports', component: Destination },
        ]),
        {
          provide: ThingsBoardFactoryApi,
          useValue: { loadMachine, loadMachineMeasurements: measurements },
        },
        { provide: ThingsBoardRealtime, useValue: { subscribe } },
        { provide: DashboardLibraryApi, useValue: { load: directory } },
        {
          provide: AuthSession,
          useValue: { viewerMode: viewer, canConfigure: () => false, canEditAsset: canEdit },
        },
        {
          provide: ViewerWorkspaceStore,
          useValue: {
            ready: async () => {},
            allowsAsset: allow,
            allowsDashboard: allow,
            profile: signal(null),
          },
        },
        { provide: AssetLocationActions, useValue: {} },
        {
          provide: LocationNavigationState,
          useValue: {
            hierarchy: signal({
              assets: [
                { id: assetId, name: 'M10', type: 'MACHINE' },
                { id: otherId, name: 'M11', type: 'MACHINE' },
              ],
              links: [],
            }),
            loading: signal(false),
            error: signal(''),
          },
        },
        { provide: AssetNavigationContext, useValue: { publish } },
        { provide: AssetShortcutStore, useValue: { visited: vi.fn() } },
        { provide: MatDialog, useValue: { openDialogs: [] } },
      ],
    });
    TestBed.overrideComponent(MachineDetailPage, {
      set: {
        imports: [],
        template: `<h1>{{machine()?.label}}</h1><span class="dashboard">{{dashboardName()}}</span><span class="empty">{{noDashboardSelected()}}</span><span class="error">{{error()}}</span><span class="reference">{{linkedReference()?.ownerId}}</span><span class="selected">{{selectedDashboardId()}}</span><span class="return">{{reviewReturn()?.['machine']}}</span><span class="report-back">{{reportBack()}}</span>`,
      },
    });
  });
  async function open(url = `/machines/${assetId}`) {
    const h = await RouterTestingHarness.create();
    const page = await h.navigateByUrl(url, MachineDetailPage);
    h.detectChanges();
    return { h, page: page as any, router: TestBed.inject(Router) };
  }
  it('opens the existing own custom default in the asset frame without redirecting or modifying it', async () => {
    const before = structuredClone(asset);
    const { h, router } = await open();
    expect(router.url).toBe(`/machines/${assetId}`);
    expect(h.routeNativeElement?.querySelector('.selected')?.textContent).toBe('saved');
    expect(measurements).toHaveBeenCalledOnce();
    expect(directory).not.toHaveBeenCalled();
    expect(asset).toEqual(before);
  });
  it('does not substitute a saved default when an explicit own opening reference is missing', async () => {
    const a = structuredClone(asset);
    a.model.presentation.launchDashboard = {
      schemaVersion: 1,
      ownerType: 'MACHINE',
      ownerId: assetId,
      dashboardId: 'missing',
    };
    loadMachine.mockReturnValue(of(a));
    const { page } = await open();
    expect(page.error()).toContain('unavailable');
    expect(page.selectedDashboardId()).toBeNull();
    expect(measurements).not.toHaveBeenCalled();
  });
  it('keeps an explicit None honest instead of generating an opening dashboard', async () => {
    const a = structuredClone(asset);
    a.model.presentation.launchDashboard = null;
    loadMachine.mockReturnValue(of(a));
    const { page } = await open();
    expect(page.noDashboardSelected()).toBe(true);
    expect(measurements).not.toHaveBeenCalled();
    expect(subscribe).not.toHaveBeenCalled();
  });
  it('keeps a linked Site dashboard in the initiating asset frame and leaves reading to its existing source reader', async () => {
    const a = structuredClone(asset);
    a.model.presentation.launchDashboard = {
      schemaVersion: 1,
      ownerType: 'FACTORY',
      ownerId: siteId,
      dashboardId: 'site-view',
    };
    loadMachine.mockReturnValue(of(a));
    const { page, router } = await open();
    expect(router.url).toBe(`/machines/${assetId}`);
    expect(page.machine().id).toBe(assetId);
    expect(page.linkedReference()?.ownerId).toBe(siteId);
    expect(page.dashboardName()).toContain('Workshop');
    expect(measurements).not.toHaveBeenCalled();
    expect(subscribe).not.toHaveBeenCalled();
    await page.setWorkspace('notes');
    await page.openAssetDashboard();
    await TestBed.inject(ApplicationRef).whenStable();
    expect(page.linkedReference()?.dashboardId).toBe('site-view');
    expect(subscribe).not.toHaveBeenCalled();
  });
  it('canonical read links reject a missing explicit dashboard rather than silently replacing it', async () => {
    const { page } = await open(`/dashboards/assets/${assetId}/missing`);
    expect(page.error()).toContain('unavailable');
    expect(measurements).not.toHaveBeenCalled();
  });
  it('viewer cannot discover or subscribe to an unassigned linked MACHINE dashboard', async () => {
    viewer.set(true);
    allow.mockImplementation((id: string) => id !== otherId);
    const a = structuredClone(asset);
    a.model.presentation.launchDashboard = {
      schemaVersion: 1,
      ownerType: 'MACHINE',
      ownerId: otherId,
      dashboardId: 'saved',
    };
    loadMachine.mockReturnValue(of(a));
    const { page } = await open();
    expect(page.error()).toContain('not assigned');
    expect(directory).not.toHaveBeenCalled();
    expect(subscribe).not.toHaveBeenCalled();
  });
  it('asset switching preserves the viewer section and original report asset without carrying foreign signals', async () => {
    viewer.set(true);
    const { page, router } = await open(
      `/machines/${assetId}?view=trends&from=100&to=200&signals=%5B%22power%22%5D&reviewDay=2026-12-01&reviewDays=31`,
    );
    await page.openAssignedAsset(otherId);
    expect(router.url).toContain('view=trends');
    expect(router.url).toContain('reviewMachine=' + assetId);
    expect(router.url).not.toContain('signals');
    expect(router.url).not.toContain('from=');
    expect(page.reviewReturn().machine).toBe(assetId);
  });
  it('retains an exact safe report return while changing sections, dashboard and asset', async () => {
    const origin = `/reports?machine=${assetId}&days=31&view=shift`;
    const { page, router } = await open(
      `/machines/${assetId}?reportReturn=${encodeURIComponent(origin)}`,
    );
    expect(router.serializeUrl(page.reportBack())).toBe(origin);
    await page.setWorkspace('trends');
    expect(router.parseUrl(router.url).queryParams['reportReturn']).toBe(origin);
    await page.selectDashboard('saved');
    expect(router.parseUrl(router.url).queryParams['reportReturn']).toBe(origin);
    await page.openAssignedAsset(otherId);
    expect(router.serializeUrl(page.reportBack())).toBe(origin);
  });
  it('does not render external or engineering destinations as report return links', async () => {
    const { page, router } = await open(
      `/machines/${assetId}?reportReturn=${encodeURIComponent('//evil.invalid/reports')}`,
    );
    expect(page.reportBack()).toBeNull();
    await router.navigateByUrl(
      `/machines/${assetId}?reportReturn=${encodeURIComponent(`/machines/${assetId}/edit`)}`,
    );
    expect(page.reportBack()).toBeNull();
  });
  it('selecting another saved own view retains report origin and fixed ownership', async () => {
    const { page, router } = await open(
      `/machines/${assetId}?reviewDay=2026-12-01&reviewDays=31&reviewMachine=${otherId}`,
    );
    await page.selectReference({
      schemaVersion: 1,
      ownerType: 'MACHINE',
      ownerId: assetId,
      dashboardId: 'saved',
    });
    expect(router.url).toContain(`/machines/${assetId}/dashboard/saved`);
    expect(router.url).toContain('reviewMachine=' + otherId);
    expect(page.reviewReturn().machine).toBe(otherId);
  });
});
