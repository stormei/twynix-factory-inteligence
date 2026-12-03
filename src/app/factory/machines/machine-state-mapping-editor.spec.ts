import { Component, input, output } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { HttpErrorResponse } from '@angular/common/http';
import { Subject, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MachineStateMappingEditor } from './machine-state-mapping-editor';
import {
  TelemetrySourcePicker,
  type TelemetrySelection,
} from '../telemetry/telemetry-source-picker';
import { ThingsBoardFactoryApi } from '../../core/api/thingsboard-factory-api';
import type { MachineStateMapping } from '../model/machine-state-calculation';

@Component({ selector: 'factory-telemetry-source-picker', template: '' })
class SourcePickerStub {
  readonly mode = input('picker');
  readonly selectedSourceId = input('');
  readonly selectedTelemetryKey = input('');
  readonly selected = output<TelemetrySelection>();
  readonly valueLoaded = output<TelemetrySelection>();
}
const mapping: MachineStateMapping = {
  source: { entityId: 'device-id', entityType: 'DEVICE', key: 'statusCode', dataType: 'integer' },
  mappings: [
    { rawValue: '1', state: 'RUNNING' },
    { rawValue: '2', state: 'IDLE' },
    { rawValue: '3', state: 'STOPPED' },
    { rawValue: '4', state: 'SETUP' },
    { rawValue: '5', state: 'FAULT' },
  ],
};
const outputs = (value = mapping) =>
  value.mappings.map((row) => ({
    machineState: row.state,
    machineActive: row.state === 'RUNNING',
  }));
describe('state mapping editor regression', () => {
  const load = vi.fn();
  const test = vi.fn();
  beforeEach(() => {
    vi.clearAllMocks();
    load.mockImplementation(() => of({ mapping: structuredClone(mapping) }));
    test.mockImplementation((value: MachineStateMapping) => of(outputs(value)));
    TestBed.configureTestingModule({
      providers: [
        {
          provide: ThingsBoardFactoryApi,
          useValue: { loadMachineStateMapping: load, testMachineStateMapping: test },
        },
      ],
    });
    // Source browsing/network transport has separate integration coverage; keep the real mapping UI.
    TestBed.overrideComponent(MachineStateMappingEditor, {
      remove: { imports: [TelemetrySourcePicker] },
      add: { imports: [SourcePickerStub] },
    });
  });
  async function create() {
    const fixture = TestBed.createComponent(MachineStateMappingEditor);
    fixture.componentRef.setInput('machineId', 'asset-id');
    await fixture.whenStable();
    return fixture;
  }
  function field(root: HTMLElement, label: string) {
    return root.querySelector(`[aria-label="${label}"]`) as HTMLInputElement;
  }
  function edit(root: HTMLElement, label: string, value: string, event = 'input') {
    const control = field(root, label);
    control.value = value;
    control.dispatchEvent(new Event(event, { bubbles: true }));
  }
  it('reopens all saved rows, source and fixed uptime semantics without marking them dirty', async () => {
    const fixture = await create();
    const editor = fixture.componentInstance;
    expect(load).toHaveBeenCalledWith('asset-id');
    expect(fixture.nativeElement.querySelectorAll('tbody tr').length).toBe(5);
    expect(field(fixture.nativeElement, 'Source value 3').value).toBe('3');
    expect(field(fixture.nativeElement, 'Asset state for value 3').value).toBe('STOPPED');
    const uptime = Array.from(
      fixture.nativeElement.querySelectorAll('.uptime-value') as NodeListOf<HTMLElement>,
    );
    expect(uptime.map((item) => item.textContent?.trim())).toEqual(['Yes', 'No', 'No', 'No', 'No']);
    const picker = fixture.debugElement.query(By.directive(SourcePickerStub))
      .componentInstance as SourcePickerStub;
    expect(picker.selectedSourceId()).toBe('device-id');
    expect(picker.selectedTelemetryKey()).toBe('statusCode');
    expect(editor.hasUnsavedChanges()).toBe(false);
    expect(editor.validationMessage()).toBe('Saved mapping · no changes');
  });
  it('requires every native test output to match and invalidates success after a row edit', async () => {
    const fixture = await create();
    const editor = fixture.componentInstance;
    const validated = vi.fn();
    editor.mappingTested.subscribe(validated);
    editor.testMapping();
    await fixture.whenStable();
    expect(test).toHaveBeenCalledWith(mapping);
    expect(validated).toHaveBeenLastCalledWith(true);
    edit(fixture.nativeElement, 'Asset state for value 2', 'STOPPED', 'change');
    await fixture.whenStable();
    expect(validated).toHaveBeenLastCalledWith(false);
    expect(editor.hasUnsavedChanges()).toBe(true);
    test.mockReturnValue(of(outputs())); // The old IDLE result must not validate STOPPED.
    editor.testMapping();
    await fixture.whenStable();
    expect(editor.hasTestError()).toBe(true);
    expect(validated).toHaveBeenLastCalledWith(false);
    expect(editor.validationMessage()).toContain('ThingsBoard returned a different state');
  });
  it('rejects duplicate source values before sending a native test request', async () => {
    const fixture = await create();
    edit(fixture.nativeElement, 'Source value 2', '1');
    fixture.componentInstance.testMapping();
    await fixture.whenStable();
    expect(test).not.toHaveBeenCalled();
    expect(fixture.componentInstance.validationMessage()).toContain('mapped more than once');
  });
  it('retains add/remove/clear behavior and does not mutate the saved mapping fixture', async () => {
    const fixture = await create();
    const add = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((button) => button.textContent?.includes('Add value'))!;
    add.click();
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelectorAll('tbody tr').length).toBe(6);
    (
      fixture.nativeElement.querySelector('[aria-label="Remove mapping 6"]') as HTMLButtonElement
    ).click();
    await fixture.whenStable();
    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(false);
    (
      fixture.nativeElement.querySelector('[aria-label="Clear mappings"]') as HTMLButtonElement
    ).click();
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain(
      'Add the source values your asset reports.',
    );
    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(true);
    expect(mapping.mappings.length).toBe(5);
  });
  it('ignores results for a draft edited during testing and exposes native failures without losing rows', async () => {
    const fixture = await create();
    const editor = fixture.componentInstance;
    const pending = new Subject<unknown[]>();
    test.mockReturnValue(pending);
    const validated = vi.fn();
    editor.mappingTested.subscribe(validated);
    editor.testMapping();
    expect(editor.isTesting()).toBe(true);
    edit(fixture.nativeElement, 'Source value 1', '10');
    pending.next(outputs());
    pending.complete();
    await fixture.whenStable();
    expect(editor.isTesting()).toBe(false);
    expect(validated).not.toHaveBeenCalledWith(true);
    test.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 403 })));
    editor.testMapping();
    await fixture.whenStable();
    expect(editor.validationMessage()).toContain('denied');
    expect(field(fixture.nativeElement, 'Source value 1').value).toBe('10');
    expect(editor.hasUnsavedChanges()).toBe(true);
  });
  it('keeps source selection, sample typing and native validation in the existing controller', async () => {
    load.mockReturnValue(of(null));
    const fixture = await create();
    const editor = fixture.componentInstance;
    const picker = fixture.debugElement.query(By.directive(SourcePickerStub))
      .componentInstance as SourcePickerStub;
    const changed = vi.fn();
    editor.mappingChange.subscribe(changed);
    expect(fixture.nativeElement.textContent).toContain('Choose a source signal to begin mapping.');
    picker.selected.emit({
      source: { id: 'view-id', entityType: 'ENTITY_VIEW', name: 'View' },
      key: 'status',
    });
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Use an asset or device');
    expect(editor.hasUnsavedChanges()).toBe(false);
    picker.selected.emit({
      source: { id: 'device-id', entityType: 'DEVICE', name: 'Device' },
      key: 'status',
    });
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Select a signal with a current sample');
    expect(editor.canTest()).toBe(false);
    picker.selected.emit({
      source: { id: 'device-id', entityType: 'DEVICE', name: 'Device' },
      key: 'status',
      point: { key: 'status', value: '1', timestamp: 1234 },
    });
    await fixture.whenStable();
    edit(fixture.nativeElement, 'Asset state for value 1', 'RUNNING', 'change');
    editor.testMapping();
    await fixture.whenStable();
    expect(test).toHaveBeenCalledWith({
      source: { entityId: 'device-id', entityType: 'DEVICE', key: 'status', dataType: 'integer' },
      mappings: [{ rawValue: '1', state: 'RUNNING' }],
    });
    expect(changed).toHaveBeenLastCalledWith(test.mock.calls[0]![0]);
    expect(editor.hasTestError()).toBe(false);
    expect(editor.hasUnsavedChanges()).toBe(true);
  });
  it('allows retry after a failed saved-mapping read without creating or overwriting anything', async () => {
    load.mockReturnValueOnce(throwError(() => new Error('Read failed')));
    const fixture = await create();
    expect(fixture.nativeElement.textContent).toContain('Read failed');
    const retry = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((button) => button.textContent?.includes('Retry loading'))!;
    retry.click();
    await fixture.whenStable();
    expect(load).toHaveBeenCalledTimes(2);
    expect(fixture.nativeElement.querySelectorAll('tbody tr').length).toBe(5);
    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(false);
    expect(test).not.toHaveBeenCalled();
  });
});
