import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, RouterOutlet, type Route } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { routes } from '../../app.routes';
import { AuthSession } from '../auth/auth-session';
import { requireAuthentication } from '../auth/auth.guard';
import { primaryDestinations, configurationDestination } from './navigation-model';
@Component({
  selector: 'test-navigation-destination',
  template: '<router-outlet />',
  imports: [RouterOutlet],
})
class Shell {}
@Component({ selector: 'test-navigation-shell', template: 'Destination' })
class Destination {}
const id = '11111111-1111-4111-8111-111111111111';
const actual = routes.find((r) => r.path === '' && r.children)!.children!;
function destination(path: string): Route {
  const definition = actual.find((r) => r.path === path)!;
  const { loadComponent, redirectTo, component, ...rest } = definition;
  void loadComponent;
  void redirectTo;
  void component;
  return { ...rest, component: Destination };
}
describe('coherent task navigation preserves native route boundaries', () => {
  const access = {
    isAuthenticated: vi.fn(() => true),
    viewerMode: vi.fn(() => false),
    canConfigure: vi.fn(() => false),
    canEngineerAssets: vi.fn(() => true),
    canCreateAssets: vi.fn(() => true),
    canEditAsset: vi.fn(async (_id: string) => true),
  };
  beforeEach(() => {
    vi.clearAllMocks();
    access.isAuthenticated.mockReturnValue(true);
    access.viewerMode.mockReturnValue(false);
    access.canConfigure.mockReturnValue(false);
    access.canEngineerAssets.mockReturnValue(true);
    access.canCreateAssets.mockReturnValue(true);
    access.canEditAsset.mockResolvedValue(true);
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthSession, useValue: access },
        provideRouter([
          { path: 'login', component: Destination },
          {
            path: '',
            component: Shell,
            canActivateChild: [requireAuthentication],
            children: [
              ...[
                'configure',
                'configuration',
                'machines/:assetId/edit',
                'dashboards/assets/:assetId/:dashboardId/edit',
                'dashboards/assets/:assetId/:dashboardId',
              ].map(destination),
              { path: 'overview', component: Destination },
              { path: 'my-assets', component: Destination },
              { path: 'machines', component: Destination },
              { path: 'dashboards', component: Destination },
            ],
          },
        ]),
      ],
    });
  });
  it('engineer can enter Configure but app settings still redirects through the existing native guard', async () => {
    const h = await RouterTestingHarness.create();
    await h.navigateByUrl('/configure');
    expect(TestBed.inject(Router).url).toBe('/configure');
    await h.navigateByUrl('/configuration');
    expect(TestBed.inject(Router).url).toBe('/overview');
  });
  it('read-only viewer/management cannot enter Configure or either editor', async () => {
    access.viewerMode.mockReturnValue(true);
    access.canEngineerAssets.mockReturnValue(false);
    access.canCreateAssets.mockReturnValue(false);
    access.canEditAsset.mockResolvedValue(false);
    const h = await RouterTestingHarness.create();
    for (const path of [
      '/configure',
      '/configuration',
      `/machines/${id}/edit`,
      `/dashboards/assets/${id}/custom/edit`,
    ]) {
      await h.navigateByUrl(path);
      expect(TestBed.inject(Router).url).toBe('/my-assets');
    }
    expect(configurationDestination(false)).toBeNull();
    expect(primaryDestinations(true).map((d) => d.label)).toEqual([
      'Monitor',
      'Dashboards',
      'Reports',
    ]);
  });
  it('tenant administrator keeps application configuration access', async () => {
    access.canConfigure.mockReturnValue(true);
    const h = await RouterTestingHarness.create();
    await h.navigateByUrl('/configuration');
    expect(TestBed.inject(Router).url).toBe('/configuration');
  });
  it('canonical dashboard reader is read-only and does not acquire an editing guard', async () => {
    access.viewerMode.mockReturnValue(true);
    access.canEngineerAssets.mockReturnValue(false);
    access.canCreateAssets.mockReturnValue(false);
    const h = await RouterTestingHarness.create();
    await h.navigateByUrl(`/dashboards/assets/${id}/custom`);
    expect(TestBed.inject(Router).url).toBe(`/dashboards/assets/${id}/custom`);
    expect(access.canEditAsset).not.toHaveBeenCalled();
  });
  it('per-asset native denial still prevents an otherwise engineering account opening that editor', async () => {
    access.canEditAsset.mockResolvedValue(false);
    const h = await RouterTestingHarness.create();
    await h.navigateByUrl(`/machines/${id}/edit`);
    expect(TestBed.inject(Router).url).toBe('/machines');
    expect(access.canEditAsset).toHaveBeenCalledWith(id);
  });
  it('new destinations remain behind authentication with the exact requested return URL', async () => {
    access.isAuthenticated.mockReturnValue(false);
    const h = await RouterTestingHarness.create();
    await h.navigateByUrl('/configure');
    const url = TestBed.inject(Router).parseUrl(TestBed.inject(Router).url);
    expect(url.root.children['primary']?.segments[0]?.path).toBe('login');
    expect(url.queryParams['returnUrl']).toBe('/configure');
  });
});
