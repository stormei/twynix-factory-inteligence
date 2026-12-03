import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { AssetDetailsSection } from './asset-details-section';
import { AssetMeasurementsSection } from './asset-measurements-section';
import { QudtCatalog } from '../../shared/qudt/qudt-catalog';
import { AssetImageEditor } from './asset-image-editor';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { MatDialog } from '@angular/material/dialog';
import { Subject, of, throwError } from 'rxjs';
import { describe, it, beforeEach, afterEach, expect, vi } from 'vitest';
import { By } from '@angular/platform-browser';
import { AssetNameplateEditor } from './asset-nameplate-editor';
import { MachineCalendar } from './machine-calendar';
import {
  addCalendarDays,
  localCalendarDate,
  type ProductionCalendar,
} from '../model/production-calendar';
import { MachineStateMappingEditor } from './machine-state-mapping-editor';
import type { MachineStateMapping } from '../model/machine-state-calculation';
import { MachineEditorPage } from './machine-editor';
import { EngineeringEditorHeader } from '../../shared/ui/engineering-editor-header';
import { ThingsBoardFactoryApi } from '../../core/api/thingsboard-factory-api';
import { AuthSession } from '../../core/auth/auth-session';
import { AssetLocationActions } from '../organization/asset-location-actions';
import { LocationNavigationState } from '../organization/location-navigation-state';
import { AssetNavigationContext } from '../../core/layout/asset-navigation-context';
import { OperationNotifications } from '../../shared/ui/operation-snackbar';
import { protectUnsavedChanges } from '../../shared/ui/unsaved-changes-dialog';
import { requireAssetEditing, requireConfiguration } from '../../core/auth/auth.guard';
import type { FactoryAsset } from '../model/factory-model';

@Component({ template: 'Destination' })
class Destination {}
const asset: FactoryAsset = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'M1',
  label: 'Mill',
  type: 'MACHINE',
  model: {
    schemaVersion: 1,
    identity: { monitoringPurpose: 'measurements' },
    telemetry: [],
    capabilities: {},
    presentation: { dashboards: [], launchDashboard: null },
  },
};
describe('asset editor save and navigation orchestration', () => {
  const save = vi.fn();
  const savePresentation = vi.fn();
  const saveCalendar = vi.fn();
  const saveState = vi.fn();
  const loadState = vi.fn();
  const testState = vi.fn();
  const dialog = vi.fn();
  const notices = { success: vi.fn(), failure: vi.fn(), warning: vi.fn() };
  const access = { canConfigure: signal(false), canEditAsset: vi.fn(async () => true) };
  let harness: RouterTestingHarness;
  let originalScroll: PropertyDescriptor | undefined;
  afterEach(() => {
    if (originalScroll)
      Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', originalScroll);
    else Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
  });
  beforeEach(async () => {
    vi.clearAllMocks();
    originalScroll = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView');
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      writable: true,
      value: vi.fn(),
    });
    saveCalendar.mockImplementation((_id, calendar) => of(calendar));
    loadState.mockReturnValue(of(null));
    saveState.mockReturnValue(of({}));
    testState.mockImplementation((mapping: MachineStateMapping) =>
      of(
        mapping.mappings.map((row) => ({
          machineState: row.state,
          machineActive: row.state === 'RUNNING',
        })),
      ),
    );
    access.canConfigure.set(false);
    access.canEditAsset.mockResolvedValue(true);
    save.mockImplementation((submitted: FactoryAsset) => of({ ...submitted, id: asset.id }));
    dialog.mockReturnValue({ afterClosed: () => of(false) });
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          {
            path: 'machines/:assetId/edit',
            component: MachineEditorPage,
            canActivate: [requireAssetEditing],
            canDeactivate: [protectUnsavedChanges],
          },
          { path: 'machines', component: Destination },
          { path: 'reports', component: Destination },
          { path: 'overview', component: Destination },
          { path: 'configuration', component: Destination, canActivate: [requireConfiguration] },
        ]),
        {
          provide: ThingsBoardFactoryApi,
          useValue: {
            loadMachine: () => of(structuredClone(asset)),
            saveMachine: save,
            saveMachinePresentation: savePresentation,
            saveProductionCalendar: saveCalendar,
            saveMachineStateMapping: saveState,
            loadMachineStateMapping: loadState,
            testMachineStateMapping: testState,
          },
        },
        { provide: AuthSession, useValue: access },
        { provide: MatDialog, useValue: { open: dialog } },
        { provide: OperationNotifications, useValue: notices },
        { provide: AssetLocationActions, useValue: {} },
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
        {
          provide: LocationNavigationState,
          useValue: {
            loading: signal(false),
            error: signal(''),
            hierarchy: signal({ assets: [], links: [] }),
          },
        },
        { provide: AssetNavigationContext, useValue: { publish: vi.fn() } },
      ],
    });
    // Isolate orchestration from chart/camera/native provisioning children. Extracted details, image controls, form events,
    // editor save logic, Router and route guards remain active; HTTP transport has separate tests.
    TestBed.overrideComponent(MachineEditorPage, {
      set: {
        imports: [
          ReactiveFormsModule,
          EngineeringEditorHeader,
          AssetDetailsSection,
          AssetImageEditor,
          AssetMeasurementsSection,
          MachineStateMappingEditor,
          MachineCalendar,
          AssetNameplateEditor,
        ],
        template: `<factory-engineering-editor-header context="Configure asset" [owner]="sectionLabel()" title="Mill" (closed)="leaveEditor()" /><form [formGroup]="form" (ngSubmit)="saveCurrentTab()">
            <factory-asset-details-section [form]="form" [machineId]="machineId()"
              [monitoringPurpose]="monitoringPurpose()" [machineFeaturesConfigured]="machineFeaturesConfigured()">
              <factory-asset-image-editor [assetId]="machineId()" [presentation]="savedPresentation()"
                [disabled]="saving()" (saving)="saving.set($event)" (saved)="dashboardLaunchSaved($event)" />
            </factory-asset-details-section>
            <factory-asset-measurements-section
              [selectedMeasurement]="selectedMeasurement()" [hasMeasurements]="additionalTelemetry().length > 0"
              [machineId]="machineId()" [saving]="saving()"
              [measurementNameTouched]="measurementNameTouched()" [measurementDisplayError]="measurementDisplayError()"
              [canOpenMeasurementTrends]="canOpenMeasurementTrends()" [canConfigureAlarms]="access.canConfigure()"
              (changed)="updateMeasurement($event)" (displayChanged)="updateMeasurementDisplay($event.field, $event.event)"
              (nameTouched)="measurementNameTouched.set(true)" (unitValidityChanged)="measurementUnitValid.set($event)"
              (sourceChanged)="changeMeasurementSource($event)" (removeRequested)="measurementRemovalRequested.set(true)"
              (addRequested)="addFromTree('measurement')" (trendsRequested)="openMeasurementTrends()"
              (alarmRequested)="configureMeasurementAlarm()" />
            @if (activeTab() === 2) {
              <factory-machine-state-mapping-editor [machineId]="machineId()"
                (mappingChange)="stateMappingChanged($event)" (mappingTested)="stateMappingTested($event)" />
            }
            @if (activeTab() === 7) {
              <factory-machine-calendar [machineId]="machineId()" [calendar]="productionCalendar()"
                (saved)="calendarSaved($event)" (busy)="saving.set($event)" />
            }
            @if (activeTab() === 9) {
              <factory-asset-nameplate-editor [identity]="savedIdentity()" [assetId]="machineId()"
                [assetName]="form.controls.label.value" [saving]="saving()" (save)="saveNameplate($event)" />
            }
            <button type="submit" [disabled]="saving()">Save details</button></form>
            <button (click)="leaveEditor()">Done</button><p>{{error()}}</p>`,
      },
    });
    // Keep the real mapping controller and native test/save orchestration; rendered rows are tested separately.
    TestBed.overrideComponent(MachineStateMappingEditor, { set: { imports: [], template: '' } });
    TestBed.overrideComponent(MachineCalendar, { set: { imports: [], template: '' } });
    TestBed.overrideComponent(AssetNameplateEditor, { set: { imports: [], template: '' } });
    harness = await RouterTestingHarness.create();
  });
  async function open() {
    await harness.navigateByUrl(
      `/machines/${asset.id}/edit?returnTo=%2Freports`,
      MachineEditorPage,
    );
  }
  async function rename(value: string) {
    const input = harness.routeNativeElement!.querySelector<HTMLInputElement>(
      '[formControlName="label"]',
    )!;
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await harness.fixture.whenStable();
  }
  async function submit() {
    harness
      .routeNativeElement!.querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await harness.fixture.whenStable();
  }
  it('identifies the active configuration section while preserving independent property drafts and return context', async () => {
    await open();
    const page = harness.routeDebugElement!.componentInstance as any;
    await rename('Unsaved label');
    page.monitoringPurpose.set('machine');
    await page.selectProperty({ id: 'calendar', label: 'Calendar', tab: 7, icon: 'fa-calendar' });
    await harness.fixture.whenStable();
    expect(
      harness.routeNativeElement?.querySelector('factory-engineering-editor-header')?.textContent,
    ).toContain('Calendar');
    expect(page.form.controls.label.value).toBe('Unsaved label');
    expect(
      TestBed.inject(Router).parseUrl(TestBed.inject(Router).url).queryParams['returnTo'],
    ).toBe('/reports');
    await page.selectProperty({ id: 'details', label: 'Asset details', tab: 0, icon: 'fa-info' });
    await harness.fixture.whenStable();
    expect(page.sectionLabel()).toBe('Asset details');
    expect(save).not.toHaveBeenCalled();
    expect(saveCalendar).not.toHaveBeenCalled();
    expect(saveState).not.toHaveBeenCalled();
  });
  it('saves the draft and returns to its original report without prompting after success', async () => {
    await open();
    await rename('Updated mill');
    await submit();
    expect(save).toHaveBeenCalledOnce();
    expect(save.mock.calls[0]![0]).toMatchObject({
      id: asset.id,
      label: 'Updated mill',
      model: asset.model,
    });
    Array.from(harness.routeNativeElement!.querySelectorAll('button'))
      .find((button) => button.textContent?.trim() === 'Done')!
      .click();
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/reports');
    expect(dialog).not.toHaveBeenCalled();
  });
  it('retains a failed draft and lets Stay cancel real route navigation', async () => {
    save.mockReturnValue(throwError(() => new Error('Save failed')));
    await open();
    await rename('Keep this draft');
    await submit();
    expect(
      harness.routeNativeElement!.querySelector<HTMLInputElement>('[formControlName="label"]')!
        .value,
    ).toBe('Keep this draft');
    expect(notices.success).not.toHaveBeenCalled();
    expect(notices.failure).toHaveBeenCalled();
    const navigated = await TestBed.inject(Router).navigateByUrl('/machines');
    expect(navigated).toBe(false);
    expect(dialog).toHaveBeenCalledOnce();
    expect(
      harness.routeNativeElement!.querySelector<HTMLInputElement>('[formControlName="label"]')!
        .value,
    ).toBe('Keep this draft');
  });
  it('permits leaving only after the existing draft confirmation accepts it', async () => {
    await open();
    await rename('Unsaved');
    dialog.mockReturnValue({ afterClosed: () => of(true) });
    expect(await TestBed.inject(Router).navigateByUrl('/machines')).toBe(true);
    expect(dialog).toHaveBeenCalledOnce();
    expect(save).not.toHaveBeenCalled();
  });
  it('blocks leaving while a save is pending without opening another confirmation', async () => {
    const pending = new Subject<FactoryAsset>();
    save.mockReturnValue(pending);
    await open();
    await rename('Pending');
    await submit();
    expect(await TestBed.inject(Router).navigateByUrl('/machines')).toBe(false);
    expect(dialog).not.toHaveBeenCalled();
    expect(notices.warning).toHaveBeenCalledWith('Wait for saving to finish.');
    pending.next({ ...asset, label: 'Pending' });
    pending.complete();
    await harness.fixture.whenStable();
    expect(await TestBed.inject(Router).navigateByUrl('/machines')).toBe(true);
  });
  it('tracks a projected image draft and preserves an unrelated identity draft on image save', async () => {
    const png =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
    const pictured = {
      ...asset,
      model: { ...asset.model, presentation: { ...asset.model.presentation, image: png } },
    };
    TestBed.inject(ThingsBoardFactoryApi).loadMachine = () => of(structuredClone(pictured));
    savePresentation.mockImplementation((_id, presentation) =>
      of({ ...asset, model: { ...asset.model, presentation } }),
    );
    await open();
    await rename('Keep identity draft');
    Array.from(harness.routeNativeElement!.querySelectorAll('button'))
      .find((button) => button.textContent?.trim() === 'Remove')!
      .click();
    await harness.fixture.whenStable();
    expect(await TestBed.inject(Router).navigateByUrl('/machines')).toBe(false);
    Array.from(harness.routeNativeElement!.querySelectorAll('button'))
      .find((button) => button.textContent?.trim() === 'Save image')!
      .click();
    await harness.fixture.whenStable();
    expect(savePresentation).toHaveBeenCalledOnce();
    expect(
      harness.routeNativeElement!.querySelector<HTMLInputElement>('[formControlName="label"]')!
        .value,
    ).toBe('Keep identity draft');
    await submit();
    expect(save.mock.calls[0]![0].model.presentation.image).toBeUndefined();
    expect(save.mock.calls[0]![0].label).toBe('Keep identity draft');
  });
  async function openMeasurement() {
    const measured: FactoryAsset = {
      ...structuredClone(asset),
      model: {
        ...structuredClone(asset.model),
        telemetry: [
          {
            id: 'temperature',
            key: 'temp',
            name: 'Temperature',
            dataType: 'number',
            historize: true,
            entityId: '22222222-2222-4222-8222-222222222222',
            range: { min: 0, max: 100 },
            decimals: 1,
          },
          { id: 'pressure', key: 'pressure', name: 'Pressure', dataType: 'number' },
        ],
      },
    };
    TestBed.inject(ThingsBoardFactoryApi).loadMachine = () => of(structuredClone(measured));
    const page = await harness.navigateByUrl(
      `/machines/${asset.id}/edit?tab=measurements&measurement=temperature&returnTo=%2Freports`,
      MachineEditorPage,
    );
    return { page, measured };
  }
  it('saves only the selected measurement and retains other measurement and identity drafts', async () => {
    const { page, measured } = await openMeasurement();
    page['form'].controls.label.setValue('Unsaved identity');
    page['additionalTelemetry'].update((items) =>
      items.map((item) => (item.id === 'pressure' ? { ...item, name: 'Unsaved pressure' } : item)),
    );
    page['updateMeasurement']({ name: '  Coolant temperature  ', decimals: 2 });
    page['saveCurrentTab']();
    await harness.fixture.whenStable();
    expect(save).toHaveBeenCalledOnce();
    const submitted = save.mock.calls[0]![0] as FactoryAsset;
    expect(submitted.label).toBe(measured.label);
    expect(submitted.model).toEqual({
      ...measured.model,
      telemetry: [
        { ...measured.model.telemetry[0], name: 'Coolant temperature', decimals: 2 },
        measured.model.telemetry[1],
      ],
    });
    expect(page['form'].controls.label.value).toBe('Unsaved identity');
    expect(page['additionalTelemetry']()[1]!.name).toBe('Unsaved pressure');
    expect(page['measurementDirty']()).toBe(false);
    expect(page.hasUnsavedChanges()).toBe(true);
    expect(notices.success).toHaveBeenCalledWith('Measurement updated.');
  });
  it('retains measurement drafts and route protection after a failed save', async () => {
    const { page } = await openMeasurement();
    save.mockReturnValue(throwError(() => new Error('Measurement save failed')));
    page['updateMeasurement']({ description: 'Keep this change' });
    page['saveCurrentTab']();
    await harness.fixture.whenStable();
    expect(page['selectedMeasurement']()?.description).toBe('Keep this change');
    expect(page['measurementDirty']()).toBe(true);
    expect(notices.success).not.toHaveBeenCalled();
    expect(notices.failure).toHaveBeenCalled();
    expect(await TestBed.inject(Router).navigateByUrl('/reports')).toBe(false);
  });
  it('blocks measurement saves for unresolved units, missing names and invalid display bounds', async () => {
    const { page } = await openMeasurement();
    page['measurementUnitValid'].set(false);
    page['saveCurrentTab']();
    page['measurementUnitValid'].set(true);
    page['updateMeasurement']({ name: '  ' });
    page['saveCurrentTab']();
    expect(page['measurementNameTouched']()).toBe(true);
    page['updateMeasurement']({ name: 'Temperature' });
    const field = document.createElement('input');
    field.value = '200';
    page['updateMeasurementDisplay']('min', { target: field } as unknown as Event);
    page['saveCurrentTab']();
    expect(page['measurementDisplayError']()).toBe('Minimum must be lower than maximum.');
    expect(save).not.toHaveBeenCalled();
    page['discardMeasurementChanges']();
    expect(page['measurementDisplayError']()).toBe('');
    expect(page['selectedMeasurement']()?.range).toEqual({ min: 0, max: 100 });
    expect(page['measurementDirty']()).toBe(false);
  });
  it('rejects duplicate bindings and omits entityId for a source on the asset itself', async () => {
    const { page } = await openMeasurement();
    const source = { id: asset.id, entityType: 'ASSET' as const, name: 'M1' };
    page['changeMeasurementSource']({ source, key: 'pressure' });
    expect(page['error']()).toBe('This signal is already configured on the asset.');
    expect(page['selectedMeasurement']()?.key).toBe('temp');
    page['changeMeasurementSource']({ source, key: 'localTemp' });
    expect(page['selectedMeasurement']()?.key).toBe('localTemp');
    expect(page['selectedMeasurement']()?.entityId).toBeUndefined();
    page['discardMeasurementChanges']();
    expect(page['selectedMeasurement']()?.entityId).toBe('22222222-2222-4222-8222-222222222222');
    expect(save).not.toHaveBeenCalled();
  });
  it('preserves the administrator-only alarm action and refuses it for unsaved measurements', async () => {
    const { page } = await openMeasurement();
    await page['configureMeasurementAlarm']();
    expect(dialog).not.toHaveBeenCalled();
    access.canConfigure.set(true);
    page['updateMeasurement']({ name: 'Draft temperature' });
    await page['configureMeasurementAlarm']();
    expect(dialog).not.toHaveBeenCalled();
    expect(notices.warning).toHaveBeenCalledWith(
      'Save or discard the measurement changes before configuring its alarm.',
    );
  });
  it('routes extracted form edits and unresolved unit drafts through the original save and leave guards', async () => {
    const { page } = await openMeasurement();
    const name = harness.routeNativeElement!.querySelector<HTMLInputElement>('#measurement-name')!;
    name.value = 'Edited in section';
    name.dispatchEvent(new Event('input', { bubbles: true }));
    await harness.fixture.whenStable();
    expect(page['selectedMeasurement']()?.name).toBe('Edited in section');
    const unit = harness.routeNativeElement!.querySelector<HTMLInputElement>('#measurement-unit')!;
    unit.value = 'unresolved unit';
    unit.dispatchEvent(new Event('input', { bubbles: true }));
    await harness.fixture.whenStable();
    expect(page['measurementUnitValid']()).toBe(false);
    await submit();
    expect(save).not.toHaveBeenCalled();
    expect(await TestBed.inject(Router).navigateByUrl('/reports')).toBe(false);
    page['discardMeasurementChanges']();
    await harness.fixture.whenStable();
    expect(unit.value).toBe('');
    expect(page['measurementUnitValid']()).toBe(true);
    expect(page.hasUnsavedChanges()).toBe(false);
    name.value = 'Saved through section';
    name.dispatchEvent(new Event('input', { bubbles: true }));
    await harness.fixture.whenStable();
    await submit();
    expect(save.mock.calls[0]![0].model.telemetry[0].name).toBe('Saved through section');
    expect(await TestBed.inject(Router).navigateByUrl('/reports')).toBe(true);
  });
  it('clears rejected decimal text and restores navigation on Discard without saving', async () => {
    const { page } = await openMeasurement();
    const decimals = harness.routeNativeElement!.querySelector<HTMLInputElement>(
      'input[data-display-field="decimals"]',
    )!;
    decimals.value = '11';
    decimals.dispatchEvent(new Event('change', { bubbles: true }));
    await harness.fixture.whenStable();
    expect(page['measurementDirty']()).toBe(false);
    expect(page['measurementDisplayError']()).toBe('Use a finite range and 0–10 decimal places.');
    expect(page.hasUnsavedChanges()).toBe(true);
    page['saveCurrentTab']();
    expect(save).not.toHaveBeenCalled();
    expect(await TestBed.inject(Router).navigateByUrl('/reports')).toBe(false);
    page['discardMeasurementChanges']();
    await harness.fixture.whenStable();
    expect(decimals.value).toBe('1');
    expect(page['measurementDisplayError']()).toBe('');
    expect(page.hasUnsavedChanges()).toBe(false);
    expect(await TestBed.inject(Router).navigateByUrl('/reports')).toBe(true);
    expect(save).not.toHaveBeenCalled();
  });
  it('discards an unsaved measurement locally without deleting or writing saved measurements', async () => {
    const { page, measured } = await openMeasurement();
    page['additionalTelemetry'].update((items) => [
      ...items,
      {
        id: 'draft',
        key: 'draftKey',
        name: 'Draft',
        dataType: 'number',
      },
    ]);
    // jsdom has no layout/scroll implementation; keep the real selection/focus path active.
    const row = document.getElementById('property-measurement:temperature')!;
    row.scrollIntoView = vi.fn();
    page['selectedPropertyId'].set('measurement:draft');
    page['removeSelectedMeasurement']();
    await harness.fixture.whenStable();
    expect(row.scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' });
    expect(page['additionalTelemetry']()).toEqual(measured.model.telemetry);
    expect(page['canOpenMeasurementTrends']()).toBe(true);
    expect(page.hasUnsavedChanges()).toBe(false);
    expect(save).not.toHaveBeenCalled();
  });
  async function openState() {
    const mapping: MachineStateMapping = {
      source: {
        entityId: '22222222-2222-4222-8222-222222222222',
        entityType: 'DEVICE',
        key: 'statusCode',
        dataType: 'integer',
      },
      mappings: [
        { rawValue: '1', state: 'RUNNING' },
        { rawValue: '2', state: 'STOPPED' },
      ],
    };
    const monitored: FactoryAsset = {
      ...structuredClone(asset),
      model: {
        ...structuredClone(asset.model),
        identity: {
          monitoringPurpose: 'machine',
          manufacturer: 'Original maker',
          attributes: { station: 12 },
        },
        telemetry: [
          { id: 'temperature', name: 'Temperature', key: 'temp', dataType: 'number', decimals: 2 },
          {
            id: 'active',
            name: 'Running',
            key: 'machineActive',
            dataType: 'boolean',
            historize: true,
          },
          { id: 'state', name: 'State', key: 'machineState', dataType: 'string', historize: true },
        ],
        capabilities: {
          activityMonitoring: { active: 'active', label: 'Active time', enabled: true },
          stateMonitoring: { signal: 'state', enabled: true },
        },
      },
    };
    TestBed.inject(ThingsBoardFactoryApi).loadMachine = () => of(structuredClone(monitored));
    loadState.mockReturnValue(of({ mapping: structuredClone(mapping) }));
    const page = await harness.navigateByUrl(
      `/machines/${asset.id}/edit?tab=state&returnTo=%2Freports`,
      MachineEditorPage,
    );
    const editor = page['mappingEditor']()!;
    return { page, editor, monitored, mapping };
  }
  function changeRaw(editor: MachineStateMappingEditor, value: string) {
    const input = document.createElement('input');
    input.value = value;
    editor['updateRawValue'](0, { target: input } as unknown as Event);
  }
  it('prevents saving a changed state mapping until its current native test succeeds', async () => {
    const { page, editor } = await openState();
    changeRaw(editor, '10');
    page['saveCurrentTab']();
    expect(save).not.toHaveBeenCalled();
    expect(saveState).not.toHaveBeenCalled();
    editor.testMapping();
    await harness.fixture.whenStable();
    expect(page['stateMappingValidated']()).toBe(true);
    changeRaw(editor, '11');
    expect(page['stateMappingValidated']()).toBe(false);
    page['saveCurrentTab']();
    expect(save).not.toHaveBeenCalled();
    expect(await TestBed.inject(Router).navigateByUrl('/reports')).toBe(false);
  });
  it('keeps derived telemetry IDs and unrelated saved settings while state saving retains other drafts', async () => {
    const { page, editor, monitored, mapping } = await openState();
    page['form'].controls.manufacturer.setValue('Unsaved maker');
    page['additionalTelemetry'].update((items) =>
      items.map((item) => ({ ...item, name: 'Unsaved temperature' })),
    );
    changeRaw(editor, '10');
    editor.testMapping();
    await harness.fixture.whenStable();
    page['saveCurrentTab']();
    await harness.fixture.whenStable();
    expect(save).toHaveBeenCalledOnce();
    expect(save.mock.calls[0]![0].model).toEqual(monitored.model);
    expect(saveState).toHaveBeenCalledWith(asset.id, {
      ...mapping,
      mappings: [{ rawValue: '10', state: 'RUNNING' }, mapping.mappings[1]],
    });
    expect(page['form'].controls.manufacturer.value).toBe('Unsaved maker');
    expect(page['additionalTelemetry']()[0]!.name).toBe('Unsaved temperature');
    expect(editor.hasUnsavedChanges()).toBe(false);
    expect(notices.success).toHaveBeenCalledWith('State monitoring saved.');
  });
  it('keeps partial state saves explicit and retryable without marking the mapping saved', async () => {
    const { page, editor } = await openState();
    changeRaw(editor, '10');
    editor.testMapping();
    await harness.fixture.whenStable();
    saveState.mockReturnValueOnce(throwError(() => new Error('Calculated field denied')));
    page['saveCurrentTab']();
    await harness.fixture.whenStable();
    expect(page['error']()).toContain('Machine details saved; state mapping failed.');
    expect(notices.success).not.toHaveBeenCalled();
    expect(notices.warning).toHaveBeenCalled();
    expect(editor.hasUnsavedChanges()).toBe(true);
    expect(await TestBed.inject(Router).navigateByUrl('/reports')).toBe(false);
    page['saveCurrentTab']();
    await harness.fixture.whenStable();
    expect(saveState).toHaveBeenCalledTimes(2);
    expect(editor.hasUnsavedChanges()).toBe(false);
    expect(await TestBed.inject(Router).navigateByUrl('/reports')).toBe(true);
  });
  it('waits for calculated-field completion before confirming the state mapping save', async () => {
    const { page, editor } = await openState();
    const pending = new Subject<object>();
    saveState.mockReturnValue(pending);
    changeRaw(editor, '10');
    editor.testMapping();
    await harness.fixture.whenStable();
    page['saveCurrentTab']();
    await harness.fixture.whenStable();
    expect(notices.success).not.toHaveBeenCalled();
    expect(editor.hasUnsavedChanges()).toBe(true);
    expect(page['saving']()).toBe(true);
    expect(await TestBed.inject(Router).navigateByUrl('/reports')).toBe(false);
    pending.next({});
    pending.complete();
    await harness.fixture.whenStable();
    expect(editor.hasUnsavedChanges()).toBe(false);
    expect(page['saving']()).toBe(false);
    expect(notices.success).toHaveBeenCalledWith('State monitoring saved.');
  });
  it('protects a calendar draft and keeps its independent save from replacing an identity draft', async () => {
    const today = localCalendarDate('Europe/Oslo');
    const calendar: ProductionCalendar = {
      schemaVersion: 1,
      revisions: [
        {
          id: 'past',
          effectiveFrom: addCalendarDays(today, -1),
          timezone: 'Europe/Oslo',
          shifts: [],
          exceptions: [],
        },
      ],
    };
    const source = {
      ...structuredClone(asset),
      model: { ...structuredClone(asset.model), productionCalendar: calendar },
    };
    TestBed.inject(ThingsBoardFactoryApi).loadMachine = () => of(source);
    const page = await harness.navigateByUrl(
      `/machines/${asset.id}/edit?tab=calendar`,
      MachineEditorPage,
    );
    const editor = harness.routeDebugElement!.query(By.directive(MachineCalendar))
      .componentInstance as MachineCalendar;
    editor['draft'].set({
      ...structuredClone(calendar.revisions[0]!),
      id: 'future',
      effectiveFrom: addCalendarDays(today, 1),
    });
    await harness.fixture.whenStable();
    expect(page.hasUnsavedChanges()).toBe(true);
    expect(await TestBed.inject(Router).navigateByUrl('/reports')).toBe(false);
    page['form'].controls.manufacturer.setValue('Keep this identity draft');
    const pending = new Subject<ProductionCalendar>();
    saveCalendar.mockReturnValue(pending);
    editor['save']();
    await harness.fixture.whenStable();
    expect(page['saving']()).toBe(true);
    expect(await TestBed.inject(Router).navigateByUrl('/reports')).toBe(false);
    const submitted = saveCalendar.mock.calls[0]![1] as ProductionCalendar;
    expect(saveCalendar).toHaveBeenCalledWith(asset.id, submitted, calendar);
    expect(save).not.toHaveBeenCalled();
    pending.next(submitted);
    pending.complete();
    await harness.fixture.whenStable();
    expect(page['saving']()).toBe(false);
    expect(editor.hasUnsavedChanges()).toBe(false);
    expect(page['productionCalendar']()).toEqual(submitted);
    expect(page['form'].controls.manufacturer.value).toBe('Keep this identity draft');
    page['discardIdentityChanges']();
    await harness.fixture.whenStable();
    expect(page.hasUnsavedChanges()).toBe(false);
    expect(await TestBed.inject(Router).navigateByUrl('/reports')).toBe(true);
  });
  async function openNameplate() {
    const source: FactoryAsset = {
      ...structuredClone(asset),
      model: {
        ...structuredClone(asset.model),
        identity: {
          manufacturer: 'Saved maker',
          nameplate: { schemaVersion: 1, productType: 'Mill', yearOfConstruction: '2020' },
        },
      },
    };
    TestBed.inject(ThingsBoardFactoryApi).loadMachine = () => of(structuredClone(source));
    const page = await harness.navigateByUrl(
      `/machines/${asset.id}/edit?tab=nameplate&returnTo=%2Freports`,
      MachineEditorPage,
    );
    const editor = harness.routeDebugElement!.query(By.directive(AssetNameplateEditor))
      .componentInstance as AssetNameplateEditor;
    return { page, editor, source };
  }
  it('waits for verified nameplate save and preserves unrelated identity drafts and model sections', async () => {
    const { page, editor, source } = await openNameplate();
    page['form'].controls.manufacturer.setValue('Unsaved manufacturer');
    editor['form'].controls.productType.setValue('Updated mill');
    const pending = new Subject<FactoryAsset>();
    save.mockReturnValue(pending);
    editor['submit']();
    await harness.fixture.whenStable();
    const submitted = save.mock.calls[0]![0] as FactoryAsset;
    expect(submitted.model).toEqual({
      ...source.model,
      identity: {
        ...source.model.identity,
        nameplate: { ...source.model.identity.nameplate, productType: 'Updated mill' },
      },
    });
    expect(page['saving']()).toBe(true);
    expect(notices.success).not.toHaveBeenCalled();
    expect(await TestBed.inject(Router).navigateByUrl('/reports')).toBe(false);
    pending.next({ ...submitted, id: asset.id });
    pending.complete();
    await harness.fixture.whenStable();
    expect(notices.success).toHaveBeenCalledWith('Nameplate saved.');
    expect(editor.hasUnsavedChanges()).toBe(false);
    expect(page['form'].controls.manufacturer.value).toBe('Unsaved manufacturer');
    page['discardIdentityChanges']();
    await harness.fixture.whenStable();
    expect(await TestBed.inject(Router).navigateByUrl('/reports')).toBe(true);
  });
  it('keeps a failed nameplate draft protected and discards it without a second write', async () => {
    const { page, editor } = await openNameplate();
    editor['form'].controls.productType.setValue('Keep this draft');
    save.mockReturnValue(throwError(() => new Error('Nameplate save denied')));
    editor['submit']();
    await harness.fixture.whenStable();
    expect(page['error']()).toContain('Nameplate save denied');
    expect(editor['form'].controls.productType.value).toBe('Keep this draft');
    expect(notices.success).not.toHaveBeenCalled();
    expect(await TestBed.inject(Router).navigateByUrl('/reports')).toBe(false);
    editor['discard']();
    await harness.fixture.whenStable();
    expect(editor['form'].controls.productType.value).toBe('Mill');
    expect(page.hasUnsavedChanges()).toBe(false);
    expect(save).toHaveBeenCalledOnce();
    expect(await TestBed.inject(Router).navigateByUrl('/reports')).toBe(true);
  });
  it('keeps native asset-edit and app-configuration guards intact', async () => {
    access.canEditAsset.mockResolvedValue(false);
    await harness.navigateByUrl(`/machines/${asset.id}/edit`);
    expect(TestBed.inject(Router).url).toBe('/machines');
    await harness.navigateByUrl('/configuration');
    expect(TestBed.inject(Router).url).toBe('/overview');
    expect(save).not.toHaveBeenCalled();
  });
});
