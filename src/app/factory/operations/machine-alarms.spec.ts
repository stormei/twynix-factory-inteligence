import { ApplicationRef, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { MatDialog, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { of, Subject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MachineAlarms } from './machine-alarms';
import { AlarmDetailDialog } from './alarm-detail-dialog';
import { MachineAlarmsApi } from '../../core/api/machine-alarms';
import { ThingsBoardEntityData } from '../../core/realtime/thingsboard-entity-data';
import { AuthSession } from '../../core/auth/auth-session';
import { ViewerWorkspaceStore } from '../../core/config/viewer-workspace';
import { OperationNotifications } from '../../shared/ui/operation-snackbar';
import type { MachineAlarm } from '../model/machine-alarms';

const asset = '11111111-1111-4111-8111-111111111111',
  other = '22222222-2222-4222-8222-222222222222';
const alarm: MachineAlarm = {
  id: { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' },
  type: 'High temperature',
  severity: 'MAJOR',
  status: 'ACTIVE_UNACK',
  startTs: 1794182400000,
  endTs: 0,
  createdTime: 1794182400000,
  details: { temperature: 91, message: '<img src=x onerror=alert(1)>' },
};
const result = {
  data: [
    alarm,
    {
      ...alarm,
      id: { id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' },
      type: 'Low pressure',
      status: 'CLEARED_ACK' as const,
    },
  ],
  totalElements: 52,
  hasNext: true,
};
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}
@Component({ template: 'Destination' })
class Destination {}
describe('Alarm list workflow', () => {
  let api: { load: ReturnType<typeof vi.fn>; acknowledge: ReturnType<typeof vi.fn> };
  let directory: ReturnType<typeof vi.fn>,
    dialog: ReturnType<typeof vi.fn>,
    success: ReturnType<typeof vi.fn>,
    failure: ReturnType<typeof vi.fn>;
  let admin: boolean, viewer: boolean, allowed: Set<string>, ready: ReturnType<typeof vi.fn>;
  let harness: RouterTestingHarness;
  beforeEach(() => {
    admin = true;
    viewer = false;
    allowed = new Set([asset, other]);
    ready = vi.fn().mockResolvedValue(undefined);
    api = {
      load: vi.fn().mockResolvedValue(structuredClone(result)),
      acknowledge: vi.fn().mockResolvedValue(undefined),
    };
    directory = vi.fn().mockReturnValue(
      of([
        { id: asset, name: 'M10', label: 'Mill' },
        { id: other, name: 'M11', label: 'Lathe' },
      ]),
    );
    dialog = vi.fn();
    success = vi.fn();
    failure = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'alarms', component: MachineAlarms },
          { path: 'machines/:id', component: Destination },
        ]),
        { provide: MachineAlarmsApi, useValue: api },
        { provide: ThingsBoardEntityData, useValue: { loadMachineDirectory: directory } },
        { provide: AuthSession, useValue: { canConfigure: () => admin, viewerMode: () => viewer } },
        {
          provide: ViewerWorkspaceStore,
          useValue: { ready, allowsAsset: (id: string) => allowed.has(id) },
        },
        { provide: MatDialog, useValue: { open: dialog } },
        { provide: OperationNotifications, useValue: { success, failure } },
      ],
    });
  });
  afterEach(() => vi.restoreAllMocks());
  async function settle() {
    await TestBed.inject(ApplicationRef).whenStable();
    harness?.detectChanges();
  }
  async function open(query = '') {
    harness = await RouterTestingHarness.create();
    const page = await harness.navigateByUrl('/alarms' + query, MachineAlarms);
    await settle();
    return page;
  }
  const root = () => harness.routeNativeElement!;
  function button(label: string) {
    return Array.from(root().querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === label,
    )!;
  }
  async function select(name: string, value: string) {
    const field = root().querySelector(`select[name="${name}"]`) as HTMLSelectElement;
    field.value = value;
    field.dispatchEvent(new Event('change'));
    await settle();
  }
  it('loads native route filters before pagination and renders statuses, totals and action eligibility', async () => {
    const page = await open(`?asset=${other}&status=UNACK&search=temperature&sort=severity&page=2`);
    expect(api.load.mock.calls.at(-1)?.slice(0, 6)).toEqual([
      other,
      'UNACK',
      2,
      undefined,
      undefined,
      { search: 'temperature', sort: 'severity' },
    ]);
    expect(root().textContent).toContain('Active · unacknowledged');
    expect(root().textContent).toContain('Cleared · acknowledged');
    expect(root().textContent).toContain('52 results');
    expect(root().textContent).toContain('Page 3');
    expect(
      Array.from(root().querySelectorAll('button')).filter(
        (b) => b.textContent?.trim() === 'Acknowledge',
      ),
    ).toHaveLength(1);
    expect(page.alarms()).toEqual(result.data);
  });
  it('stages search until submit, trims it, resets pages and clears it through the rendered controls', async () => {
    const page = await open(`?asset=${asset}&page=2`);
    const count = api.load.mock.calls.length;
    const search = root().querySelector('input[name="search"]') as HTMLInputElement;
    search.value = '  pressure  ';
    search.dispatchEvent(new Event('input'));
    await settle();
    expect(api.load).toHaveBeenCalledTimes(count);
    button('Search').click();
    await settle();
    expect(page.appliedSearch).toBe('pressure');
    expect(page.page()).toBe(0);
    expect(TestBed.inject(Router).url).toContain('search=pressure');
    button('Clear search').click();
    await settle();
    expect(page.appliedSearch).toBe('');
    expect(TestBed.inject(Router).url).not.toContain('search=');
  });
  it('applies rendered status/sort, pagination and accessible asset changes', async () => {
    const page = await open();
    await select('status', 'CLEARED');
    await select('sort', 'oldest');
    button('Next').click();
    await settle();
    expect(page.page()).toBe(1);
    expect(api.load.mock.calls.at(-1)?.slice(1, 3)).toEqual(['CLEARED', 1]);
    await select('asset', other);
    expect(page.page()).toBe(0);
    expect(page.selectedId()).toBe(other);
    expect(page.sort).toBe('oldest');
    expect(api.load.mock.calls.at(-1)?.[0]).toBe(other);
  });
  it('fails closed for an inaccessible explicit asset and waits for viewer assignment readiness', async () => {
    viewer = true;
    admin = false;
    allowed = new Set([asset]);
    const gate = deferred<void>();
    ready.mockReturnValue(gate.promise);
    harness = await RouterTestingHarness.create();
    const navigating = harness.navigateByUrl('/alarms?asset=' + other, MachineAlarms);
    await navigating;
    expect(api.load).not.toHaveBeenCalled();
    gate.resolve();
    await settle();
    const page = harness.routeDebugElement!.componentInstance as MachineAlarms;
    expect(page.machines().map((m) => m.id)).toEqual([asset]);
    expect(page.selectedId()).toBe('');
    expect(root().textContent).toContain('requested asset is unavailable');
    expect(api.load).not.toHaveBeenCalled();
  });
  it('hides acknowledgement and blocks its handler for read-only access', async () => {
    admin = false;
    const page = await open();
    expect(button('Acknowledge')).toBeUndefined();
    await page.acknowledge(alarm);
    expect(api.acknowledge).not.toHaveBeenCalled();
  });
  it('opens an immutable detail snapshot and preserves exact investigation and return context', async () => {
    const page = await open(`?asset=${asset}&status=ANY&search=heat&sort=oldest&page=1`);
    (
      root().querySelector('[aria-label="Details for High temperature"]') as HTMLButtonElement
    ).click();
    expect(dialog.mock.calls[0][0]).toBe(AlarmDetailDialog);
    const data = dialog.mock.calls[0][1].data;
    expect(data.assetName).toBe('Mill');
    expect(data.alarm).toEqual(alarm);
    expect(data.alarm).not.toBe(page.alarms()[0]);
    const link = Array.from(root().querySelectorAll('a')).find(
      (a) => a.textContent?.trim() === 'Investigate',
    )!;
    const url = new URL(link.getAttribute('href')!, 'http://localhost');
    expect(url.pathname).toBe('/machines/' + asset);
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      view: 'timeline',
      alarmReturn: 'inbox',
      alarmAsset: asset,
      alarmStatus: 'ANY',
      alarmSearch: 'heat',
      alarmSort: 'oldest',
      alarmPage: '1',
      from: String(alarm.startTs - 300000),
    });
    expect(data.investigation.alarmReturn).toBe('inbox');
    expect(api.acknowledge).not.toHaveBeenCalled();
  });
  it('serializes acknowledgement, refreshes only confirmed success and preserves failure notices', async () => {
    const page = await open();
    const pending = deferred<void>();
    api.acknowledge.mockReturnValueOnce(pending.promise);
    const saving = page.acknowledge(alarm);
    await page.acknowledge(alarm);
    expect(api.acknowledge).toHaveBeenCalledTimes(1);
    expect(page.working()).toBe(true);
    pending.resolve();
    await saving;
    expect(success).toHaveBeenCalledWith('Alarm acknowledged.');
    expect(page.working()).toBe(false);
    api.acknowledge.mockRejectedValueOnce(new Error('Native access denied'));
    const count = api.load.mock.calls.length;
    await page.acknowledge(alarm);
    expect(failure).toHaveBeenCalledWith('Native access denied');
    expect(api.load).toHaveBeenCalledTimes(count);
    expect(page.alarms()).toEqual(result.data);
  });
  it('ignores superseded reads and tears down pending reads when leaving', async () => {
    const page = await open();
    const old = deferred<typeof result>();
    api.load.mockReturnValueOnce(old.promise);
    const reading = page.load();
    const cancelled = vi.fn();
    api.load.mock.calls.at(-1)![6].subscribe(cancelled);
    await page.load();
    expect(cancelled).toHaveBeenCalled();
    old.resolve({ ...result, data: [] });
    await reading;
    expect(page.alarms()).toEqual(result.data);
    const late = deferred<typeof result>();
    api.load.mockReturnValueOnce(late.promise);
    const finishing = page.load();
    await harness.navigateByUrl('/machines/' + asset);
    late.resolve(result);
    await finishing;
    expect(page.alarms()).toEqual([]);
  });
  it('shows loading failures without fabricated results and permits refresh', async () => {
    api.load.mockRejectedValueOnce(new Error('Unavailable'));
    const page = await open();
    expect(root().textContent).toContain('Could not load asset alarms');
    expect(page.readAt()).toBeNull();
    button('Refresh').click();
    await settle();
    expect(page.error()).toBe('');
    expect(page.alarms()).toEqual(result.data);
  });
  it('routes the rendered acknowledgement through the existing guarded coordinator', async () => {
    await open();
    const reads = api.load.mock.calls.length;
    button('Acknowledge').click();
    await settle();
    expect(api.acknowledge).toHaveBeenCalledWith(alarm.id.id);
    expect(api.load.mock.calls.length).toBeGreaterThan(reads);
    expect(success).toHaveBeenCalledWith('Alarm acknowledged.');
  });
  it('restores native filters from same-page route navigation and rejects unavailable scope', async () => {
    const page = await open();
    await TestBed.inject(Router).navigateByUrl(
      '/alarms?asset=' + other + '&status=CLEARED&sort=oldest&search=pressure&page=1',
    );
    await settle();
    expect(page.selectedId()).toBe(other);
    expect(page.status).toBe('CLEARED');
    expect(page.appliedSearch).toBe('pressure');
    expect(page.page()).toBe(1);
    expect(api.load.mock.calls.at(-1)?.slice(0, 6)).toEqual([
      other,
      'CLEARED',
      1,
      undefined,
      undefined,
      { search: 'pressure', sort: 'oldest' },
    ]);
    const count = api.load.mock.calls.length;
    await TestBed.inject(Router).navigateByUrl('/alarms?asset=not-an-asset');
    await settle();
    expect(page.selectedId()).toBe('');
    expect(page.alarms()).toEqual([]);
    expect(page.scopeError()).toContain('unavailable');
    expect(api.load).toHaveBeenCalledTimes(count);
  });
  it('retains embedded range and prefixed route context without a directory read', async () => {
    harness = await RouterTestingHarness.create(
      '/machines/' +
        asset +
        '?view=alarms&alarmAsset=' +
        asset +
        '&alarmStatus=CLEARED&alarmSort=oldest&alarmPage=2',
    );
    const fixture = TestBed.createComponent(MachineAlarms);
    fixture.componentRef.setInput('machineId', asset);
    fixture.componentRef.setInput('machineName', 'Named asset');
    fixture.componentRef.setInput('start', 100);
    fixture.componentRef.setInput('end', 200);
    fixture.detectChanges();
    await settle();
    fixture.detectChanges();
    const page = fixture.componentInstance;
    expect(directory).not.toHaveBeenCalled();
    expect(api.load.mock.calls.at(-1)?.slice(0, 5)).toEqual([asset, 'CLEARED', 2, 100, 200]);
    expect(page.investigation(alarm).alarmReturn).toBe('asset');
    expect(fixture.nativeElement.querySelector('select[name="asset"]')).toBeNull();
    fixture.destroy();
  });
});

describe('Alarm details presentation', () => {
  let close: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    close = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: MAT_DIALOG_DATA,
          useValue: {
            alarm,
            assetId: asset,
            assetName: 'Mill',
            investigation: {
              view: 'timeline',
              from: 100,
              to: 200,
              alarmReturn: 'inbox',
              alarmAsset: asset,
              alarmStatus: 'UNACK',
            },
          },
        },
        { provide: MatDialogRef, useValue: { close } },
      ],
    });
  });
  it('renders escaped native evidence, both investigation links and closes without mutating the alarm', () => {
    const original = structuredClone(alarm);
    const fixture = TestBed.createComponent(AlarmDetailDialog);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.textContent).toContain('High temperature');
    expect(root.textContent).toContain('Active · unacknowledged');
    expect(root.textContent).toContain('<img src=x onerror=alert(1)>');
    expect(root.querySelector('img')).toBeNull();
    const links = Array.from(root.querySelectorAll('a'));
    expect(links).toHaveLength(2);
    for (const [i, view] of ['timeline', 'trends'].entries()) {
      const url = new URL(links[i].getAttribute('href')!, 'http://localhost');
      expect(url.searchParams.get('view')).toBe(view);
      expect(url.searchParams.get('alarmReturn')).toBe('inbox');
    }
    (root.querySelector('[aria-label="Close alarm details"]') as HTMLButtonElement).click();
    expect(close).toHaveBeenCalledOnce();
    expect(alarm).toEqual(original);
  });
  it('retains plain messages and explicit missing-detail fallback', () => {
    TestBed.overrideProvider(MAT_DIALOG_DATA, {
      useValue: {
        alarm: { ...alarm, details: 'Controller reported a warning' },
        assetId: asset,
        assetName: '',
      },
    });
    const fixture = TestBed.createComponent(AlarmDetailDialog);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.reported-message')?.textContent).toBe(
      'Controller reported a warning',
    );
    expect(fixture.nativeElement.querySelector('pre')).toBeNull();
  });
});
