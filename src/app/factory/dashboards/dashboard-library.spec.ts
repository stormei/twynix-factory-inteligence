import { ApplicationRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { provideRouter, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WorkspaceContext } from '../../core/config/workspace-context';
import { DashboardLibrary } from './dashboard-library';
import { NewSiteDashboardDialog } from './new-site-dashboard-dialog';
import { DashboardLibraryApi } from '../../core/api/dashboard-library';
import { EquipmentHierarchyApi } from '../../core/api/equipment-hierarchy';
import { AuthSession } from '../../core/auth/auth-session';
import { ApplicationSettingsStore } from '../../core/config/application-settings';
import { DashboardLaunch } from '../../core/config/dashboard-launch';
import { ViewerWorkspaceStore } from '../../core/config/viewer-workspace';
import { WorkflowReturn } from '../../core/layout/workflow-return';
import { LocationNavigationState } from '../organization/location-navigation-state';
import { OperationNotifications } from '../../shared/ui/operation-snackbar';
import type { DashboardOwner } from '../model/dashboard-library';
import type { EquipmentHierarchy } from '../model/equipment-hierarchy';

const hierarchy: EquipmentHierarchy = {
  assets: [
    { id: 'site', type: 'FACTORY', name: 'North' },
    { id: 'area', type: 'AREA', name: 'Workshop' },
    { id: 'a', type: 'MACHINE', name: 'Mill' },
    { id: 'b', type: 'MACHINE', name: 'Lathe' },
  ],
  links: [
    { parent: 'site', child: 'area' },
    { parent: 'area', child: 'a' },
    { parent: 'site', child: 'b' },
  ],
};
const owners: DashboardOwner[] = [
  {
    id: 'site',
    type: 'FACTORY',
    name: 'North',
    presentation: {
      keep: 'unchanged',
      siteDashboards: {
        schemaVersion: 1,
        defaultDashboardId: 'fleet',
        dashboards: [{ id: 'fleet', name: 'Fleet', schemaVersion: 1, widgets: [] }],
      },
    },
  },
  {
    id: 'a',
    type: 'MACHINE',
    name: 'Mill',
    presentation: {
      dashboards: [
        { id: 'main', name: 'Cutting' },
        { id: 'extra', name: 'Temperatures' },
      ],
      defaultDashboardId: 'main',
      image: 'unchanged',
    },
  },
  {
    id: 'b',
    type: 'MACHINE',
    name: 'Lathe',
    presentation: {
      dashboards: [{ id: 'main', name: 'Lathe readings' }],
      defaultDashboardId: 'main',
    },
  },
];
const favoriteKey = 'factory.dashboard-favorites.v1:' + JSON.stringify(['test', 'engineer']);
const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
};

describe('Dashboards catalogue workflow', () => {
  const context = { read: vi.fn(), write: vi.fn() };
  let loadOwners: ReturnType<typeof vi.fn>,
    loadHierarchy: ReturnType<typeof vi.fn>,
    edit: ReturnType<typeof vi.fn>;
  let viewer: ReturnType<typeof signal<boolean>>,
    engineer: ReturnType<typeof signal<boolean>>,
    admin: ReturnType<typeof signal<boolean>>;
  let workspace: {
    ready: ReturnType<typeof vi.fn>;
    profile: ReturnType<typeof vi.fn>;
    allowsAsset: ReturnType<typeof vi.fn>;
    allowsDashboard: ReturnType<typeof vi.fn>;
  };
  let locations: { selected: ReturnType<typeof signal<string>>; path: ReturnType<typeof vi.fn> };
  let notices: { failure: ReturnType<typeof vi.fn>; warning: ReturnType<typeof vi.fn> };
  let launch: { put: ReturnType<typeof vi.fn>; clear: ReturnType<typeof vi.fn> };
  beforeEach(() => {
    viewer = signal(false);
    engineer = signal(true);
    admin = signal(true);
    edit = vi.fn().mockResolvedValue(true);
    loadHierarchy = vi.fn().mockResolvedValue(structuredClone(hierarchy));
    loadOwners = vi.fn(async (type: string) =>
      structuredClone(owners.filter((o) => o.type === type)),
    );
    workspace = {
      ready: vi.fn().mockResolvedValue(undefined),
      profile: vi.fn().mockReturnValue(null),
      allowsAsset: vi.fn().mockReturnValue(true),
      allowsDashboard: vi.fn().mockReturnValue(true),
    };
    locations = { selected: signal(''), path: vi.fn().mockReturnValue([]) };
    notices = { failure: vi.fn(), warning: vi.fn() };
    launch = { put: vi.fn().mockReturnValue('nonce'), clear: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        { provide: WorkspaceContext, useValue: context },
        provideRouter([]),
        { provide: DashboardLibraryApi, useValue: { load: loadOwners } },
        { provide: EquipmentHierarchyApi, useValue: { load: loadHierarchy } },
        {
          provide: AuthSession,
          useValue: {
            viewerMode: viewer,
            canEngineerAssets: engineer,
            canConfigure: admin,
            canEditAsset: edit,
            username: () => 'engineer',
          },
        },
        { provide: ViewerWorkspaceStore, useValue: workspace },
        {
          provide: ApplicationSettingsStore,
          useValue: { settings: signal({ connection: 'test' }) },
        },
        { provide: LocationNavigationState, useValue: locations },
        { provide: OperationNotifications, useValue: notices },
        { provide: DashboardLaunch, useValue: launch },
        { provide: WorkflowReturn, useValue: { editorQuery: () => ({ returnTo: '/dashboards' }) } },
      ],
    });
  });
  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });
  async function settle(f: { detectChanges(): void }) {
    await TestBed.inject(ApplicationRef).whenStable();
    f.detectChanges();
  }
  async function open(wait = true, embedded = false) {
    const fixture = TestBed.createComponent(DashboardLibrary);
    fixture.componentRef.setInput('embedded', embedded);
    fixture.detectChanges();
    if (wait) await vi.waitFor(() => expect(fixture.componentInstance.busy()).toBe(false));
    await settle(fixture);
    return { fixture, page: fixture.componentInstance, root: fixture.nativeElement as HTMLElement };
  }
  const button = (root: ParentNode, name: string) =>
    Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.trim() === name || b.getAttribute('aria-label') === name,
    )!;
  const names = (root: HTMLElement) =>
    Array.from(root.querySelectorAll<HTMLAnchorElement>('tbody th a')).map((a) =>
      a.textContent?.trim(),
    );
  const link = (root: HTMLElement, name: string) =>
    root.querySelector<HTMLAnchorElement>(`a[aria-label="${name}"]`);

  it('lists saved custom dashboards with scope and native read/edit destinations, preserving source definitions', async () => {
    const { page, root, fixture } = await open();
    expect(names(root)).toEqual(['Cutting', 'Fleet', 'Lathe readings', 'Temperatures']);
    expect(root.textContent).not.toContain('Asset overview');
    expect(root.textContent).not.toContain('Site overview');
    expect(root.textContent).toContain('Asset · Mill');
    expect(root.textContent).toContain('Site · North');
    expect(link(root, 'Cutting · Mill')?.getAttribute('href')).toBe('/dashboards/assets/a/main');
    expect(link(root, 'Edit Cutting')?.getAttribute('href')).toBe(
      '/dashboards/assets/a/main/edit?returnTo=%2Fdashboards',
    );
    expect(link(root, 'Edit Fleet')?.getAttribute('href')).toBe(
      '/dashboards/site/fleet?edit=1&returnTo=%2Fdashboards',
    );
    expect(link(root, 'Manage dashboards for Mill')).toBeNull();
    button(root, 'Actions for Cutting · Mill').click();
    await settle(fixture);
    expect(
      document.querySelector('a[aria-label="Manage dashboards for Mill"]')?.getAttribute('href'),
    ).toBe('/dashboards/assets/a');
    expect(page.owners()).toEqual(owners);
    expect(loadOwners.mock.calls).toEqual([
      ['FACTORY', undefined],
      ['MACHINE', undefined],
    ]);
  });
  it('searches name, owner and hierarchy path, clears no-match filters and keeps location optional for catalogue discovery', async () => {
    locations.selected.set('unrelated');
    locations.path.mockReturnValue([]);
    const { root, fixture } = await open();
    expect(names(root)).toHaveLength(4);
    const search = root.querySelector('input[aria-label="Search dashboards"]') as HTMLInputElement;
    search.value = 'Workshop';
    search.dispatchEvent(new Event('input'));
    await settle(fixture);
    expect(names(root)).toEqual(['Cutting', 'Temperatures']);
    search.value = 'NO-MATCH';
    search.dispatchEvent(new Event('input'));
    await settle(fixture);
    expect(root.textContent).toContain('No matching dashboards');
    button(root, 'Clear filters').click();
    await settle(fixture);
    expect(names(root)).toHaveLength(4);
  });
  it('restores account-scoped favorites, sorts and filters them, without saving native dashboard data', async () => {
    localStorage.setItem(favoriteKey, JSON.stringify(['asset:a:extra']));
    const { root, fixture, page } = await open();
    expect(names(root)[0]).toBe('Temperatures');
    button(root, 'View').click();
    await settle(fixture);
    button(document.body, 'Favorites only').click();
    await settle(fixture);
    expect(names(root)).toEqual(['Temperatures']);
    button(root, 'Remove favorite: Temperatures · Mill').click();
    await settle(fixture);
    expect(root.textContent).toContain('No matching dashboards');
    expect(localStorage.getItem(favoriteKey)).toBe('[]');
    button(root, 'Clear filters').click();
    await settle(fixture);
    button(root, 'Add favorite: Fleet · North').click();
    await settle(fixture);
    expect(names(root)[0]).toBe('Fleet');
    expect(page.owners()).toEqual(owners);
    expect(JSON.parse(localStorage.getItem(favoriteKey)!)).toEqual(['site:site:fleet']);
  });
  it('retains favorite state on storage failure and enforces the existing fifty-entry bound', async () => {
    const { page } = await open();
    const d = page.visible()[0];
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    page.toggleFavorite(d);
    expect(page.favorites()).toEqual([]);
    expect(notices.failure).toHaveBeenCalledWith('Favorite could not be saved in this browser.');
    page.favorites.set(Array.from({ length: 50 }, (_, i) => 'existing:' + i));
    page.toggleFavorite(d);
    expect(page.favorites()).toHaveLength(50);
    expect(notices.warning).toHaveBeenCalledWith('Keep up to 50 favorite dashboards.');
  });
  it('keeps malformed favorite storage from breaking the catalogue and preserves embedded headings', async () => {
    localStorage.setItem(favoriteKey, 'not json');
    const { root, page } = await open(true, true);
    expect(page.favorites()).toEqual([]);
    expect(root.querySelector('h2')?.textContent).toBe('Dashboards');
    expect(names(root)).toHaveLength(4);
  });
  it('limits viewers to assigned assets and dashboards and removes engineering controls', async () => {
    viewer.set(true);
    workspace.profile.mockReturnValue({ assets: [{ assetId: 'a' }] });
    workspace.allowsAsset.mockImplementation((id: string) => id === 'a');
    workspace.allowsDashboard.mockImplementation(
      (id: string, d: string) => id === 'a' && d === 'extra',
    );
    const { root } = await open();
    expect(workspace.ready).toHaveBeenCalled();
    expect(loadOwners).toHaveBeenCalledWith('FACTORY', ['site']);
    expect(loadOwners).toHaveBeenCalledWith('MACHINE', ['a']);
    expect(names(root)).toEqual(['Fleet', 'Temperatures']);
    expect(button(root, 'New dashboard')).toBeUndefined();
    expect(root.querySelector('.dashboard-actions')).toBeNull();
    expect(link(root, 'Edit Temperatures')).toBeNull();
  });
  it('keeps an explicit empty viewer assignment empty instead of expanding catalogue access', async () => {
    viewer.set(true);
    workspace.profile.mockReturnValue({ assets: [] });
    workspace.allowsAsset.mockReturnValue(false);
    const { root } = await open();
    expect(loadOwners).toHaveBeenCalledWith('FACTORY', []);
    expect(loadOwners).toHaveBeenCalledWith('MACHINE', []);
    expect(names(root)).toHaveLength(0);
    expect(root.textContent).toContain('No dashboards available');
  });
  it('offers site editing only for writable sites and leaves asset routes protected by existing guards', async () => {
    admin.set(false);
    edit.mockResolvedValue(false);
    const { root } = await open();
    expect(link(root, 'Edit Fleet')).toBeNull();
    expect(link(root, 'Edit Cutting')).toBeTruthy();
    expect(button(root, 'New dashboard').disabled).toBe(true);
    expect(root.textContent).toContain('Site write access is required');
    expect(root.querySelector('a[href="/organization"]')).toBeNull();
  });
  it('shows administrator setup recovery only with native configuration access', async () => {
    loadOwners.mockResolvedValue([]);
    const { root } = await open();
    expect(root.textContent).toContain('No dashboards available');
    expect(root.querySelector('a[href="/organization"]')).toBeTruthy();
    expect(button(root, 'New dashboard').disabled).toBe(true);
  });
  it('retains partial results and reports malformed definitions and failed directory reads separately', async () => {
    loadOwners.mockImplementation(async (type: string) => {
      if (type === 'FACTORY') throw new Error('denied');
      return [owners[1], { id: 'bad', type: 'MACHINE', name: 'Broken', presentation: '{bad' }];
    });
    const { root } = await open();
    expect(names(root)).toEqual(['Cutting', 'Temperatures']);
    expect(root.textContent).toContain('Site dashboards could not be loaded.');
    expect(root.textContent).toContain('Broken: Saved presentation is not valid JSON.');
    expect(root.textContent).not.toContain('No dashboards available');
  });
  it('reports hierarchy failures and can retry the same native directory without losing stored definitions', async () => {
    loadHierarchy.mockRejectedValueOnce(new Error('unavailable'));
    const { root, fixture, page } = await open();
    expect(root.textContent).toContain('Locations could not be loaded');
    button(root, 'Retry').click();
    await vi.waitFor(() => expect(page.busy()).toBe(false));
    await settle(fixture);
    expect(page.errors()).toEqual([]);
    expect(names(root)).toHaveLength(4);
    expect(loadHierarchy).toHaveBeenCalledTimes(2);
    expect(page.owners()).toEqual(owners);
  });
  it('keeps loading distinct from empty results and rejects obsolete loads after retry or destruction', async () => {
    const old = deferred<EquipmentHierarchy>();
    loadHierarchy.mockReturnValueOnce(old.promise);
    const { root, page, fixture } = await open(false);
    expect(root.textContent).toContain('Loading dashboards');
    expect(root.textContent).not.toContain('No dashboards available');
    button(root, 'View').click();
    await settle(fixture);
    expect(button(document.body, 'Refresh dashboards').disabled).toBe(true);
    await page.load();
    await settle(fixture);
    expect(page.visible()).toHaveLength(4);
    old.resolve({ assets: [], links: [] });
    await settle(fixture);
    expect(page.hierarchy()).toEqual(hierarchy);
    expect(loadOwners).toHaveBeenCalledTimes(2);
    const late = deferred<EquipmentHierarchy>();
    loadHierarchy.mockReturnValueOnce(late.promise);
    const pending = page.load();
    fixture.destroy();
    late.resolve(hierarchy);
    await pending;
    expect(loadOwners).toHaveBeenCalledTimes(2);
  });
  it('opens the real creation dialog with existing site/name context and cancels without a draft or navigation', async () => {
    locations.selected.set('area');
    locations.path.mockReturnValue(hierarchy.assets.slice(0, 2));
    const { root, fixture, page } = await open();
    const dialog = fixture.debugElement.injector.get(MatDialog);
    const openDialog = vi.spyOn(dialog, 'open');
    button(root, 'New dashboard').click();
    await settle(fixture);
    expect(openDialog).toHaveBeenCalledWith(
      NewSiteDashboardDialog,
      expect.objectContaining({
        data: {
          hierarchy,
          sites: [owners[0]],
          names: { site: ['Fleet'] },
          siteId: 'site',
        },
      }),
    );
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain('New dashboard');
    button(document.querySelector('[role="dialog"]')!, 'Cancel').click();
    await vi.waitFor(() => expect(page.creating()).toBe(false));
    await settle(fixture);
    expect(launch.put).not.toHaveBeenCalled();
    expect(page.owners()).toEqual(owners);
  });
  it('transfers a new draft through the existing nonce once and clears it when navigation is declined', async () => {
    const { page, fixture } = await open();
    const closed = new Subject<unknown>();
    vi.spyOn(fixture.debugElement.injector.get(MatDialog), 'open').mockReturnValue({
      afterClosed: () => closed,
    } as never);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(false);
    const pending = page.create();
    void page.create();
    const draft = { siteId: 'site', name: 'New', scope: { kind: 'site' }, isDefault: false };
    closed.next(draft);
    await pending;
    expect(launch.put).toHaveBeenCalledTimes(1);
    expect(launch.put).toHaveBeenCalledWith(draft);
    expect(navigate).toHaveBeenCalledWith(['/dashboards', 'site'], {
      queryParams: { draft: 'nonce', returnTo: '/dashboards' },
    });
    expect(launch.clear).toHaveBeenCalledTimes(1);
    expect(page.creating()).toBe(false);
  });
  it('retains creation failure feedback and clears the one-use draft after a routing error', async () => {
    const { page, fixture } = await open();
    const closed = new Subject<unknown>();
    vi.spyOn(fixture.debugElement.injector.get(MatDialog), 'open').mockReturnValue({
      afterClosed: () => closed,
    } as never);
    vi.spyOn(TestBed.inject(Router), 'navigate').mockRejectedValue(new Error('Navigation failed'));
    const pending = page.create();
    closed.next({ siteId: 'site', name: 'New', scope: { kind: 'site' } });
    await pending;
    expect(launch.clear).toHaveBeenCalled();
    expect(notices.failure).toHaveBeenCalledWith('Navigation failed');
    expect(page.creating()).toBe(false);
    expect(page.owners()).toEqual(owners);
  });
  it('restores catalogue viewing filters after an editor return without storing dashboard definitions', async () => {
    context.read.mockReturnValue({ search: 'Cutting', favoritesOnly: false });
    const { fixture, page, root } = await open();
    expect(page.query()).toBe('Cutting');
    expect(root.textContent).toContain('Cutting');
    expect(page.visible()).toHaveLength(1);
    page.query.set('Workshop');
    await settle(fixture);
    expect(context.write).toHaveBeenLastCalledWith('dashboard-library', {
      search: 'Workshop',
      favoritesOnly: false,
    });
    expect(
      context.write.mock.calls.every((call) => !JSON.stringify(call).includes('widgets')),
    ).toBe(true);
  });
});
