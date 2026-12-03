import { ApplicationRef } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { MachineReplay } from './machine-replay';
import { QudtCatalog } from '../../shared/qudt/qudt-catalog';
import type { TimelineMeasurementLane } from './synchronized-timeline-chart';
const start = Date.parse('2026-11-10T10:00:00Z'),
  end = start + 10000;
const lanes: TimelineMeasurementLane[] = [
  {
    signal: { id: 'power', name: 'Power', key: 'power', dataType: 'number', decimals: 1 },
    samples: [
      { timestamp: start + 1000, value: 0 },
      { timestamp: start + 2000, value: 12.34 },
      { timestamp: start + 5000, value: 15 },
    ],
    loading: false,
    limited: false,
    error: '',
  },
];
describe('Machine Replay controls and lifecycle', () => {
  let fixtures: ComponentFixture<MachineReplay>[];
  beforeEach(() => {
    fixtures = [];
    TestBed.configureTestingModule({
      providers: [{ provide: QudtCatalog, useValue: { symbol: () => 'kW' } }],
    });
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  });
  afterEach(() => {
    fixtures.forEach((f) => f.destroy());
    vi.useRealTimers();
    vi.restoreAllMocks();
  });
  async function open() {
    const fixture = TestBed.createComponent(MachineReplay);
    fixtures.push(fixture);
    fixture.componentRef.setInput('start', start);
    fixture.componentRef.setInput('end', end);
    fixture.componentRef.setInput('historyStart', start);
    fixture.componentRef.setInput('historyEnd', end);
    fixture.componentRef.setInput('timezone', 'UTC');
    fixture.componentRef.setInput('lanes', structuredClone(lanes));
    fixture.componentRef.setInput('states', [
      { timestamp: start, state: 'RUNNING' },
      { timestamp: start + 3000, state: 'STOPPED' },
    ]);
    fixture.componentRef.setInput('alarms', [start + 4000, start + 4000]);
    fixture.detectChanges();
    await TestBed.inject(ApplicationRef).whenStable();
    fixture.detectChanges();
    return { fixture, page: fixture.componentInstance, root: fixture.nativeElement as HTMLElement };
  }
  const button = (root: HTMLElement, name: string) =>
    Array.from(root.querySelectorAll('button')).find((b) => b.getAttribute('aria-label') === name)!;
  it('renders recorded samples only, preserving zero, precision, units, source time and native state', async () => {
    const { page, fixture, root } = await open();
    const original = structuredClone(lanes);
    expect(root.textContent).toContain('No data');
    page.seek(start + 1000);
    fixture.detectChanges();
    expect(page.readings()[0]).toMatchObject({
      value: '0.0',
      unit: 'kW',
      timestamp: start + 1000,
      status: '',
    });
    page.seek(start + 2500);
    fixture.detectChanges();
    expect(page.readings()[0].value).toBe('12.3');
    expect(page.state()).toBe('RUNNING');
    page.seek(start + 6000);
    fixture.detectChanges();
    expect(page.readings()[0].status).toBe('No data');
    expect(page.state()).toBe('STOPPED');
    expect(lanes).toEqual(original);
  });
  it('navigates recorded state/alarm events and clamps scrubbing to the existing bounds', async () => {
    const { page, fixture, root } = await open();
    button(root, 'Next recorded event').click();
    fixture.detectChanges();
    expect(page.at()).toBe(start + 3000);
    button(root, 'Next recorded event').click();
    fixture.detectChanges();
    expect(page.at()).toBe(start + 4000);
    expect(button(root, 'Next recorded event').disabled).toBe(true);
    button(root, 'Previous recorded event').click();
    expect(page.at()).toBe(start + 3000);
    const cursor = vi.fn();
    page.cursor.subscribe(cursor);
    const scrub = root.querySelector('input[type="range"]') as HTMLInputElement;
    scrub.value = String(start + 2000);
    scrub.dispatchEvent(new Event('input'));
    expect(page.at()).toBe(start + 2000);
    page.seek(end + 5000);
    expect(page.at()).toBe(end);
    page.seek(Number.NaN);
    expect(page.at()).toBe(end);
    page.seek(start - 5000);
    expect(page.at()).toBe(start);
    expect(cursor).toHaveBeenCalledWith(start);
  });
  it('plays using elapsed monotonic time at selected speed, pauses and restarts at the end', async () => {
    const { page, fixture, root } = await open();
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'performance'] });
    button(root, 'Play replay').click();
    vi.advanceTimersByTime(100);
    fixture.detectChanges();
    expect(page.at()).toBe(start + 1000);
    expect(page.playing()).toBe(true);
    button(root, 'Pause replay').click();
    const paused = page.at();
    vi.advanceTimersByTime(500);
    expect(page.at()).toBe(paused);
    const speed = root.querySelector('select')!;
    speed.value = Array.from(speed.options).find((o) => o.textContent?.trim() === '60×')!.value;
    speed.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(page.speed()).toBe(60);
    page.setSpeed(5);
    expect(page.speed()).toBe(60);
    page.toggle();
    vi.advanceTimersByTime(200);
    expect(page.at()).toBe(end);
    expect(page.playing()).toBe(false);
    page.toggle();
    expect(page.at()).toBe(start);
    expect(page.playing()).toBe(true);
  });
  it('pauses on loading, hidden documents and destruction without emitting later cursor ticks', async () => {
    const { page, fixture, root } = await open();
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'performance'] });
    page.toggle();
    fixture.componentRef.setInput('loading', true);
    fixture.detectChanges();
    expect(page.playing()).toBe(false);
    expect(button(root, 'Play replay').disabled).toBe(true);
    page.toggle();
    expect(page.playing()).toBe(false);
    fixture.componentRef.setInput('loading', false);
    fixture.detectChanges();
    page.toggle();
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(page.playing()).toBe(false);
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
    page.toggle();
    const cursor = vi.fn();
    page.cursor.subscribe(cursor);
    fixture.destroy();
    vi.advanceTimersByTime(1000);
    expect(cursor).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });
  it('pauses a long suspended frame rather than jumping across unobserved history', async () => {
    const { page } = await open();
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    const clock = vi.spyOn(performance, 'now').mockReturnValue(0);
    page.toggle();
    clock.mockReturnValue(2000);
    vi.advanceTimersByTime(100);
    expect(page.playing()).toBe(false);
    expect(page.at()).toBe(start);
  });
  it('keeps unavailable readings distinct and closes after stopping playback', async () => {
    const { page, fixture, root } = await open();
    fixture.componentRef.setInput('stateError', 'Denied');
    fixture.componentRef.setInput('lanes', [{ ...lanes[0], error: 'Denied' }]);
    fixture.detectChanges();
    expect(root.querySelector('.readings')?.textContent).toContain('Unavailable');
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'performance'] });
    page.toggle();
    const closed = vi.fn();
    page.closed.subscribe(closed);
    button(root, 'Close Machine Replay').click();
    expect(page.playing()).toBe(false);
    expect(closed).toHaveBeenCalledOnce();
  });
});
