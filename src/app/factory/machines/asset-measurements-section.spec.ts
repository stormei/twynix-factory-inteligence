import { Component, input, output, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AssetMeasurementsSection } from './asset-measurements-section';
import { MeasurementSourcePreview } from './measurement-source-preview';
import { QudtCatalog } from '../../shared/qudt/qudt-catalog';
import type { TelemetryDefinition } from '../model/factory-model';
import type { TelemetrySelection } from '../telemetry/telemetry-source-picker';

@Component({ selector: 'factory-measurement-source-preview', template: '' })
class SourcePreviewStub {
  readonly definition = input.required<TelemetryDefinition>();
  readonly machineId = input('');
  readonly disabled = input(false);
  readonly selected = output<TelemetrySelection>();
}

const measurement: TelemetryDefinition = {
  id: 'temperature',
  name: 'Temperature',
  key: 'temperature',
  dataType: 'number',
  entityId: 'source-device',
  historize: true,
  range: { min: 0, max: 100 },
  decimals: 1,
};

describe('measurement section presentation and event boundaries', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: QudtCatalog,
          useValue: {
            units: signal([]),
            loading: signal(false),
            error: signal(''),
            common: () => [],
            symbol: (value: string | undefined) => value ?? '',
            load: () => Promise.resolve(),
          },
        },
      ],
    });
    // Only the network-backed preview is substituted. The actual unit and form controls remain.
    TestBed.overrideComponent(AssetMeasurementsSection, {
      remove: { imports: [MeasurementSourcePreview] },
      add: { imports: [SourcePreviewStub] },
    });
  });
  async function create() {
    const fixture = TestBed.createComponent(AssetMeasurementsSection);
    fixture.componentRef.setInput('selectedMeasurement', structuredClone(measurement));
    fixture.componentRef.setInput('machineId', 'asset-id');
    await fixture.whenStable();
    return fixture;
  }
  it('renders the unchanged measurement and forwards field edits without mutating its input', async () => {
    const fixture = await create();
    const changed = vi.fn();
    const display = vi.fn();
    fixture.componentInstance.changed.subscribe(changed);
    fixture.componentInstance.displayChanged.subscribe(display);
    const name = fixture.nativeElement.querySelector('#measurement-name') as HTMLInputElement;
    expect(name.value).toBe('Temperature');
    name.value = 'Coolant';
    name.dispatchEvent(new Event('input'));
    const minimum = fixture.nativeElement.querySelector('input[type="number"]') as HTMLInputElement;
    minimum.value = '-10';
    minimum.dispatchEvent(new Event('change'));
    expect(changed).toHaveBeenCalledWith({ name: 'Coolant' });
    expect(display.mock.calls[0]![0].field).toBe('min');
    expect(display.mock.calls[0]![0].event.target).toBe(minimum);
    expect(fixture.componentInstance.selectedMeasurement()).toEqual(measurement);
  });
  it('shows numeric defaults and administrator alarm controls only in their existing contexts', async () => {
    const fixture = await create();
    expect(fixture.nativeElement.textContent).toContain('Display defaults');
    expect(fixture.nativeElement.textContent).not.toContain('Configure alarm');
    fixture.componentRef.setInput('canConfigureAlarms', true);
    await fixture.whenStable();
    const alarm = vi.fn();
    fixture.componentInstance.alarmRequested.subscribe(alarm);
    const button = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((item) => item.textContent?.includes('Configure alarm'))!;
    button.click();
    expect(alarm).toHaveBeenCalledOnce();
    fixture.componentRef.setInput('selectedMeasurement', { ...measurement, dataType: 'string' });
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).not.toContain('Display defaults');
    expect(fixture.nativeElement.textContent).not.toContain('Configure alarm');
  });
  it('mounts the source preview only while active and forwards its original binding and selection', async () => {
    const fixture = await create();
    expect(fixture.debugElement.query(By.directive(SourcePreviewStub))).toBeNull();
    fixture.componentRef.setInput('active', true);
    await fixture.whenStable();
    const preview = fixture.debugElement.query(By.directive(SourcePreviewStub))
      .componentInstance as SourcePreviewStub;
    expect(preview.definition()).toEqual(measurement);
    expect(preview.machineId()).toBe('asset-id');
    const selected = vi.fn();
    fixture.componentInstance.sourceChanged.subscribe(selected);
    const selection: TelemetrySelection = {
      source: { id: 'asset-id', entityType: 'ASSET', name: 'M1' },
      key: 'temp',
    };
    preview.selected.emit(selection);
    expect(selected).toHaveBeenCalledWith(selection);
    fixture.componentRef.setInput('active', false);
    await fixture.whenStable();
    expect(fixture.debugElement.query(By.directive(SourcePreviewStub))).toBeNull();
  });
  it('keeps editing controls disabled while saving and retains inline validation', async () => {
    const fixture = await create();
    fixture.componentRef.setInput('saving', true);
    fixture.componentRef.setInput('selectedMeasurement', { ...measurement, name: '' });
    fixture.componentRef.setInput('measurementNameTouched', true);
    fixture.componentRef.setInput('measurementDisplayError', 'Minimum must be lower than maximum.');
    await fixture.whenStable();
    const controls = fixture.nativeElement.querySelectorAll(
      'input:not([readonly]), textarea, select, button',
    ) as NodeListOf<HTMLInputElement>;
    expect(Array.from(controls).every((control) => control.disabled)).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Enter a measurement name.');
    expect(fixture.nativeElement.textContent).toContain('Minimum must be lower than maximum.');
  });
  it('keeps trends conditional and routes removal through the existing confirmation owner', async () => {
    const fixture = await create();
    const removed = vi.fn();
    const trends = vi.fn();
    fixture.componentInstance.removeRequested.subscribe(removed);
    fixture.componentInstance.trendsRequested.subscribe(trends);
    fixture.componentRef.setInput('canOpenMeasurementTrends', true);
    await fixture.whenStable();
    (
      fixture.nativeElement.querySelector('[aria-label="Measurement actions"]') as HTMLButtonElement
    ).click();
    await fixture.whenStable();
    const trendButton = Array.from(
      document.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'),
    ).find((button) => button.textContent?.includes('View trends'))!;
    trendButton.click();
    await fixture.whenStable();
    expect(trends).toHaveBeenCalledOnce();
    fixture.componentRef.setInput('canOpenMeasurementTrends', false);
    await fixture.whenStable();
    (
      fixture.nativeElement.querySelector('[aria-label="Measurement actions"]') as HTMLButtonElement
    ).click();
    await fixture.whenStable();
    const choices = Array.from(document.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'));
    expect(choices.some((button) => button.textContent?.includes('View trends'))).toBe(false);
    choices.find((button) => button.textContent?.includes('Remove measurement'))!.click();
    expect(removed).toHaveBeenCalledOnce();
    expect(fixture.componentInstance.selectedMeasurement()).toEqual(measurement);
  });
  it('discards rejected display text even when it never changed the measurement model', async () => {
    const fixture = await create();
    const fields = fixture.nativeElement.querySelectorAll(
      'input[type="number"]',
    ) as NodeListOf<HTMLInputElement>;
    fields[0]!.value = '-50';
    fields[1]!.value = '500';
    fields[2]!.value = '11';
    fields[3]!.value = '-20';
    fields[4]!.value = '200';
    fixture.componentRef.setInput(
      'measurementDisplayError',
      'Use a finite range and 0–10 decimal places.',
    );
    await fixture.whenStable();
    fixture.componentInstance.resetDraft(measurement);
    await fixture.whenStable();
    expect(Array.from(fields, (field) => field.value)).toEqual(['0', '100', '1', '', '']);
    expect(fixture.componentInstance.selectedMeasurement()).toEqual(measurement);
  });
  it('keeps the empty-state add action without introducing persistence', async () => {
    const fixture = TestBed.createComponent(AssetMeasurementsSection);
    const add = vi.fn();
    fixture.componentInstance.addRequested.subscribe(add);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Add your first measurement');
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
    expect(add).toHaveBeenCalledOnce();
    fixture.componentRef.setInput('hasMeasurements', true);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Select a measurement');
  });
});
