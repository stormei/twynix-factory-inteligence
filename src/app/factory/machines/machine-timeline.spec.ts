import { ApplicationRef, Component, forwardRef, input, output } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { MatDialog } from '@angular/material/dialog';
import { Subject, of, throwError } from 'rxjs';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { MachineTimeline } from './machine-timeline';
import { MachineReplay } from './machine-replay';
import {
  SynchronizedTimelineChart,
  type TimelineMeasurementLane,
} from './synchronized-timeline-chart';
import { ThingsBoardFactoryApi } from '../../core/api/thingsboard-factory-api';
import { MachineAlarmsApi } from '../../core/api/machine-alarms';
import { ThingsBoardRealtime } from '../../core/realtime/thingsboard-realtime';
import { WorkspaceContext } from '../../core/config/workspace-context';
import { OperationNotifications } from '../../shared/ui/operation-snackbar';
import { QudtCatalog } from '../../shared/qudt/qudt-catalog';
import type { FactoryAsset } from '../model/factory-model';
import type { MachineAlarm } from '../model/machine-alarms';

// Replace only ECharts' renderer. The actual controls, reads, live transport and Replay run together.
@Component({
  selector: 'factory-synchronized-timeline-chart',
  template: 'Chart',
  providers: [{ provide: SynchronizedTimelineChart, useExisting: forwardRef(() => ChartStub) }],
})
class ChartStub {
  readonly diagnostic = input(false);
  readonly eventTime = input(0);
  readonly replayTime = input<number | null>(null);
  readonly replaySeek = output<number>();
  readonly rangeChanged = output<{ start: number; end: number }>();
  readonly showAlarms = input(false);
  readonly alarms = input<MachineAlarm[]>([]);
  readonly alarmLoading = input(false);
  readonly alarmError = input('');
  readonly alarmSelected = output<MachineAlarm>();
  readonly states = input<unknown[]>([]);
  readonly stateLoading = input(false);
  readonly stateError = input('');
  readonly lanes = input<TimelineMeasurementLane[]>([]);
  readonly schedule = input<unknown[]>([]);
  readonly hasCalendar = input(false);
  readonly start = input(0);
  readonly end = input(0);
  readonly timezone = input('UTC');
  readonly zoomIn = vi.fn();
  readonly zoomOut = vi.fn();
  readonly resetZoom = vi.fn();
  readonly focusInterval = vi.fn();
  readonly visibleRange = vi.fn(() => ({ start: this.start(), end: this.end() }));
}
const asset = '11111111-1111-4111-8111-111111111111';
const end = Date.parse('2026-11-10T12:00:00Z'),
  start = end - 3600000;
const machine: FactoryAsset = {
  id: asset,
  name: 'M10',
  type: 'MACHINE',
  model: {
    schemaVersion: 1,
    identity: {},
    telemetry: [
      {
        id: 'power',
        key: 'rawPower',
        entityId: '22222222-2222-4222-8222-222222222222',
        name: 'Power',
        dataType: 'number',
        decimals: 1,
      },
      { id: 'temperature', key: 'temperature', name: 'Temperature', dataType: 'number' },
      { id: 'speed', key: 'speed', name: 'Speed', dataType: 'integer' },
      { id: 'load', key: 'load', name: 'Load', dataType: 'number' },
      { id: 'state', key: 'machineState', name: 'State', dataType: 'string' },
    ],
    capabilities: { stateMonitoring: { enabled: true, signal: 'state' } },
    presentation: { dashboards: [] },
  },
};
const points = [
  { timestamp: start + 1000, value: 1 },
  { timestamp: start + 2000, value: 2 },
  { timestamp: start + 3000, value: 3 },
];
describe('Trends investigation workflow', () => {
  let api: {
    loadMachineStateHistory: ReturnType<typeof vi.fn>;
    loadMeasurementHistory: ReturnType<typeof vi.fn>;
    resolveTelemetryEntity: ReturnType<typeof vi.fn>;
  };
  let alarmApi: { load: ReturnType<typeof vi.fn> },
    live: Subject<unknown>,
    subscribe: ReturnType<typeof vi.fn>,
    preferences: { read: ReturnType<typeof vi.fn>; write: ReturnType<typeof vi.fn> },
    dialog: ReturnType<typeof vi.fn>,
    notices: {
      success: ReturnType<typeof vi.fn>;
      failure: ReturnType<typeof vi.fn>;
      warning: ReturnType<typeof vi.fn>;
    };
  beforeEach(() => {
    api = {
      loadMachineStateHistory: vi.fn().mockReturnValue(
        of({
          samples: [
            { timestamp: start, state: 'RUNNING' },
            { timestamp: start + 30000, state: 'STOPPED' },
          ],
          limited: false,
        }),
      ),
      loadMeasurementHistory: vi.fn().mockReturnValue(of({ samples: points, limited: false })),
      resolveTelemetryEntity: vi.fn((definition) =>
        of({
          id: definition.entityId ?? asset,
          entityType: definition.entityId ? 'DEVICE' : 'ASSET',
        }),
      ),
    };
    alarmApi = { load: vi.fn().mockResolvedValue({ data: [], hasNext: false, totalElements: 0 }) };
    live = new Subject();
    subscribe = vi.fn().mockReturnValue(live);
    preferences = {
      read: vi.fn().mockReturnValue({ selected: ['power'], minutes: 60, alarms: false }),
      write: vi.fn(),
    };
    dialog = vi.fn().mockReturnValue({ afterClosed: () => of(undefined) });
    notices = { success: vi.fn(), failure: vi.fn(), warning: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        { provide: ThingsBoardFactoryApi, useValue: api },
        { provide: MachineAlarmsApi, useValue: alarmApi },
        { provide: ThingsBoardRealtime, useValue: { subscribe } },
        { provide: WorkspaceContext, useValue: preferences },
        { provide: MatDialog, useValue: { open: dialog } },
        { provide: QudtCatalog, useValue: { symbol: () => 'kW' } },
        { provide: OperationNotifications, useValue: notices },
      ],
    });
    TestBed.overrideComponent(MachineTimeline, {
      remove: { imports: [SynchronizedTimelineChart] },
      add: { imports: [ChartStub] },
    });
  });
  afterEach(() => vi.restoreAllMocks());
  async function settle(f: { detectChanges(): void }) {
    await TestBed.inject(ApplicationRef).whenStable();
    f.detectChanges();
  }
  async function open(diagnostic = true, signals: string[] | null = null) {
    const fixture = TestBed.createComponent(MachineTimeline);
    fixture.componentRef.setInput('machine', structuredClone(machine));
    fixture.componentRef.setInput('diagnostic', diagnostic);
    fixture.componentRef.setInput('initialStart', start);
    fixture.componentRef.setInput('initialEnd', end);
    fixture.componentRef.setInput('initialSignals', signals);
    fixture.detectChanges();
    await settle(fixture);
    const chart = fixture.debugElement.query(By.directive(ChartStub))
      .componentInstance as ChartStub;
    return { fixture, chart, root: fixture.nativeElement as HTMLElement };
  }
  const button = (root: HTMLElement, name: string) =>
    Array.from(root.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === name || b.getAttribute('aria-label') === name,
    )!;
  it('loads only allowed registered numeric selections and bounded native state/history independently', async () => {
    const { chart } = await open(true, [
      'power',
      'missing',
      'power',
      'state',
      'temperature',
      'speed',
      'load',
    ]);
    expect(chart.lanes().map((l) => l.signal.id)).toEqual(['power', 'temperature', 'speed']);
    expect(api.loadMeasurementHistory).toHaveBeenCalledTimes(3);
    expect(api.loadMachineStateHistory.mock.calls[0]).toEqual([machine, start, end]);
    expect(api.loadMeasurementHistory.mock.calls[0]).toEqual([
      machine.model.telemetry[0],
      asset,
      start,
      end,
    ]);
    expect(alarmApi.load.mock.calls[0].slice(0, 6)).toEqual([
      asset,
      'ANY',
      0,
      start,
      end - 1,
      { sort: 'oldest' },
    ]);
  });
  it('preserves picker cancellation and rejects unknown, duplicate or excess sources', async () => {
    const { root, fixture, chart } = await open();
    const reads = api.loadMeasurementHistory.mock.calls.length;
    button(root, 'Measurements · 1').click();
    await settle(fixture);
    expect(api.loadMeasurementHistory).toHaveBeenCalledTimes(reads);
    dialog.mockReturnValue({
      afterClosed: () => of(['missing', 'power', 'power', 'temperature', 'speed', 'load']),
    });
    button(root, 'Measurements · 1').click();
    await settle(fixture);
    expect(chart.lanes().map((l) => l.signal.id)).toEqual(['power', 'temperature', 'speed']);
    expect(preferences.write.mock.calls.at(-1)).toEqual([
      'trends:' + asset,
      { selected: ['power', 'temperature', 'speed'], minutes: 60, alarms: true },
    ]);
  });
  it('routes zoom controls and limits export to the exact frozen chart viewport', async () => {
    const { fixture, root, chart } = await open();
    button(root, 'Zoom trends in').click();
    button(root, 'Zoom trends out').click();
    button(root, 'Reset zoom').click();
    expect(chart.zoomIn).toHaveBeenCalledOnce();
    expect(chart.zoomOut).toHaveBeenCalledOnce();
    expect(chart.resetZoom).toHaveBeenCalledOnce();
    chart.visibleRange.mockReturnValue({ start: start + 1500, end: start + 2500 });
    chart.rangeChanged.emit({ start: start + 1500, end: start + 2500 });
    await settle(fixture);
    let blob!: Blob;
    class ExportURL extends URL {
      static override createObjectURL = vi.fn((b: Blob) => {
        blob = b;
        return 'blob:trends';
      });
      static override revokeObjectURL = vi.fn();
    }
    vi.stubGlobal('URL', ExportURL);
    try {
      const link = root.querySelector(
        'a[aria-label="Export visible samples as CSV"]',
      ) as HTMLAnchorElement;
      link.addEventListener('click', (e) => e.preventDefault());
      link.click();
      expect(link.download).toContain('asset-trends-');
      expect(link.href).toBe('blob:trends');
      const csv = await new Promise<string>((resolve) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result));
        r.readAsText(blob);
      });
      expect(csv).toContain('2');
      expect(csv).toContain(new Date(start + 2000).toISOString());
      expect(csv).not.toContain(new Date(start + 1000).toISOString());
      fixture.destroy();
      expect(ExportURL.revokeObjectURL).toHaveBeenCalledWith('blob:trends');
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it('shows independent denied-source errors and partial-history detail without inventing readings', async () => {
    api.loadMeasurementHistory.mockReturnValue(throwError(() => new Error('Denied')));
    api.loadMachineStateHistory.mockReturnValue(of({ samples: [], limited: true }));
    const { root, chart } = await open();
    expect(root.textContent).toContain('Partial history');
    expect(root.textContent).toContain('Power · History unavailable');
    expect(chart.lanes()[0].samples).toEqual([]);
    const link = root.querySelector('a[aria-label="Export visible samples as CSV"]')!;
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    link.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
  });
  it('validates custom ranges and preserves bounds on invalid input', async () => {
    const { root, fixture, chart } = await open();
    const fields = root.querySelectorAll('input[type="datetime-local"]');
    (fields[0] as HTMLInputElement).value = '2026-11-09T10:00';
    fields[0].dispatchEvent(new Event('input'));
    (fields[1] as HTMLInputElement).value = '2026-11-11T11:00';
    fields[1].dispatchEvent(new Event('input'));
    button(root, 'Apply').click();
    await settle(fixture);
    expect(root.textContent).toContain('up to 24 hours');
    expect(chart.start()).toBe(start);
    expect(chart.end()).toBe(end);
  });
  it('connects grouped sources, updates selected lanes incrementally, pauses and unsubscribes on destruction', async () => {
    const { root, fixture, chart } = await open();
    button(root, 'Follow live').click();
    await settle(fixture);
    expect(subscribe).toHaveBeenCalledOnce();
    expect(api.resolveTelemetryEntity).toHaveBeenCalledTimes(2);
    live.next({ type: 'connection', state: 'connected' });
    const now = Date.now();
    const reads = api.loadMeasurementHistory.mock.calls.length;
    live.next({ type: 'telemetry', signalIds: ['power'], timestamp: now, value: 42 });
    await settle(fixture);
    expect(chart.lanes()[0].samples.at(-1)?.value).toBe(42);
    expect(api.loadMeasurementHistory).toHaveBeenCalledTimes(reads);
    button(root, 'Pause').click();
    await settle(fixture);
    expect(live.observed).toBe(false);
    button(root, 'Follow live').click();
    await settle(fixture);
    fixture.destroy();
    expect(live.observed).toBe(false);
  });
  it('ignores superseded history and reloads bounded history after a live reconnect', async () => {
    const old = new Subject<{ samples: typeof points; limited: boolean }>();
    api.loadMeasurementHistory.mockReturnValueOnce(old);
    const { root, fixture, chart } = await open();
    button(root, 'Refresh timeline');
    button(root, 'Follow live').click();
    await settle(fixture);
    expect(old.observed).toBe(false);
    live.next({ type: 'connection', state: 'connected' });
    const reads = api.loadMeasurementHistory.mock.calls.length;
    live.next({ type: 'connection', state: 'reconnecting' });
    live.next({ type: 'connection', state: 'connected' });
    await settle(fixture);
    expect(api.loadMeasurementHistory.mock.calls.length).toBeGreaterThan(reads);
    old.next({ samples: [{ timestamp: Date.now(), value: 999 }], limited: false });
    expect(chart.lanes()[0].samples.some((p) => p.value === 999)).toBe(false);
  });
  it('coordinates replay cursor, chart seek, zoom pause and close without altering preferences', async () => {
    const { root, fixture, chart } = await open();
    const writes = preferences.write.mock.calls.length;
    button(root, 'Replay').click();
    await settle(fixture);
    const replay = fixture.debugElement.query(By.directive(MachineReplay))
      .componentInstance as MachineReplay;
    replay.seek(start + 2000);
    await settle(fixture);
    expect(chart.replayTime()).toBe(start + 2000);
    chart.replaySeek.emit(start + 1000);
    await settle(fixture);
    expect(replay.at()).toBe(start + 1000);
    chart.rangeChanged.emit({ start: start + 500, end: start + 2500 });
    await settle(fixture);
    expect(replay.playing()).toBe(false);
    button(root, 'Close Machine Replay').click();
    await settle(fixture);
    expect(chart.replayTime()).toBeNull();
    expect(document.activeElement).toBe(button(root, 'Replay'));
    expect(preferences.write).toHaveBeenCalledTimes(writes);
  });
  it('retains non-diagnostic timeline intervals, state filters and shared chart commands', async () => {
    const { root, fixture, chart } = await open(false);
    expect(root.querySelector('[aria-label="Export visible samples as CSV"]')).toBeNull();
    const state = root.querySelector('.interval-controls select') as HTMLSelectElement;
    state.value = 'RUNNING';
    state.dispatchEvent(new Event('change'));
    await settle(fixture);
    expect(root.querySelectorAll('.interval-row').length).toBeGreaterThan(0);
    button(root, 'Zoom timeline in').click();
    expect(chart.zoomIn).toHaveBeenCalledOnce();
  });
  it('keeps recorded alarm details and focus actions read-only in both workspace modes', async () => {
    const alarm: MachineAlarm = {
      id: { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' },
      type: 'High heat',
      severity: 'MAJOR',
      status: 'ACTIVE_UNACK',
      createdTime: start + 2000,
      startTs: start + 1000,
      endTs: 0,
      details: { temperature: 91 },
    };
    alarmApi.load.mockResolvedValue({ data: [alarm], hasNext: false, totalElements: 1 });
    const { root, fixture } = await open();
    expect(root.querySelector('.trend-events')?.textContent).toContain('High heat');
    button(root, 'High heat').click();
    expect(dialog.mock.calls.at(-1)?.[1].data.alarm).toEqual(alarm);
    expect(dialog.mock.calls.at(-1)?.[1].data.alarm).not.toBe(alarm);
    button(root, 'Focus ±5m').click();
    await settle(fixture);
    expect(api.loadMachineStateHistory.mock.calls.at(-1)?.slice(1)).toEqual([
      alarm.createdTime - 300000,
      alarm.createdTime + 300000,
    ]);
    expect(root.querySelector('.event-focus')?.textContent).toContain('High heat');
    fixture.destroy();
    preferences.read.mockReturnValue({ selected: ['power'], minutes: 60, alarms: true });
    const timeline = await open(false);
    expect(timeline.root.querySelector('.alarm-events')?.textContent).toContain(
      'Creation timestamps · Status as last read',
    );
    (timeline.root.querySelector('.alarm-event') as HTMLButtonElement).click();
    expect(dialog.mock.calls.at(-1)?.[1].data.assetId).toBe(asset);
  });
});
