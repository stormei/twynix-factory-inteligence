import { ApplicationRef, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from './app-shell';
import { AuthSession } from '../auth/auth-session';
import { ApplicationSettingsStore } from '../config/application-settings';
import { OperationNotifications } from '../../shared/ui/operation-snackbar';
@Component({ selector: 'test-shell-navigation-destination', template: 'Destination' })
class Destination {}
describe('rendered task navigation for existing access levels', () => {
  const viewer = signal(false),
    configure = signal(false),
    engineer = signal(true),
    create = signal(true);
  beforeEach(() => {
    sessionStorage.clear();
    viewer.set(false);
    configure.set(false);
    engineer.set(true);
    create.set(true);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'overview', component: Destination },
          { path: 'my-assets', component: Destination },
          { path: 'configure', component: Destination },
          { path: 'dashboards', component: Destination },
          { path: 'reports', component: Destination },
          { path: 'machines/:assetId', component: Destination },
          { path: 'dashboards/assets/:assetId/:dashboardId', component: Destination },
        ]),
        {
          provide: AuthSession,
          useValue: {
            viewerMode: viewer,
            canConfigure: configure,
            canEngineerAssets: engineer,
            canCreateAssets: create,
            username: () => 'test-user',
            accessLevel: () =>
              viewer() ? 'Viewer' : configure() ? 'Tenant administrator' : 'Engineer',
          },
        },
        {
          provide: ApplicationSettingsStore,
          useValue: {
            settings: signal({
              brand: { organizationName: 'Factory', productName: 'Monitoring', monogram: 'F' },
            }),
            colorScheme: signal('light'),
          },
        },
        { provide: OperationNotifications, useValue: { failure: vi.fn() } },
      ],
    });
  });
  async function open(path = '/overview') {
    await TestBed.inject(Router).navigateByUrl(path);
    const f = TestBed.createComponent(AppShell);
    f.detectChanges();
    await TestBed.inject(ApplicationRef).whenStable();
    f.detectChanges();
    return { f, root: f.nativeElement as HTMLElement };
  }
  async function account(root: HTMLElement) {
    root.querySelector<HTMLButtonElement>('button.account-button')!.click();
    await TestBed.inject(ApplicationRef).whenStable();
  }
  it('engineer sees three viewing destinations and Configure, with no global location filter or app settings', async () => {
    const { root } = await open();
    expect(
      [...root.querySelectorAll('.primary-navigation a')].map((a) => a.textContent?.trim()),
    ).toEqual(['Monitor', 'Dashboards', 'Reports']);
    expect(root.querySelector('factory-configure-navigation a')?.textContent?.trim()).toBe(
      'Configure',
    );
    expect(root.querySelector('factory-location-selector')).toBeNull();
    await account(root);
    expect(document.querySelector('[role="menu"] a[href="/configuration"]')).toBeNull();
  });
  it('management and assigned viewers keep read destinations without engineering utilities', async () => {
    viewer.set(true);
    engineer.set(false);
    create.set(false);
    const { root } = await open('/my-assets');
    expect(root.querySelector('.primary-navigation a')?.getAttribute('href')).toBe('/my-assets');
    expect(root.querySelector('factory-configure-navigation')).toBeNull();
    await account(root);
    expect(document.querySelector('[role="menu"] a[href="/configuration"]')).toBeNull();
  });
  it('administrator keeps App settings in Account as a distinct destination', async () => {
    configure.set(true);
    const { root } = await open('/configure');
    expect(root.querySelector('factory-configure-navigation a')?.getAttribute('aria-current')).toBe(
      'page',
    );
    await account(root);
    expect(document.querySelector('[role="menu"] a[href="/configuration"]')).toBeTruthy();
  });
  it('asset reads activate Monitor, while an independent saved dashboard activates Dashboards only', async () => {
    const { root, f } = await open('/machines/m10');
    expect(
      root.querySelector('.primary-navigation a[aria-current="page"]')?.textContent?.trim(),
    ).toBe('Monitor');
    await TestBed.inject(Router).navigateByUrl('/dashboards/assets/m10/saved');
    f.detectChanges();
    expect(root.querySelectorAll('.primary-navigation a[aria-current="page"]')).toHaveLength(1);
    expect(
      root.querySelector('.primary-navigation a[aria-current="page"]')?.textContent?.trim(),
    ).toBe('Dashboards');
  });
  it('returns through the main Reports link to the last explicit asset and completed-day period', async () => {
    const { root, f } = await open('/reports?machine=m11&days=31&view=downtime');
    await TestBed.inject(Router).navigateByUrl('/overview');
    f.detectChanges();
    expect(
      root.querySelector('.primary-navigation a[href^="/reports"]')?.getAttribute('href'),
    ).toBe('/reports?machine=m11&days=31&view=downtime');
  });
});
