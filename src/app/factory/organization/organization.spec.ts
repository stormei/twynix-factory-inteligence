import { ApplicationRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OrganizationPage } from './organization';
import { LocationDialog } from './location-dialog';
import { LocationDetailsDialog } from './location-details-dialog';
import { AssetLocationActions } from './asset-location-actions';
import { LocationNavigationState } from './location-navigation-state';
import { EquipmentHierarchyApi } from '../../core/api/equipment-hierarchy';
import { AuthSession } from '../../core/auth/auth-session';
import { OperationNotifications } from '../../shared/ui/operation-snackbar';
import type { EquipmentHierarchy } from '../model/equipment-hierarchy';

const h: EquipmentHierarchy = {
  assets: [
    { id: 'site', name: 'North', type: 'FACTORY' },
    { id: 'floor', name: 'Shop floor', type: 'AREA', purpose: 'Production' },
    { id: 'area', name: 'Cell', type: 'AREA', purpose: 'Utilities' },
    { id: 'warehouse', name: 'Warehouse', type: 'AREA', purpose: 'Warehouse' },
    { id: 'machine', name: 'Mill', type: 'MACHINE' },
    { id: 'unassigned', name: 'Lathe', type: 'MACHINE' },
  ],
  links: [
    { parent: 'site', child: 'floor' },
    { parent: 'floor', child: 'area' },
    { parent: 'area', child: 'machine' },
    { parent: 'site', child: 'warehouse' },
  ],
};
const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
};

describe('Sites and areas workflow', () => {
  let api: {
    load: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    locationDetails: ReturnType<typeof vi.fn>;
    updateLocation: ReturnType<typeof vi.fn>;
  };
  let moves: { move: ReturnType<typeof vi.fn> },
    navigation: { refresh: ReturnType<typeof vi.fn> },
    notices: { success: ReturnType<typeof vi.fn> };
  let configure: ReturnType<typeof signal<boolean>>, create: ReturnType<typeof signal<boolean>>;
  beforeEach(() => {
    configure = signal(true);
    create = signal(true);
    api = {
      load: vi.fn().mockResolvedValue(structuredClone(h)),
      create: vi.fn(),
      updateLocation: vi.fn(),
      locationDetails: vi.fn(async (id: string) => ({
        asset: {
          id: { id },
          type: id === 'site' ? 'FACTORY' : 'AREA',
          name: 'stable-name',
          label: id === 'site' ? 'North' : 'Cell',
          additionalInfo: { retained: true },
        },
        profile:
          id === 'site' ? null : { schemaVersion: 1, purpose: 'Utilities', retained: 'original' },
      })),
    };
    moves = { move: vi.fn().mockResolvedValue(false) };
    navigation = { refresh: vi.fn().mockResolvedValue(undefined) };
    notices = { success: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthSession, useValue: { canConfigure: configure, canCreateAssets: create } },
        { provide: EquipmentHierarchyApi, useValue: api },
        { provide: AssetLocationActions, useValue: moves },
        { provide: LocationNavigationState, useValue: navigation },
        { provide: OperationNotifications, useValue: notices },
      ],
    });
  });
  afterEach(() => vi.restoreAllMocks());
  async function settle(f: { detectChanges(): void }) {
    await TestBed.inject(ApplicationRef).whenStable();
    f.detectChanges();
  }
  async function open(wait = true) {
    const fixture = TestBed.createComponent(OrganizationPage);
    fixture.detectChanges();
    const page = fixture.componentInstance;
    if (wait) await vi.waitFor(() => expect(page.busy()).toBe(false));
    await settle(fixture);
    return { fixture, page, root: fixture.nativeElement as HTMLElement };
  }
  const button = (root: ParentNode, name: string) =>
    Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.trim() === name || b.getAttribute('aria-label') === name,
    )!;
  const tree = (root: HTMLElement) =>
    root.querySelector<HTMLElement>('nav[aria-label="Sites and areas"]')!;
  const contents = (root: HTMLElement) =>
    root.querySelector<HTMLElement>('section[aria-label="Location contents"]')!;
  async function close(root: ParentNode, f: { detectChanges(): void }) {
    button(root, 'Cancel').click();
    await vi.waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull());
    await settle(f);
  }

  it('projects native roots, nested children and unassigned machines without changing relationships', async () => {
    const { root, page } = await open();
    expect(contents(root).textContent).toContain('All locations');
    expect(contents(root).textContent).toContain('North');
    expect(contents(root).textContent).toContain('Unassigned machines');
    expect(contents(root).querySelector('a[href="/machines/unassigned"]')).toBeTruthy();
    expect(page.hierarchy()).toEqual(h);
    expect(root.querySelector('a[href="/configure"]')).toBeTruthy();
    expect(button(root, 'New site')).toBeTruthy();
    expect(button(root, 'New area')).toBeTruthy();
  });
  it('navigates the real expandable tree and preserves explicit area purpose and descendant count', async () => {
    const { root, fixture, page } = await open();
    button(tree(root), 'Expand North').click();
    await settle(fixture);
    button(tree(root), 'North').click();
    await settle(fixture);
    expect(page.selected()).toBe('site');
    expect(contents(root).textContent).toContain('1 machines in this location and its subareas');
    expect(contents(root).textContent).toContain('Shop floor');
    expect(contents(root).textContent).toContain('Warehouse');
    button(tree(root), 'Expand Shop floor').click();
    await settle(fixture);
    button(tree(root), 'Cell').click();
    await settle(fixture);
    expect(contents(root).querySelector('h2')?.textContent).toBe('Cell');
    expect(contents(root).textContent).toContain('Utilities');
    expect(contents(root).querySelector('a[href="/machines/machine"]')).toBeTruthy();
    expect(button(contents(root), 'New subarea')).toBeTruthy();
    expect(button(contents(root), 'Edit area')).toBeTruthy();
    button(tree(root), 'All locations').click();
    await settle(fixture);
    expect(page.selected()).toBe('');
    expect(page.hierarchy()).toEqual(h);
  });
  it('keeps tree activation and workspace collapse separate from native hierarchy state', async () => {
    const { root, fixture, page } = await open();
    const node = Array.from(tree(root).querySelectorAll<HTMLElement>('mat-tree-node')).find(
      (n) => n.querySelector('.tree-label')?.textContent?.trim() === 'North',
    )!;
    node.focus();
    node.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await settle(fixture);
    expect(page.selected()).toBe('site');
    button(root, 'Collapse locations').click();
    await settle(fixture);
    expect(page.selected()).toBe('site');
    expect(root.querySelector('.organization-workspace')?.textContent).toContain('North');
    button(root, 'Expand locations').click();
    await settle(fixture);
    expect(button(tree(root), 'North').getAttribute('aria-pressed')).toBe('true');
    expect(page.hierarchy()).toEqual(h);
  });
  it('opens machine dashboard routes and never presents machines as editable locations', async () => {
    const { root, fixture, page } = await open();
    page.selected.set('machine');
    await settle(fixture);
    expect(contents(root).querySelector('a[href="/machines/machine"]')?.textContent).toContain(
      'Open dashboard',
    );
    expect(button(contents(root), 'Edit area')).toBeUndefined();
    expect(button(contents(root), 'Edit site')).toBeUndefined();
    const spy = vi.spyOn(fixture.debugElement.injector.get(MatDialog), 'open');
    page.edit(h.assets.find((a) => a.id === 'machine')!);
    expect(spy).not.toHaveBeenCalled();
  });
  it('distinguishes loading, failed reads and confirmed empty hierarchy and retries through the existing service', async () => {
    const first = deferred<EquipmentHierarchy>();
    api.load.mockReturnValueOnce(first.promise);
    const { root, fixture, page } = await open(false);
    expect(root.querySelector('[role="status"]')?.textContent).toContain('Loading locations');
    expect(button(root, 'Refresh locations').disabled).toBe(true);
    first.resolve({ assets: [], links: [] });
    await vi.waitFor(() => expect(page.busy()).toBe(false));
    await settle(fixture);
    expect(contents(root).textContent).toContain('No locations or machines found');
    api.load.mockRejectedValueOnce(new Error('Read denied'));
    await page.load();
    await settle(fixture);
    expect(root.querySelector('[role="alert"]')?.textContent).toContain('Read denied');
    button(root, 'Retry').click();
    await vi.waitFor(() => expect(page.busy()).toBe(false));
    await settle(fixture);
    expect(page.hierarchy()).toEqual(h);
    expect(page.error()).toBe('');
  });
  it('retains last hierarchy on failures and rejects obsolete reads after retry and destruction', async () => {
    const { page, fixture } = await open();
    const old = deferred<EquipmentHierarchy>();
    api.load.mockReturnValueOnce(old.promise);
    const pending = page.load();
    await page.load();
    old.resolve({ assets: [], links: [] });
    await pending;
    expect(page.hierarchy()).toEqual(h);
    api.load.mockRejectedValueOnce(new Error('Disconnected'));
    await page.load();
    expect(page.hierarchy()).toEqual(h);
    const late = deferred<EquipmentHierarchy>();
    api.load.mockReturnValueOnce(late.promise);
    const final = page.load();
    fixture.destroy();
    late.resolve({ assets: [], links: [] });
    await final;
    expect(page.hierarchy()).toEqual(h);
  });
  it('shows conflicting native containment explicitly instead of silently repairing it', async () => {
    const conflict = structuredClone(h);
    conflict.links.push({ parent: 'warehouse', child: 'machine' });
    api.load.mockResolvedValue(conflict);
    const { root, page } = await open();
    expect(root.textContent).toContain('Some containment relations conflict');
    expect(page.forest().conflicts).toContain('machine');
    expect(page.hierarchy()).toEqual(conflict);
    expect(moves.move).not.toHaveBeenCalled();
  });
  it('keeps read-only access and creation grants independent and blocks direct unauthorized mutations', async () => {
    configure.set(false);
    create.set(false);
    const { root, page, fixture } = await open();
    expect(button(root, 'New site')).toBeUndefined();
    expect(button(root, 'Edit North')).toBeUndefined();
    expect(button(root, 'Assign location')).toBeUndefined();
    const spy = vi.spyOn(fixture.debugElement.injector.get(MatDialog), 'open');
    page.create('FACTORY');
    page.edit(h.assets[0]);
    await page.move(h.assets[1]);
    expect(spy).not.toHaveBeenCalled();
    expect(moves.move).not.toHaveBeenCalled();
    configure.set(true);
    await settle(fixture);
    expect(button(root, 'New site')).toBeUndefined();
    expect(button(root, 'Edit North')).toBeTruthy();
  });
  it('creates sites at the top level and contextual areas beneath the selected site/area without writes on Cancel', async () => {
    const { root, page, fixture } = await open();
    const spy = vi.spyOn(fixture.debugElement.injector.get(MatDialog), 'open');
    page.selected.set('area');
    await settle(fixture);
    button(root, 'New site').click();
    await settle(fixture);
    expect(spy).toHaveBeenLastCalledWith(
      LocationDialog,
      expect.objectContaining({ data: { hierarchy: h, type: 'FACTORY', parent: '' } }),
    );
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Top-level location');
    expect(document.querySelector('mat-select')).toBeNull();
    await close(document.querySelector('[role="dialog"]')!, fixture);
    expect(api.create).not.toHaveBeenCalled();
    expect(navigation.refresh).toHaveBeenCalledTimes(1);
    button(contents(root), 'New subarea').click();
    await settle(fixture);
    expect(spy).toHaveBeenLastCalledWith(
      LocationDialog,
      expect.objectContaining({ data: { hierarchy: h, type: 'AREA', parent: 'area' } }),
    );
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Parent site or area');
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Production');
    await close(document.querySelector('[role="dialog"]')!, fixture);
    expect(api.create).not.toHaveBeenCalled();
    page.selected.set('');
    await settle(fixture);
    button(root, 'New area').click();
    await settle(fixture);
    expect(spy).toHaveBeenLastCalledWith(
      LocationDialog,
      expect.objectContaining({ data: { hierarchy: h, type: 'AREA', parent: '' } }),
    );
    await close(document.querySelector('[role="dialog"]')!, fixture);
  });
  it('loads existing site/area details in the real dialog and Cancel refreshes partial-write context without updating metadata', async () => {
    const { root, fixture, page } = await open();
    page.selected.set('area');
    await settle(fixture);
    button(contents(root), 'Edit area').click();
    await settle(fixture);
    await vi.waitFor(() =>
      expect(document.querySelector<HTMLInputElement>('input')?.value).toBe('Cell'),
    );
    expect(api.locationDetails).toHaveBeenCalledWith('area');
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Purpose');
    await close(document.querySelector('[role="dialog"]')!, fixture);
    expect(api.updateLocation).not.toHaveBeenCalled();
    expect(navigation.refresh).toHaveBeenCalled();
    page.selected.set('site');
    await settle(fixture);
    button(contents(root), 'Edit site').click();
    await settle(fixture);
    await vi.waitFor(() =>
      expect(document.querySelector<HTMLInputElement>('input')?.value).toBe('North'),
    );
    expect(document.querySelector('[role="dialog"]')?.textContent).not.toContain('Purpose');
    await close(document.querySelector('[role="dialog"]')!, fixture);
  });
  it('keeps detail-read failures explicit and guards duplicate, busy and destroyed dialogs', async () => {
    const { page, root, fixture } = await open();
    api.locationDetails.mockRejectedValueOnce(new Error('Location denied'));
    button(root, 'Edit North').click();
    await settle(fixture);
    expect(document.querySelector('[role="dialog"] [role="alert"]')?.textContent).toBe(
      'Location denied',
    );
    expect(button(document.querySelector('[role="dialog"]')!, 'Save changes').disabled).toBe(true);
    const dialog = fixture.debugElement.injector.get(MatDialog);
    const spy = vi.spyOn(dialog, 'open');
    page.edit(h.assets[1]);
    expect(spy).not.toHaveBeenCalled();
    await close(document.querySelector('[role="dialog"]')!, fixture);
    page.busy.set(true);
    page.edit(h.assets[0]);
    page.create('FACTORY');
    await page.move(h.assets[1]);
    expect(spy).not.toHaveBeenCalled();
    expect(moves.move).not.toHaveBeenCalled();
    page.busy.set(false);
    fixture.destroy();
    page.edit(h.assets[0]);
    page.create('FACTORY');
    await page.move(h.assets[1]);
    expect(spy).not.toHaveBeenCalled();
    expect(moves.move).not.toHaveBeenCalled();
  });
  it('keeps saved edit notifications separate from native refresh and disposes closed-dialog callbacks on destroy', async () => {
    const { page, fixture } = await open();
    const result = new Subject<boolean>();
    const dialog = fixture.debugElement.injector.get(MatDialog);
    vi.spyOn(dialog, 'open').mockReturnValue({ afterClosed: () => result } as never);
    page.edit(h.assets[0]);
    result.next(true);
    await settle(fixture);
    expect(notices.success).toHaveBeenCalledWith('Location updated.');
    expect(navigation.refresh).toHaveBeenCalledTimes(1);
    expect(api.load).toHaveBeenCalledTimes(2);
    page.create('FACTORY');
    fixture.destroy();
    result.next(true);
    expect(notices.success).toHaveBeenCalledTimes(1);
    expect(navigation.refresh).toHaveBeenCalledTimes(1);
  });
  it('hands moves to the existing placement flow and refreshes after cancellation without rewriting hierarchy', async () => {
    const { page } = await open();
    await page.move(h.assets[1]);
    expect(moves.move).toHaveBeenCalledWith('floor');
    expect(api.load).toHaveBeenCalledTimes(2);
    expect(page.hierarchy()).toEqual(h);
    expect(api.create).not.toHaveBeenCalled();
    expect(api.updateLocation).not.toHaveBeenCalled();
  });
  it('does not refresh a destroyed page after a pending move closes', async () => {
    const { page, fixture } = await open();
    const result = deferred<boolean>();
    moves.move.mockReturnValueOnce(result.promise);
    const pending = page.move(h.assets[1]);
    fixture.destroy();
    result.resolve(false);
    await pending;
    expect(api.load).toHaveBeenCalledTimes(1);
  });
});
