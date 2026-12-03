import { ApplicationRef, Component, forwardRef, input, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { organizationPath } from '../model/equipment-context';
import { OverviewPage } from './overview';
import { FloorPlanCanvas } from '../floor-plan/floor-plan';
import {
  ThingsBoardEntityData,
  type EntityDataEvent,
  type MachineOverviewValue,
} from '../../core/realtime/thingsboard-entity-data';
import { WorkspaceContext } from '../../core/config/workspace-context';
import { LocationNavigationState } from '../organization/location-navigation-state';
import { AuthSession } from '../../core/auth/auth-session';
import { ApplicationSettingsStore } from '../../core/config/application-settings';
import { OperationNotifications } from '../../shared/ui/operation-snackbar';

// The existing floor editor is a boundary. Overview's real controls, cards, menus,
// saved-view component, native event projection and mode guards run together.
@Component({
  selector: 'factory-floor-plan',
  template: 'Floor plan',
  providers: [{ provide: FloorPlanCanvas, useExisting: forwardRef(() => FloorStub) }],
})
class FloorStub {
  readonly machines = input<readonly MachineOverviewValue[]>([]);
  readonly visibleIds = input<string[]>([]);
  readonly now = input(0);
  readonly readOnly = input(false);
  readonly editing = signal(false);
  readonly cancel = vi.fn(async () => {
    this.editing.set(false);
  });
  readonly canLeave = vi.fn(() => Promise.resolve(true));
}
const now = Date.now();
const rows: MachineOverviewValue[] = [
  {
    id: 'a',
    type: 'MACHINE',
    name: 'M1',
    label: 'Alpha',
    machineState: { value: 'RUNNING', timestamp: now },
    equipmentContext: { site: 'North' },
  },
  {
    id: 'b',
    type: 'MACHINE',
    name: 'M2',
    label: 'Beta',
    machineState: { value: 'FAULT', timestamp: now },
    equipmentContext: { site: 'South' },
  },
  {
    id: 'c',
    type: 'MACHINE',
    name: 'M3',
    label: 'Old state',
    machineState: { value: 'STOPPED', timestamp: now - 300001 },
  },
  {
    id: 'd',
    type: 'MACHINE',
    name: 'Tank',
    label: 'Tank',
    monitoringPurpose: 'measurements',
    equipmentType: 'Tank',
  },
  {
    id: 'e',
    type: 'MACHINE',
    name: 'Other',
    label: 'Other',
    machineState: { value: 'MAINTENANCE', timestamp: now },
  },
  {
    id: 'f',
    type: 'MACHINE',
    name: 'Future',
    label: 'Future',
    machineState: { value: 'IDLE', timestamp: now + 120000 },
  },
];
const preferenceKey = 'factory.shop-floor.tile-size.v1';
describe('Overview monitoring workflow', () => {
  let events: Subject<EntityDataEvent>,
    subscribe: ReturnType<typeof vi.fn>,
    context: { read: ReturnType<typeof vi.fn>; write: ReturnType<typeof vi.fn> };
  let create: ReturnType<typeof signal<boolean>>,
    locations: {
      includes: ReturnType<typeof vi.fn>;
      selected: ReturnType<typeof signal<string>>;
      selectedName: ReturnType<typeof signal<string>>;
      selectedPath: ReturnType<typeof signal<string>>;
      select: ReturnType<typeof vi.fn>;
    };
  beforeEach(() => {
    events = new Subject();
    subscribe = vi.fn().mockReturnValue(events);
    context = { read: vi.fn().mockReturnValue(null), write: vi.fn() };
    create = signal(true);
    locations = {
      includes: vi.fn(() => true),
      selected: signal(''),
      selectedName: signal('All locations'),
      selectedPath: signal('All locations'),
      select: vi.fn(),
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: ThingsBoardEntityData,
          useValue: {
            subscribeMachineOverview: subscribe,
            isMachine: (r: MachineOverviewValue) => r.type === 'MACHINE',
          },
        },
        { provide: WorkspaceContext, useValue: context },
        { provide: LocationNavigationState, useValue: locations },
        {
          provide: AuthSession,
          useValue: { canCreateAssets: () => create(), username: () => 'test-engineer' },
        },
        {
          provide: ApplicationSettingsStore,
          useValue: { settings: signal({ connection: 'test' }) },
        },
        {
          provide: OperationNotifications,
          useValue: { success: vi.fn(), warning: vi.fn(), failure: vi.fn() },
        },
      ],
    });
    TestBed.overrideComponent(OverviewPage, {
      remove: { imports: [FloorPlanCanvas] },
      add: { imports: [FloorStub] },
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
  async function open(snapshot = true) {
    const fixture = TestBed.createComponent(OverviewPage);
    fixture.detectChanges();
    const page = fixture.componentInstance;
    page.now.set(now);
    if (snapshot) {
      events.next({ type: 'connection', state: 'connected' });
      events.next({ type: 'snapshot', machines: structuredClone(rows), total: 6 });
    }
    await settle(fixture);
    return { fixture, page, root: fixture.nativeElement as HTMLElement };
  }
  const button = (root: HTMLElement, name: string) =>
    Array.from(root.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === name || b.getAttribute('aria-label') === name,
    )!;
  const cards = (root: HTMLElement) =>
    Array.from(root.querySelectorAll<HTMLAnchorElement>('a.machine-tile'));
  it('renders exact reported state, freshness and measurement-only cards without implying stale or future state', async () => {
    const { page, root } = await open();
    expect(subscribe).toHaveBeenCalledWith(true);
    expect(cards(root)).toHaveLength(6);
    const old = cards(root).find((a) => a.textContent?.includes('Old state'))!;
    expect(old.getAttribute('data-state')).toBe('');
    expect(old.textContent).toContain('Stopped');
    expect(old.textContent).toContain('Stale data');
    const future = cards(root).find((a) => a.textContent?.includes('Future'))!;
    expect(future.textContent).toContain('Check timestamp');
    expect(future.getAttribute('data-state')).toBe('');
    const tank = cards(root).find((a) => a.textContent?.includes('Tank'))!;
    expect(tank.textContent).toContain('Measurements');
    expect(tank.classList.contains('tile-stale')).toBe(false);
    expect(tank.getAttribute('href')).toBe('/machines/d');
    expect(page.count('RUNNING')).toBe(1);
    expect(page.missingStateCount()).toBe(2);
    expect(page.otherStateCount()).toBe(1);
  });
  it('merges only native machines, retains partial updates and rejects unknown untyped entities', async () => {
    const { page } = await open(false);
    events.next({
      type: 'snapshot',
      machines: [...rows, { id: 'area', type: 'AREA', name: 'Area' }],
      total: 7,
    });
    events.next({
      type: 'update',
      machines: [
        { id: 'a', machineState: { value: 'IDLE', timestamp: now } },
        { id: 'intruder', name: 'Untyped' },
        { id: 'area', type: 'AREA', name: 'Area' },
      ],
    });
    expect(page.floorMachines()).toHaveLength(6);
    expect(page.floorMachines().find((r) => r.id === 'a')?.label).toBe('Alpha');
    expect(page.count('IDLE')).toBe(1);
    expect(page.total()).toBe(7);
    expect(page.floorMachines().some((r) => r.id === 'intruder')).toBe(false);
  });
  it('opens/closes real filter controls, filters state/search and clears visible filter context', async () => {
    const { fixture, page, root } = await open();
    button(root, 'View options and actions').click();
    await settle(fixture);
    button(document.body, 'Filter assets').click();
    await settle(fixture);
    const search = root.querySelector('input[aria-label="Search assets"]') as HTMLInputElement;
    expect(document.activeElement).toBe(root.querySelector('#overview-filters select'));
    search.value = ' Alpha ';
    search.dispatchEvent(new Event('input'));
    await settle(fixture);
    expect(cards(root)).toHaveLength(1);
    expect(root.textContent).toContain('Search: Alpha');
    const state = root.querySelector('#overview-filters select') as HTMLSelectElement;
    state.value = 'FAULT';
    state.dispatchEvent(new Event('change'));
    await settle(fixture);
    expect(cards(root)).toHaveLength(0);
    button(root, 'Clear filters').click();
    await settle(fixture);
    expect(page.focus()).toBe('ALL');
    expect(page.search()).toBe('');
    expect(cards(root)).toHaveLength(6);
    button(root, 'Close filters').click();
    await settle(fixture);
    expect(page.filtersOpen()).toBe(false);
    expect(document.activeElement).toBe(button(root, 'View options and actions'));
  });
  it('preserves location and external-identifier scope when filtering and restores each only explicitly', async () => {
    locations.selected.set('site');
    locations.includes.mockImplementation((id: string) => id === 'a' || id === 'b');
    const { page, root, fixture } = await open();
    expect(cards(root)).toHaveLength(2);
    page.organizationFilter.set({ site: organizationPath(rows[1].equipmentContext, 'site') });
    await settle(fixture);
    expect(cards(root)).toHaveLength(1);
    expect(cards(root)[0].textContent).toContain('Beta');
    page.clearFilters();
    await settle(fixture);
    expect(cards(root)).toHaveLength(2);
    expect(locations.select).not.toHaveBeenCalled();
  });
  it('restores existing preferences and validates saved-view filters and tile size without altering schemas', async () => {
    context.read.mockReturnValue({
      mode: 'tiles',
      sort: 'attention',
      search: 'Alpha',
      focus: 'RUNNING',
      organization: { site: organizationPath(rows[0].equipmentContext, 'site') },
    });
    localStorage.setItem(preferenceKey, 'compact');
    const { page, fixture, root } = await open();
    expect(cards(root)).toHaveLength(1);
    expect(root.querySelector('.machine-floor')?.getAttribute('data-size')).toBe('compact');
    page.applySavedView({ search: '', filter: 'invalid', organization: {}, tileSize: 'large' });
    await settle(fixture);
    expect(page.focus()).toBe('ALL');
    expect(localStorage.getItem(preferenceKey)).toBe('large');
    page.setTileSize('invalid');
    expect(page.tileSize()).toBe('large');
    expect(context.write.mock.calls.at(-1)).toEqual([
      'overview',
      { mode: 'tiles', sort: 'attention', search: '', focus: 'ALL', organization: {} },
    ]);
  });
  it('applies existing saved views through the shared component without rewriting stored definitions', async () => {
    const key = 'factory.saved-views.v1:' + JSON.stringify(['test', 'test-engineer', 'overview']);
    const original = JSON.stringify([
      {
        id: 'faults',
        name: 'Faults',
        value: { search: '', filter: 'FAULT', organization: {}, tileSize: 'standard' },
      },
    ]);
    localStorage.setItem(key, original);
    const { fixture, page, root } = await open();
    page.togglePanel('options');
    await settle(fixture);
    const select = root.querySelector('factory-saved-machine-views select') as HTMLSelectElement;
    select.value = 'faults';
    select.dispatchEvent(new Event('change'));
    await settle(fixture);
    expect(page.focus()).toBe('FAULT');
    expect(cards(root)).toHaveLength(1);
    expect(localStorage.getItem(key)).toBe(original);
  });
  it('guards floor-mode changes and operator display when an existing floor draft cannot be cancelled', async () => {
    const { fixture, page } = await open();
    await page.setOverviewMode('layout');
    await settle(fixture);
    const floor = fixture.debugElement.query(By.directive(FloorStub))
      .componentInstance as FloorStub;
    floor.canLeave.mockResolvedValueOnce(false);
    await page.setOverviewMode('tiles');
    expect(page.overviewMode()).toBe('layout');
    floor.editing.set(true);
    floor.cancel.mockImplementationOnce(async () => {});
    await page.enterOperatorMode();
    expect(page.operatorMode()).toBe(false);
    await page.enterOperatorMode();
    await settle(fixture);
    expect(page.operatorMode()).toBe(true);
    expect(floor.readOnly()).toBe(true);
    expect(floor.machines()).toHaveLength(6);
    expect(floor.visibleIds()).toHaveLength(6);
  });
  it('enters/exits operator display through real controls and restores focus without changing native access', async () => {
    const { fixture, page, root } = await open();
    button(root, 'View options and actions').click();
    await settle(fixture);
    const menu = Array.from(document.body.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Fullscreen display',
    )!;
    menu.click();
    await settle(fixture);
    expect(page.operatorMode()).toBe(true);
    expect(root.querySelector('[role="dialog"]')?.getAttribute('aria-modal')).toBe('true');
    expect(document.activeElement).toBe(button(root, 'Exit display'));
    expect(root.querySelector('a[href="/machines/new"]')).toBeNull();
    button(root, 'Exit display').click();
    await settle(fixture);
    expect(page.operatorMode()).toBe(false);
    expect(document.activeElement).toBe(button(root, 'View options and actions'));
  });
  it('offers asset creation only for allowed empty scopes and keeps unavailable data distinct from empty results', async () => {
    const { fixture, page, root } = await open(false);
    expect(root.textContent).toContain('Loading assets');
    events.next({ type: 'connection', state: 'connected' });
    events.next({ type: 'snapshot', machines: [] });
    await settle(fixture);
    expect(root.querySelector('a[href="/machines/new"]')).toBeTruthy();
    create.set(false);
    page.now.set(now + 1);
    await settle(fixture);
    expect(root.querySelector('a[href="/machines/new"]')).toBeNull();
    events.next({ type: 'connection', state: 'unavailable', message: 'Access unavailable' });
    await settle(fixture);
    expect(root.textContent).toContain('Asset data unavailable');
    expect(root.textContent).not.toContain('No assets found');
  });
  it('retains last-known cards on connection failure and disposes/replaces subscriptions on retry and destroy', async () => {
    const { page, fixture, root } = await open();
    events.next({ type: 'connection', state: 'unavailable', message: 'Temporary failure' });
    await settle(fixture);
    expect(cards(root)).toHaveLength(6);
    expect(root.querySelector('[role="alert"]')?.textContent).toContain('Temporary failure');
    const next = new Subject<EntityDataEvent>();
    subscribe.mockReturnValueOnce(next);
    page.retry();
    expect(events.observed).toBe(false);
    expect(next.observed).toBe(true);
    next.next({ type: 'snapshot', machines: rows.slice(0, 1) });
    await settle(fixture);
    expect(page.floorMachines()).toHaveLength(1);
    fixture.destroy();
    expect(next.observed).toBe(false);
  });
  it('expires presentation freshness without changing the reported state or snapshot records', async () => {
    const { page, fixture, root } = await open();
    const before = structuredClone(page.floorMachines());
    page.now.set(now + 180001);
    await settle(fixture);
    expect(page.count('RUNNING')).toBe(0);
    expect(cards(root).find((a) => a.textContent?.includes('Alpha'))?.textContent).toContain(
      'Running',
    );
    expect(page.floorMachines()).toEqual(before);
    expect(page.stateLabel(rows[0])).toBe('Running');
  });
  it('presents a native zero KPI and legacy activity without deriving industrial state', async () => {
    const { page, fixture, root } = await open();
    const report = {
      schemaVersion: 1,
      periodId: new Date(now).toISOString().slice(0, 10),
      timezone: 'UTC',
      periodStart: now - 3600000,
      periodEnd: now,
      calculatedAt: now,
      scheduledSeconds: 3600,
      uptimeSeconds: 0,
      downtimeSeconds: 3600,
      unknownSeconds: 0,
      pendingSeconds: 0,
      status: 'COMPLETE',
      availabilityValid: true,
      availabilityPercent: 0,
    };
    events.next({
      type: 'update',
      machines: [
        { id: 'a', availabilitySummary: { value: JSON.stringify(report), timestamp: now } },
      ],
    });
    await settle(fixture);
    expect(
      cards(root)
        .find((a) => a.textContent?.includes('Alpha'))
        ?.getAttribute('aria-label'),
    ).toContain('0.0%');
    events.next({
      type: 'snapshot',
      machines: [
        {
          id: 'legacy',
          type: 'MACHINE',
          name: 'Legacy',
          machineActive: { value: 'true', timestamp: now },
        },
      ],
    });
    await settle(fixture);
    expect(cards(root)[0].textContent).toContain('Active');
    expect(cards(root)[0].getAttribute('data-state')).toBe('');
    expect(page.otherStateCount()).toBe(1);
  });
  it('keeps options and filters exclusive and restores focus on Escape', async () => {
    const { page, root, fixture } = await open();
    page.togglePanel('options');
    await settle(fixture);
    const size = root.querySelector('#overview-options select') as HTMLSelectElement;
    expect(size).toBeTruthy();
    expect(page.optionsOpen()).toBe(true);
    button(root, 'View options and actions').click();
    await settle(fixture);
    button(document.body, 'Filter assets').click();
    await settle(fixture);
    expect(page.optionsOpen()).toBe(false);
    expect(page.filtersOpen()).toBe(true);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await settle(fixture);
    expect(page.filtersOpen()).toBe(false);
    expect(document.activeElement).toBe(button(root, 'View options and actions'));
  });
  it('wires extracted view options and fullscreen counts to the original preference state', async () => {
    const { page, fixture, root } = await open();
    page.togglePanel('options');
    await settle(fixture);
    const select = async (label: string, value: string) => {
      const field = Array.from(root.querySelectorAll('#overview-options label'))
        .find((l) => l.textContent?.trim().startsWith(label))!
        .querySelector('select')!;
      field.value = value;
      field.dispatchEvent(new Event('change'));
      await settle(fixture);
    };
    await select('Tile size', 'compact');
    expect(page.tileSize()).toBe('compact');
    expect(localStorage.getItem(preferenceKey)).toBe('compact');
    await select('Sort by', 'attention');
    expect(page.sortOrder()).toBe('attention');
    expect(cards(root)[0].textContent).toContain('Beta');
    await page.setOverviewMode('layout');
    await settle(fixture);
    (root.querySelector('.counts-toggle input') as HTMLInputElement).click();
    await settle(fixture);
    expect(page.countsOpen()).toBe(true);
    await page.enterOperatorMode();
    await settle(fixture);
    (root.querySelector('.summary-card[data-state="FAULT"]') as HTMLButtonElement).click();
    await settle(fixture);
    expect(page.focus()).toBe('FAULT');
    const floor = fixture.debugElement.query(By.directive(FloorStub))
      .componentInstance as FloorStub;
    expect(floor.visibleIds()).toEqual(['b']);
    expect(floor.machines()).toHaveLength(6);
  });
  it('switches Tiles/List over one authorized feed, retaining search and keeping the list read-only', async () => {
    const { fixture, page, root } = await open();
    button(root, 'View options and actions').click();
    await settle(fixture);
    button(document.body, 'List').click();
    await settle(fixture);
    expect(root.querySelectorAll('.machine-row-link')).toHaveLength(6);
    expect(root.querySelector('.machine-row-link')?.getAttribute('href')).toBe('/machines/a');
    expect(root.querySelector('.machine-actions-trigger')).toBeNull();
    expect(subscribe).toHaveBeenCalledOnce();
    const search = root.querySelector('input[aria-label="Search assets"]') as HTMLInputElement;
    search.value = 'Alpha';
    search.dispatchEvent(new Event('input'));
    await settle(fixture);
    expect(root.querySelectorAll('.machine-row-link')).toHaveLength(1);
    await page.setOverviewMode('tiles');
    await settle(fixture);
    expect(cards(root)).toHaveLength(1);
    expect(page.search()).toBe('Alpha');
    expect(subscribe).toHaveBeenCalledOnce();
  });
});
