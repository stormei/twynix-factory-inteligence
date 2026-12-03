import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ViewerAssignmentsPage } from './viewer-assignments';
import { ViewerAssignmentsApi } from '../../core/api/viewer-assignments';
import { ThingsBoardFactoryApi } from '../../core/api/thingsboard-factory-api';
import { OperationNotifications } from '../../shared/ui/operation-snackbar';
import { parseViewerWorkspace, type ViewerWorkspace } from '../model/viewer-workspace';

const a = '11111111-1111-4111-8111-111111111111';
const b = '22222222-2222-4222-8222-222222222222';
const users = [
  { id: { id: 'viewer-1' }, email: 'viewer1@example.test' },
  { id: { id: 'viewer-2' }, email: 'viewer2@example.test' },
];
const assets = [
  { id: a, name: 'M1', label: 'Mill' },
  { id: b, name: 'M2', label: 'Lathe' },
];
const empty: ViewerWorkspace = {
  schemaVersion: 1,
  assets: [],
  landing: null,
  display: { rotate: false, intervalSeconds: 60 },
};
const saved: ViewerWorkspace = {
  schemaVersion: 1,
  assets: [{ assetId: a, dashboardIds: ['main'] }],
  landing: { assetId: a, dashboardId: 'main' },
  display: { rotate: false, intervalSeconds: 90 },
};
const model = {
  schemaVersion: 1,
  identity: {},
  capabilities: {},
  telemetry: [],
  presentation: {
    dashboards: [
      { id: 'main', name: 'Main', schemaVersion: 2, widgets: [] },
      { id: 'extra', name: 'Details', schemaVersion: 2, widgets: [] },
    ],
    defaultDashboardId: 'main',
  },
};
const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
};

describe('Viewer assignment editing workflow', () => {
  let api: {
    users: ReturnType<typeof vi.fn>;
    load: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
  };
  let factory: { listMachines: ReturnType<typeof vi.fn>; loadMachine: ReturnType<typeof vi.fn> };
  let notices: { success: ReturnType<typeof vi.fn>; failure: ReturnType<typeof vi.fn> };
  beforeEach(() => {
    api = {
      users: vi.fn().mockResolvedValue(structuredClone(users)),
      load: vi.fn().mockResolvedValue(structuredClone(saved)),
      save: vi.fn(async (_user, value) => parseViewerWorkspace(value)),
    };
    factory = {
      listMachines: vi.fn().mockReturnValue(of(structuredClone(assets))),
      loadMachine: vi.fn().mockReturnValue(of({ model: structuredClone(model) })),
    };
    notices = { success: vi.fn(), failure: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ViewerAssignmentsApi, useValue: api },
        { provide: ThingsBoardFactoryApi, useValue: factory },
        { provide: OperationNotifications, useValue: notices },
      ],
    });
  });
  afterEach(() => vi.restoreAllMocks());
  async function settle(f: { detectChanges(): void }) {
    await TestBed.inject(ApplicationRef).whenStable();
    f.detectChanges();
  }
  async function open(selected = true) {
    const fixture = TestBed.createComponent(ViewerAssignmentsPage);
    fixture.detectChanges();
    const page = fixture.componentInstance;
    await vi.waitFor(() => expect(page.busy()).toBe(false));
    if (selected) await page.selectUser('viewer-1');
    await settle(fixture);
    return { fixture, page, root: fixture.nativeElement as HTMLElement };
  }
  const button = (root: ParentNode, name: string) =>
    Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(
      (x) => x.textContent?.trim() === name,
    )!;
  const checkbox = (root: ParentNode, name: string) =>
    Array.from(root.querySelectorAll<HTMLLabelElement>('label'))
      .find((l) => l.textContent?.trim() === name)!
      .querySelector<HTMLInputElement>('input')!;
  const select = (root: HTMLElement, label: string) =>
    Array.from(root.querySelectorAll('label'))
      .find((l) => l.textContent?.trim().startsWith(label))!
      .querySelector('select')!;

  it('loads the existing user/asset directory and saved profile, with dashboard choices and clean actions', async () => {
    const { root, page } = await open();
    expect(api.load).toHaveBeenCalledWith('viewer-1');
    expect(factory.listMachines).toHaveBeenCalledWith(0, 100);
    expect(factory.loadMachine).toHaveBeenCalledWith(a);
    expect(checkbox(root, 'Mill').checked).toBe(true);
    expect(checkbox(root, 'Lathe').checked).toBe(false);
    expect(checkbox(root, 'Main').checked).toBe(true);
    expect(checkbox(root, 'Details').checked).toBe(false);
    expect(root.textContent).toContain('Asset overview');
    expect(select(root, 'Landing dashboard').value).toBe(a + '|main');
    expect(page.hasSavedProfile()).toBe(true);
    expect(page.dirty()).toBe(false);
    expect(button(root, 'Save assignments').disabled).toBe(true);
    expect(root.querySelector('a[href="/configuration"]')).toBeTruthy();
    expect(root.querySelector('a[href="/configuration?section=connection"]')).toBeTruthy();
  });
  it('retains native pagination and distinguishes inventory failures from successful empty lists', async () => {
    factory.listMachines
      .mockReturnValueOnce(
        of(Array.from({ length: 100 }, (_, i) => ({ id: String(i), name: String(i) }))),
      )
      .mockReturnValueOnce(of(assets));
    const { page } = await open(false);
    expect(page.assets()).toHaveLength(102);
    expect(factory.listMachines).toHaveBeenNthCalledWith(2, 1, 100);
  });
  it('reports initialization and profile errors without writing assignments', async () => {
    api.users.mockRejectedValueOnce(new Error('User access unavailable'));
    const { root, page, fixture } = await open(false);
    expect(root.querySelector('[role="alert"]')?.textContent).toBe('User access unavailable');
    api.load.mockRejectedValueOnce(new Error('Profile access unavailable'));
    await page.selectUser('viewer-1');
    await settle(fixture);
    expect(page.selected()).toBe('');
    expect(root.querySelector('[role="alert"]')?.textContent).toBe('Profile access unavailable');
    expect(api.save).not.toHaveBeenCalled();
  });
  it('distinguishes an absent profile from an explicitly saved empty assignment', async () => {
    api.load.mockResolvedValueOnce(null);
    const { root, page, fixture } = await open();
    expect(page.draft()).toEqual(empty);
    expect(page.hasSavedProfile()).toBe(false);
    expect(button(root, 'Save assignments').disabled).toBe(false);
    api.load.mockResolvedValueOnce(structuredClone(empty));
    await page.selectUser('viewer-2');
    await settle(fixture);
    expect(page.hasSavedProfile()).toBe(true);
    expect(button(root, 'Save assignments').disabled).toBe(true);
    expect(page.draft().assets).toEqual([]);
  });
  it('adds only the selected asset with its existing catalog and removes its landing reference when unassigned', async () => {
    const { root, page, fixture } = await open();
    checkbox(root, 'Lathe').click();
    await vi.waitFor(() => expect(page.assigned(b)).toBe(true));
    await settle(fixture);
    expect(page.draft().assets.find((x) => x.assetId === b)?.dashboardIds).toEqual([
      '__automatic',
      'main',
      'extra',
    ]);
    expect(factory.loadMachine).toHaveBeenCalledTimes(2);
    checkbox(root, 'Mill').click();
    await settle(fixture);
    expect(page.draft().landing).toBeNull();
    expect(page.assigned(a)).toBe(false);
    button(root, 'Discard').click();
    await settle(fixture);
    expect(page.draft()).toEqual(saved);
    expect(api.save).not.toHaveBeenCalled();
  });
  it('retains failed catalogue drafts and does not assign an unreadable asset', async () => {
    const { root, page, fixture } = await open();
    factory.loadMachine.mockReturnValueOnce(throwError(() => new Error('Source denied')));
    checkbox(root, 'Lathe').click();
    await vi.waitFor(() => expect(page.error()).toBe('Source denied'));
    await settle(fixture);
    expect(page.assigned(b)).toBe(false);
    expect(page.draft()).toEqual(saved);
    expect(page.busy()).toBe(false);
    expect(api.save).not.toHaveBeenCalled();
  });
  it('updates dashboard and landing controls without broadening selections, then discards the exact baseline', async () => {
    const { root, page, fixture } = await open();
    checkbox(root, 'Details').click();
    await settle(fixture);
    const landing = select(root, 'Landing dashboard');
    landing.value = a + '|extra';
    landing.dispatchEvent(new Event('change'));
    await settle(fixture);
    expect(page.draft().landing).toEqual({ assetId: a, dashboardId: 'extra' });
    checkbox(root, 'Details').click();
    await settle(fixture);
    expect(page.draft().landing).toBeNull();
    expect(page.dashboardAssigned(a, 'main')).toBe(true);
    button(root, 'Discard').click();
    await settle(fixture);
    expect(page.draft()).toEqual(saved);
    expect(saved.landing?.dashboardId).toBe('main');
  });
  it('binds display rotation and its interval to the current draft and preserves validation on save', async () => {
    const { root, page, fixture } = await open();
    checkbox(root, 'Rotate this asset’s dashboards in display mode').click();
    const interval = root.querySelector<HTMLInputElement>('input[type="number"]')!;
    interval.value = '120';
    interval.dispatchEvent(new Event('input'));
    await settle(fixture);
    expect(page.draft().display).toEqual({ rotate: true, intervalSeconds: 120 });
    interval.value = '10';
    interval.dispatchEvent(new Event('input'));
    await settle(fixture);
    button(root, 'Save assignments').click();
    await settle(fixture);
    expect(root.querySelector('[role="alert"]')?.textContent).toContain('30 and 3600');
    expect(api.save).not.toHaveBeenCalled();
    expect(page.draft().display.intervalSeconds).toBe(10);
  });
  it('protects user switching with Stay and accepts only explicit discard before selecting another profile', async () => {
    const { root, fixture, page } = await open();
    checkbox(root, 'Details').click();
    await settle(fixture);
    const viewer = select(root, 'Viewer');
    viewer.value = 'viewer-2';
    viewer.dispatchEvent(new Event('change'));
    await settle(fixture);
    button(document.querySelector('[role="dialog"]')!, 'Stay').click();
    await vi.waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull());
    await settle(fixture);
    expect(page.selected()).toBe('viewer-1');
    expect(viewer.value).toBe('viewer-1');
    expect(page.dirty()).toBe(true);
    expect(api.load).toHaveBeenCalledTimes(1);
    const pending = page.selectUser('viewer-2');
    await settle(fixture);
    button(document.querySelector('[role="dialog"]')!, 'Leave without saving').click();
    await pending;
    await settle(fixture);
    expect(page.selected()).toBe('viewer-2');
    expect(page.draft()).toEqual(saved);
    expect(page.dirty()).toBe(false);
    expect(api.save).not.toHaveBeenCalled();
  });
  it('blocks leaving and user selection during a pending save and sends the original expected profile', async () => {
    const pending = deferred<ViewerWorkspace>();
    api.save.mockReturnValueOnce(pending.promise);
    const { root, fixture, page } = await open();
    checkbox(root, 'Details').click();
    await settle(fixture);
    button(root, 'Save assignments').click();
    await settle(fixture);
    expect(page.busy()).toBe(true);
    expect(button(root, 'Working…').disabled).toBe(true);
    expect(select(root, 'Viewer').disabled).toBe(true);
    expect(checkbox(root, 'Mill').disabled).toBe(true);
    expect(await page.canLeave()).toBe(false);
    await page.selectUser('viewer-2');
    expect(api.load).toHaveBeenCalledTimes(1);
    expect(api.save).toHaveBeenCalledWith(
      'viewer-1',
      expect.objectContaining({ assets: [{ assetId: a, dashboardIds: ['main', 'extra'] }] }),
      saved,
    );
    const result = parseViewerWorkspace(page.draft())!;
    pending.resolve(result);
    await vi.waitFor(() => expect(page.busy()).toBe(false));
    await settle(fixture);
    expect(page.dirty()).toBe(false);
    expect(notices.success).toHaveBeenCalledWith('Viewer assignments saved.');
    expect(page.draft()).toEqual(result);
  });
  it('retains the full draft after a save conflict and keeps Discard based on the last verified profile', async () => {
    const { root, page, fixture } = await open();
    api.save.mockRejectedValueOnce(new Error('Assignments changed. Reload.'));
    checkbox(root, 'Details').click();
    await settle(fixture);
    await page.save();
    await settle(fixture);
    expect(page.dirty()).toBe(true);
    expect(page.dashboardAssigned(a, 'extra')).toBe(true);
    expect(page.error()).toBe('Assignments changed. Reload.');
    expect(notices.failure).toHaveBeenCalledWith('Assignments changed. Reload.');
    button(root, 'Discard').click();
    await settle(fixture);
    expect(page.draft()).toEqual(saved);
  });
  it('requires explicit confirmation for newly expanded reason access and Cancel performs no write', async () => {
    const { root, page, fixture } = await open();
    checkbox(root, 'Assign downtime reasons').click();
    await settle(fixture);
    button(root, 'Save assignments').click();
    await settle(fixture);
    const dialog = document.querySelector('[role="dialog"]')!;
    expect(dialog.textContent).toContain('viewer1@example.test');
    expect(dialog.textContent).toContain('Mill');
    expect(dialog.textContent).toContain('Asset configuration remains restricted');
    button(dialog, 'Cancel').click();
    await settle(fixture);
    expect(api.save).not.toHaveBeenCalled();
    expect(page.reasonPermission(a)).toBe(true);
    expect(page.dirty()).toBe(true);
    button(root, 'Discard').click();
    await settle(fixture);
    expect(page.reasonPermission(a)).toBe(false);
  });
  it('persists expanded reason access only after confirmation in the fixture and does not reconfirm existing access', async () => {
    const { root, page, fixture } = await open();
    checkbox(root, 'Assign downtime reasons').click();
    await settle(fixture);
    const pending = page.save();
    await settle(fixture);
    button(document.querySelector('[role="dialog"]')!, 'Allow and save').click();
    await pending;
    await settle(fixture);
    expect(api.save).toHaveBeenCalledWith(
      'viewer-1',
      expect.objectContaining({
        assets: [{ assetId: a, dashboardIds: ['main'], canAnnotateDowntime: true }],
      }),
      saved,
    );
    expect(page.dirty()).toBe(false);
    checkbox(root, 'Details').click();
    await settle(fixture);
    await page.save();
    await settle(fixture);
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(api.save).toHaveBeenCalledTimes(2);
  });
  it('refuses an empty dashboard selection and can explicitly save no assigned assets', async () => {
    const { root, page, fixture } = await open();
    checkbox(root, 'Main').click();
    await settle(fixture);
    await page.save();
    await settle(fixture);
    expect(page.error()).toContain('at least one dashboard');
    expect(api.save).not.toHaveBeenCalled();
    checkbox(root, 'Mill').click();
    await settle(fixture);
    await page.save();
    await settle(fixture);
    expect(api.save).toHaveBeenCalledWith(
      'viewer-1',
      expect.objectContaining({ assets: [], landing: null }),
      saved,
    );
    expect(page.hasSavedProfile()).toBe(true);
  });
});
