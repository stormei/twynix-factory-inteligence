import { ApplicationRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MachineListPage } from './machine-list';
import { MachineTemplateDialog } from './machine-template-dialog';
import { AuthSession } from '../../core/auth/auth-session';
import { ThingsBoardFactoryApi } from '../../core/api/thingsboard-factory-api';
import { MachineTemplates } from '../../core/api/machine-templates';
import { ApplicationSettingsStore } from '../../core/config/application-settings';
import { WorkspaceContext } from '../../core/config/workspace-context';
import { WorkflowReturn } from '../../core/layout/workflow-return';
import {
  ThingsBoardEntityData,
  type EntityDataEvent,
  type MachineOverviewValue,
} from '../../core/realtime/thingsboard-entity-data';
import { LocationNavigationState } from '../organization/location-navigation-state';
import { AssetLocationActions } from '../organization/asset-location-actions';
import { organizationPath } from '../model/equipment-context';
import { OperationNotifications } from '../../shared/ui/operation-snackbar';

const now = Date.now();
const rows: MachineOverviewValue[] = [
  {
    id: 'a',
    type: 'MACHINE',
    name: 'CNC10',
    label: 'Alpha 10',
    machineState: { value: 'RUNNING', timestamp: now },
    equipmentContext: { site: 'North' },
  },
  {
    id: 'b',
    type: 'MACHINE',
    name: 'CNC2',
    label: 'Alpha 2',
    machineState: { value: 'FAULT', timestamp: now },
    equipmentContext: { site: 'South' },
  },
  {
    id: 'c',
    type: 'MACHINE',
    name: 'Old',
    machineState: { value: 'STOPPED', timestamp: now - 180001 },
  },
  {
    id: 'd',
    type: 'MACHINE',
    name: 'Tank',
    monitoringPurpose: 'measurements',
    equipmentType: 'Tank',
  },
  { id: 'e', type: 'MACHINE', name: 'Unknown', machineState: { value: 'CUSTOM', timestamp: now } },
  {
    id: 'f',
    type: 'MACHINE',
    name: 'Future',
    machineState: { value: 'IDLE', timestamp: now + 60001 },
  },
  { id: 'g', type: 'MACHINE', name: 'Legacy', machineActive: { value: 'true', timestamp: now } },
];

describe('Assets directory workflow', () => {
  const context = { read: vi.fn(), write: vi.fn() };
  let events: Subject<EntityDataEvent>;
  let subscribe: ReturnType<typeof vi.fn>,
    canEdit: ReturnType<typeof vi.fn>,
    remove: ReturnType<typeof vi.fn>;
  let create: ReturnType<typeof signal<boolean>>,
    engineer: ReturnType<typeof signal<boolean>>,
    admin: ReturnType<typeof signal<boolean>>,
    canDelete: ReturnType<typeof signal<boolean>>;
  let locations: {
    includes: ReturnType<typeof vi.fn>;
    selected: ReturnType<typeof signal<string>>;
  };
  let moves: { move: ReturnType<typeof vi.fn> },
    notifications: {
      success: ReturnType<typeof vi.fn>;
      failure: ReturnType<typeof vi.fn>;
      warning: ReturnType<typeof vi.fn>;
    };
  let templates: { export: ReturnType<typeof vi.fn> };
  beforeEach(() => {
    context.read.mockReturnValue(null);
    context.write.mockClear();
    events = new Subject();
    subscribe = vi.fn().mockReturnValue(events);
    canEdit = vi.fn().mockResolvedValue(true);
    remove = vi.fn();
    create = signal(true);
    engineer = signal(true);
    admin = signal(true);
    canDelete = signal(true);
    locations = { includes: vi.fn(() => true), selected: signal('') };
    moves = { move: vi.fn() };
    notifications = { success: vi.fn(), failure: vi.fn(), warning: vi.fn() };
    templates = { export: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        { provide: WorkspaceContext, useValue: context },
        provideRouter([]),
        {
          provide: ThingsBoardEntityData,
          useValue: {
            subscribeMachineOverview: subscribe,
            isMachine: (r: MachineOverviewValue) => r.type === 'MACHINE',
          },
        },
        { provide: ThingsBoardFactoryApi, useValue: { deleteMachine: remove } },
        { provide: MachineTemplates, useValue: templates },
        {
          provide: AuthSession,
          useValue: {
            canCreateAssets: create,
            canEngineerAssets: engineer,
            canConfigure: admin,
            canDeleteAssets: canDelete,
            canEditAsset: canEdit,
            username: () => 'test-engineer',
          },
        },
        { provide: LocationNavigationState, useValue: locations },
        { provide: AssetLocationActions, useValue: moves },
        {
          provide: ApplicationSettingsStore,
          useValue: { settings: signal({ connection: 'test' }) },
        },
        { provide: OperationNotifications, useValue: notifications },
        { provide: WorkflowReturn, useValue: { editorQuery: () => ({ returnTo: '/machines' }) } },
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
  async function open(snapshot = true, embedded = false) {
    const fixture = TestBed.createComponent(MachineListPage);
    fixture.componentRef.setInput('embedded', embedded);
    fixture.detectChanges();
    fixture.componentInstance['now'].set(now);
    if (snapshot) {
      events.next({ type: 'connection', state: 'connected' });
      events.next({ type: 'snapshot', machines: structuredClone(rows) });
    }
    await settle(fixture);
    return { fixture, page: fixture.componentInstance, root: fixture.nativeElement as HTMLElement };
  }
  const button = (root: ParentNode, name: string) =>
    Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.trim() === name || b.getAttribute('aria-label') === name,
    )!;
  const links = (root: HTMLElement) =>
    Array.from(root.querySelectorAll<HTMLAnchorElement>('.machine-row-link'));
  const row = (root: HTMLElement, name: string) =>
    Array.from(root.querySelectorAll<HTMLElement>('.machine-row')).find((r) =>
      r.textContent?.includes(name),
    )!;
  async function select(root: HTMLElement, value: string, f: { detectChanges(): void }) {
    const field = root.querySelector('.state-filter select') as HTMLSelectElement;
    field.value = value;
    field.dispatchEvent(new Event('change'));
    await settle(f);
  }
  async function menu(root: HTMLElement, name: string, f: { detectChanges(): void }) {
    button(root, `Actions for ${name}`).click();
    await settle(f);
    return document.querySelector<HTMLElement>('[role="menu"]')!;
  }

  it('renders native state and exact source times separately from freshness and measurement-only assets', async () => {
    const { root } = await open();
    expect(subscribe).toHaveBeenCalledWith();
    expect(links(root)).toHaveLength(7);
    expect(row(root, 'Old').textContent).toContain('STOPPED');
    expect(row(root, 'Old').textContent).toContain('Stale data');
    expect(row(root, 'Future').textContent).toContain('Check timestamp');
    expect(row(root, 'Tank').textContent).toContain('Measurements');
    expect(row(root, 'Tank').textContent).not.toContain('No timestamp');
    expect(row(root, 'Legacy').textContent).toContain('No state signal');
    expect(row(root, 'Legacy').textContent).toContain('No timestamp');
    expect(row(root, 'Alpha 10').querySelector('time')?.getAttribute('title')).toBeTruthy();
    expect(links(root)[0].textContent).toContain('Alpha 2');
    expect(
      links(root)
        .find((a) => a.textContent?.includes('Alpha 10'))
        ?.getAttribute('href'),
    ).toBe('/machines/a');
  });
  it('replaces snapshots and merges only known untyped updates without losing native identity', async () => {
    const { page, fixture, root } = await open();
    events.next({
      type: 'update',
      machines: [
        { id: 'a', machineState: { value: 'IDLE', timestamp: now } },
        { id: 'intruder', name: 'Unknown entity' },
        { id: 'area', type: 'AREA', name: 'Area' },
      ],
    });
    await settle(fixture);
    expect(links(root)).toHaveLength(7);
    expect(row(root, 'Alpha 10').textContent).toContain('IDLE');
    expect(page['machines']().find((r) => r.id === 'a')?.name).toBe('CNC10');
    events.next({ type: 'snapshot', machines: [rows[3], { id: 'area', type: 'AREA' }] });
    await settle(fixture);
    expect(links(root)).toHaveLength(1);
    expect(links(root)[0].textContent).toContain('Tank');
  });
  it('filters displayed and technical names, state and missing/stale data using real controls', async () => {
    const { root, fixture } = await open();
    const search = root.querySelector('input[aria-label="Search assets"]') as HTMLInputElement;
    search.value = ' cnc10 ';
    search.dispatchEvent(new Event('input'));
    await settle(fixture);
    expect(links(root)).toHaveLength(1);
    expect(root.textContent).toContain('Search: cnc10');
    await select(root, 'FAULT', fixture);
    expect(root.textContent).toContain('No matching assets');
    button(root, 'Clear filters').click();
    await settle(fixture);
    await select(root, 'DATA', fixture);
    expect(links(root)).toHaveLength(3);
    expect(links(root).some((a) => a.textContent?.includes('Tank'))).toBe(false);
    await select(root, 'No state signal', fixture);
    expect(links(root)).toHaveLength(2);
  });
  it('retains location scope when clearing search/organization and distinguishes an empty location', async () => {
    locations.selected.set('site');
    locations.includes.mockImplementation((id: string) => id === 'a' || id === 'b');
    const { page, root, fixture } = await open();
    page['organizationFilter'].set({ site: organizationPath(rows[0].equipmentContext, 'site') });
    await settle(fixture);
    expect(links(root)).toHaveLength(1);
    button(root, 'Clear filters').click();
    await settle(fixture);
    expect(links(root)).toHaveLength(2);
    expect(locations.selected()).toBe('site');
    locations.includes.mockReturnValue(false);
    page['search'].set('temporary');
    await settle(fixture);
    button(root, 'Clear filters').click();
    await settle(fixture);
    expect(root.textContent).toContain('No assets in this location');
  });
  it('applies existing saved views through Options without rewriting saved definitions', async () => {
    const key = 'factory.saved-views.v1:' + JSON.stringify(['test', 'test-engineer', 'machines']);
    const original = JSON.stringify([
      { id: 'faults', name: 'Faults', value: { search: '', filter: 'FAULT', organization: {} } },
    ]);
    localStorage.setItem(key, original);
    const { page, root, fixture } = await open();
    button(root, 'Options').click();
    await settle(fixture);
    const field = root.querySelector('factory-saved-machine-views select') as HTMLSelectElement;
    field.value = 'faults';
    field.dispatchEvent(new Event('change'));
    await settle(fixture);
    expect(links(root)).toHaveLength(1);
    expect(links(root)[0].textContent).toContain('Alpha 2');
    expect(localStorage.getItem(key)).toBe(original);
    page['applySavedView']({ search: '', filter: 'invalid', organization: {} });
    await settle(fixture);
    expect(links(root)).toHaveLength(7);
    button(root, 'Options').click();
    await settle(fixture);
    expect(root.querySelector('#asset-view-options')?.hasAttribute('hidden')).toBe(true);
  });
  it('changes only row order when toggling name sort and preserves embedded editor destinations', async () => {
    const { root, fixture } = await open(true, true);
    expect(root.querySelector('h2')?.textContent).toBe('Assets');
    expect(links(root)[0].getAttribute('href')).toBe('/machines/b/edit?returnTo=%2Fmachines');
    expect(links(root)[0].title).toContain('Configure asset');
    button(root, 'Sort assets by name Z to A').click();
    await settle(fixture);
    expect(links(root)[0].textContent).toContain('Unknown');
    button(root, 'Sort assets by name A to Z').click();
    await settle(fixture);
    expect(links(root)[0].textContent).toContain('Alpha 2');
  });
  it('keeps unavailable loading distinct from confirmed empty inventory and creation grants', async () => {
    const { root, fixture } = await open(false);
    expect(root.textContent).toContain('Loading assets');
    events.next({ type: 'connection', state: 'unavailable', message: 'Native access unavailable' });
    await settle(fixture);
    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      'Native access unavailable',
    );
    expect(root.textContent).not.toContain('No assets found');
    events.next({ type: 'snapshot', machines: [] });
    await settle(fixture);
    expect(root.textContent).toContain('No assets found');
    expect(root.querySelector('a[href^="/machines/new"]')).toBeTruthy();
    create.set(false);
    await settle(fixture);
    expect(root.querySelector('a[href^="/machines/new"]')).toBeNull();
  });
  it('retains last received rows during failure and disposes replaced feeds and freshness clocks', async () => {
    const { root, fixture, page } = await open();
    events.next({ type: 'connection', state: 'unavailable', message: 'Disconnected' });
    await settle(fixture);
    expect(links(root)).toHaveLength(7);
    expect(root.textContent).toContain('Showing last received values');
    const replacement = new Subject<EntityDataEvent>();
    subscribe.mockReturnValueOnce(replacement);
    button(root, 'Retry').click();
    await settle(fixture);
    expect(events.observed).toBe(false);
    expect(replacement.observed).toBe(true);
    const before = structuredClone(page['machines']());
    page['now'].set(now + 180001);
    await settle(fixture);
    expect(row(root, 'Alpha 10').textContent).toContain('Stale data');
    expect(row(root, 'Alpha 10').textContent).toContain('RUNNING');
    expect(page['machines']()).toEqual(before);
    const clear = vi.spyOn(globalThis, 'clearInterval');
    fixture.destroy();
    expect(replacement.observed).toBe(false);
    expect(clear).toHaveBeenCalled();
  });
  it('keeps management read-only and engineer creation separate from app configuration and deletion', async () => {
    create.set(false);
    engineer.set(false);
    admin.set(false);
    canDelete.set(false);
    const { root, fixture } = await open();
    expect(root.querySelector('.machine-actions-trigger')).toBeNull();
    expect(root.querySelector('a[href="/organization"]')).toBeNull();
    expect(root.querySelector('a[href^="/machines/new"]')).toBeNull();
    engineer.set(true);
    create.set(true);
    await settle(fixture);
    const actions = await menu(root, 'Alpha 10', fixture);
    expect(actions.textContent).toContain('Configure asset');
    expect(actions.textContent).toContain('Save as template');
    expect(actions.textContent).not.toContain('Move to location');
    expect(actions.textContent).not.toContain('Delete');
    expect(root.querySelector('a[href="/organization"]')).toBeNull();
  });
  it('waits for per-asset native edit checks and never offers configuration after a denied result', async () => {
    let resolve!: (allowed: boolean) => void;
    canEdit.mockReturnValueOnce(
      new Promise<boolean>((r) => {
        resolve = r;
      }),
    );
    const { root, fixture } = await open();
    button(root, 'Actions for Alpha 10').click();
    fixture.detectChanges();
    expect(document.querySelector('[role="menu"]')?.textContent).toContain(
      'Checking configuration access',
    );
    expect(document.querySelector('[role="menu"]')?.textContent).not.toContain('Configure asset');
    resolve(false);
    await settle(fixture);
    const actions = document.querySelector('[role="menu"]')!;
    expect(actions.textContent).not.toContain('Configure asset');
    expect(actions.textContent).not.toContain('Move to location');
    expect(canEdit).toHaveBeenCalledWith('a');
  });
  it('forwards move and template actions to existing services and preserves dialog data/return navigation', async () => {
    const { root, fixture, page } = await open();
    let actions = await menu(root, 'Alpha 10', fixture);
    button(actions, 'Move to location').click();
    await settle(fixture);
    expect(moves.move).toHaveBeenCalledWith('a');
    const closed = new Subject<{ id: string }>();
    const openDialog = vi
      .spyOn(fixture.debugElement.injector.get(MatDialog), 'open')
      .mockReturnValue({ afterClosed: () => closed } as never);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    actions = await menu(root, 'Alpha 10', fixture);
    button(actions, 'Save as template').click();
    await settle(fixture);
    expect(openDialog).toHaveBeenCalledWith(MachineTemplateDialog, {
      data: { machineId: 'a' },
      width: '720px',
      maxWidth: 'calc(100vw - 32px)',
    });
    closed.next({ id: 'created' });
    expect(navigate).toHaveBeenCalledWith(['/machines', 'created', 'edit']);
    create.set(false);
    page['template']('a');
    expect(openDialog).toHaveBeenCalledTimes(1);
  });
  it('exports only saved template configuration and surfaces export failures without changing rows', async () => {
    const { page } = await open();
    const saved = { schemaVersion: 1, name: 'portable preset' };
    templates.export.mockResolvedValueOnce(saved).mockRejectedValueOnce(new Error('denied'));
    const createUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const before = structuredClone(page['machines']());
    await page['exportTemplate']('a');
    expect(templates.export).toHaveBeenCalledWith('a');
    expect(createUrl).toHaveBeenCalledWith(expect.any(Blob));
    expect(click).toHaveBeenCalled();
    expect(notifications.success).toHaveBeenCalledWith('Asset template exported.');
    await page['exportTemplate']('a');
    expect(notifications.failure).toHaveBeenCalledWith(
      'Could not export the saved asset configuration.',
    );
    expect(page['machines']()).toEqual(before);
  });
  it('opens the real delete confirmation and cancels with no native mutation', async () => {
    const { root, fixture, page } = await open();
    const actions = await menu(root, 'Alpha 10', fixture);
    button(actions, 'Delete').click();
    await settle(fixture);
    const dialog = document.querySelector('[role="dialog"]')!;
    expect(dialog.textContent).toContain('Alpha 10');
    expect(dialog.textContent).toContain('permanently removed');
    expect(button(dialog, 'Cancel').hasAttribute('cdkFocusInitial')).toBe(true);
    expect(dialog.getAttribute('aria-labelledby')).toBe('delete-title');
    button(dialog, 'Cancel').click();
    await settle(fixture);
    expect(page['pendingDelete']()).toBeNull();
    expect(remove).not.toHaveBeenCalled();
    canDelete.set(false);
    page['requestDelete'](rows[0]);
    expect(page['pendingDelete']()).toBeNull();
  });
  it('prevents duplicate deletion and dismissal during saving, then removes only the confirmed asset', async () => {
    const response = new Subject<void>();
    remove.mockReturnValue(response);
    const { root, fixture, page } = await open();
    page['requestDelete'](rows[0]);
    await settle(fixture);
    button(document.querySelector('[role="dialog"]')!, 'Delete asset').click();
    await settle(fixture);
    const dialog = document.querySelector('[role="dialog"]')!;
    expect(button(dialog, 'Deleting…').disabled).toBe(true);
    expect(button(dialog, 'Cancel').disabled).toBe(true);
    page['confirmDelete']();
    page['cancelDelete']();
    expect(remove).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledWith('a');
    expect(page['pendingDelete']()?.id).toBe('a');
    response.next();
    await settle(fixture);
    expect(page['pendingDelete']()).toBeNull();
    expect(links(root)).toHaveLength(6);
    expect(links(root).some((a) => a.textContent?.includes('Alpha 10'))).toBe(false);
    expect(notifications.success).toHaveBeenCalledWith('Alpha 10 deleted.');
  });
  it.each([
    [401, 'Session expired. Sign in again.'],
    [403, 'You do not have permission to delete this asset.'],
    [404, 'This asset no longer exists.'],
    [0, 'Factory data service is unavailable.'],
    [500, 'Could not delete this asset.'],
  ])(
    'retains rows and the retryable confirmation after native delete HTTP %s',
    async (status, message) => {
      const response = new Subject<void>();
      remove.mockReturnValue(response);
      const { root, fixture, page } = await open();
      page['requestDelete'](rows[0]);
      await settle(fixture);
      page['confirmDelete']();
      response.error({ status });
      await settle(fixture);
      expect(links(root)).toHaveLength(7);
      expect(page['pendingDelete']()?.id).toBe('a');
      expect(page['deletingId']()).toBeNull();
      expect(document.querySelector('[role="dialog"] [role="alert"]')?.textContent).toContain(
        message,
      );
      expect(notifications.failure).toHaveBeenCalledWith(message);
      button(document.querySelector('[role="dialog"]')!, 'Cancel').click();
      await settle(fixture);
      expect(page['pendingDelete']()).toBeNull();
    },
  );
  it('Configure is independent of the Monitor location and opens existing asset editors with the exact return target', async () => {
    TestBed.overrideProvider(ActivatedRoute, {
      useValue: { snapshot: { data: { configuration: true } } },
    });
    locations.selected.set('site');
    locations.includes.mockReturnValue(false);
    const { root } = await open();
    expect(root.querySelector('h1')?.textContent).toBe('Configure');
    expect(root.querySelectorAll('.machine-row-link')).toHaveLength(rows.length);
    expect(root.querySelector('.machine-row-link')?.getAttribute('href')).toContain(
      '/edit?returnTo=',
    );
    expect(subscribe).toHaveBeenCalledOnce();
    expect(remove).not.toHaveBeenCalled();
  });
  it('keeps Configure secondary filters behind View while exposing active state and preserving results', async () => {
    TestBed.overrideProvider(ActivatedRoute, {
      useValue: { snapshot: { data: { configuration: true } } },
    });
    const { root, fixture, page } = await open();
    const filter = root.querySelector<HTMLSelectElement>('.state-filter select')!;
    expect(filter.closest('[hidden]')).not.toBeNull();
    const trigger = button(root, 'View');
    trigger.click();
    await settle(fixture);
    expect(filter.closest('[hidden]')).toBeNull();
    filter.value = 'FAULT';
    filter.dispatchEvent(new Event('change', { bubbles: true }));
    await settle(fixture);
    trigger.click();
    await settle(fixture);
    expect(page['selectedState']()).toBe('FAULT');
    expect(root.querySelector('.active-filters')?.textContent).toContain('FAULT');
    button(root, 'Clear filters').click();
    await settle(fixture);
    expect(page['selectedState']()).toBe('ALL');
    expect(remove).not.toHaveBeenCalled();
  });
  it('restores Configure search/state/sort after returning from an editor without storing models or drafts', async () => {
    TestBed.overrideProvider(ActivatedRoute, {
      useValue: { snapshot: { data: { configuration: true } } },
    });
    context.read.mockReturnValue({ search: 'Alpha', state: 'ALL', descending: true });
    const { page, fixture, root } = await open();
    expect(context.read).toHaveBeenCalledWith('configure-directory');
    expect(root.querySelectorAll('.machine-row-link')).toHaveLength(2);
    expect(page['search']()).toBe('Alpha');
    expect(page['sortDescending']()).toBe(true);
    page['search'].set('Tank');
    await settle(fixture);
    expect(context.write).toHaveBeenLastCalledWith('configure-directory', {
      search: 'Tank',
      state: 'ALL',
      descending: true,
    });
    expect(remove).not.toHaveBeenCalled();
  });
});
