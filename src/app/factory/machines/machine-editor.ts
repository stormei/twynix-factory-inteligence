import {
  measurementInvestigationId,
  measurementInvestigationQuery,
} from '../model/measurement-investigation';
import { AssetDashboardLaunchEditor } from './asset-dashboard-launch-editor';
import { AssetImageEditor } from './asset-image-editor';
import { EngineeringEditorHeader } from '../../shared/ui/engineering-editor-header';
import { WorkflowReturn } from '../../core/layout/workflow-return';
import { MeasurementAlarmDialog } from './measurement-alarm-dialog';
import { AuthSession } from '../../core/auth/auth-session';
import { AssetLocationActions } from '../organization/asset-location-actions';
import { LocationNavigationState } from '../organization/location-navigation-state';
import { locationPath } from '../model/equipment-hierarchy';
import {
  ASSET_STARTERS,
  configuredMachineMonitoring,
  usesMachineMonitoring,
  type MonitoringPurpose,
} from '../model/monitoring-profile.js';
import { AssetNameplateEditor } from './asset-nameplate-editor.js';
import type { AssetIdentity } from '../model/factory-model.js';
import type { AssetNameplate } from '../model/asset-nameplate.js';
import { TwynixAssetWorkspace } from '../../shared/ui/twynix-asset-workspace/twynix-asset-workspace';
import { AssetNavigationContext } from '../../core/layout/asset-navigation-context.js';
import { MachineCameraDialog } from './machine-camera-dialog.js';
import type { MachineCamera } from '../model/factory-model.js';
import { MachineSetupChecklist } from './machine-setup-checklist.js';
import { AvailabilitySetup } from './availability-setup.js';
import { MachineCalendar } from './machine-calendar.js';
import type { ProductionCalendar } from '../model/production-calendar.js';
import { createAssetDetailsForm } from './asset-details-form';
import { AssetDetailsSection } from './asset-details-section';
import { AssetCamerasSection } from './asset-cameras-section';
import { AssetAttributesSection } from './asset-attributes-section';
import { equipmentMetadataFromDraft } from '../model/equipment-context.js';
import { AssetMeasurementsSection } from './asset-measurements-section';
import { UnsavedChangesDialog } from '../../shared/ui/unsaved-changes-dialog.js';
import { OperationNotifications } from '../../shared/ui/operation-snackbar.js';
import { DOCUMENT } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  afterNextRender,
  ElementRef,
  Injector,
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  HostListener,
  viewChild,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { MachineAttributeDialog } from './machine-attribute-dialog.js';
import { MatButtonModule } from '@angular/material/button';
import {
  catchError,
  distinctUntilChanged,
  finalize,
  firstValueFrom,
  map,
  of,
  switchMap,
  throwError,
} from 'rxjs';
import { ThingsBoardFactoryApi } from '../../core/api/thingsboard-factory-api.js';
import type {
  FactoryAsset,
  FactoryModel,
  MachineDashboardDefinition,
  TelemetryDefinition,
} from '../model/factory-model.js';
import {
  validateMachineStateMapping,
  type MachineStateMapping,
} from '../model/machine-state-calculation.js';
import { parseFactoryModel } from '../model/factory-model-validator.js';
import { MachinePropertyTree, type MachinePropertyNode } from './machine-property-tree.js';
import type { TelemetrySelection } from '../telemetry/telemetry-source-picker.js';
import { MachineStateMappingEditor } from './machine-state-mapping-editor.js';
import {
  MachineMeasurementDialog,
  type NewMachineMeasurement,
} from './machine-measurement-dialog.js';

@Component({
  selector: 'factory-machine-editor',
  imports: [
    EngineeringEditorHeader,
    AssetDashboardLaunchEditor,
    AssetImageEditor,
    AssetNameplateEditor,
    TwynixAssetWorkspace,
    MatButtonModule,
    AssetDetailsSection,
    AssetCamerasSection,
    AssetAttributesSection,
    AssetMeasurementsSection,
    ReactiveFormsModule,
    MachineStateMappingEditor,
    MachinePropertyTree,
    MachineCalendar,
    AvailabilitySetup,
    MachineSetupChecklist,
  ],
  templateUrl: './machine-editor.html',
  styleUrls: ['./machine-editor.scss', './machine-editor-focus.scss'],
})
export class MachineEditorPage implements OnInit {
  protected readonly workflow = inject(WorkflowReturn);
  protected leaveEditor(): void {
    void this.workflow.returnTo(this.machineId() ? '/machines/' + this.machineId() : '/machines');
  }

  protected readonly access = inject(AuthSession);
  protected readonly canMoveAsset = inject(AuthSession).canConfigure;
  protected readonly locationMoves = inject(AssetLocationActions);
  private readonly locations = inject(LocationNavigationState);
  protected readonly assetLocationLabel = computed(() => {
    if (this.locations.loading()) return 'Loading location…';
    if (this.locations.error()) return 'Location unavailable';
    const parents = [
      ...new Set(
        this.locations
          .hierarchy()
          .links.filter((l) => l.child === this.machineId())
          .map((l) => l.parent),
      ),
    ];
    return parents.length
      ? parents.map((id) => locationPath(this.locations.hierarchy(), id)).join('; ')
      : 'No location shown';
  });
  private readonly assetNavigation = inject(AssetNavigationContext);
  private readonly api = inject(ThingsBoardFactoryApi);
  private readonly notifications = inject(OperationNotifications);
  private readonly dialog = inject(MatDialog);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  protected readonly savedPresentation = signal<FactoryModel['presentation']>({ dashboards: [] });
  private readonly dashboardLaunchEditor = viewChild(AssetDashboardLaunchEditor);
  private readonly imageEditor = viewChild(AssetImageEditor);
  protected dashboardLaunchSaved(machine: FactoryAsset): void {
    this.sourceMachine = this.sourceMachine
      ? {
          ...this.sourceMachine,
          model: { ...this.sourceMachine.model, presentation: machine.model.presentation },
        }
      : machine;
    this.savedPresentation.set(machine.model.presentation);
  }
  private sourceMachine: FactoryAsset | null = null;
  protected async configureMeasurementAlarm(): Promise<void> {
    const item = this.selectedMeasurement();
    if (!item || !this.machineId() || !this.access.canConfigure()) return;
    if (this.measurementDirty()) {
      this.notifications.warning(
        'Save or discard the measurement changes before configuring its alarm.',
      );
      return;
    }
    this.dialog.open(MeasurementAlarmDialog, {
      width: '560px',
      maxWidth: '95vw',
      data: {
        assetId: this.machineId(),
        measurementId: item.id,
        name: item.name,
        unit: item.quantity?.unit,
      },
    });
  }
  protected readonly savedIdentity = signal<AssetIdentity>({});
  private readonly nameplateEditor = viewChild(AssetNameplateEditor);
  protected saveNameplate(plate: AssetNameplate): void {
    const base = this.baseModel();
    this.persistSection('Nameplate', { ...base, identity: { ...base.identity, nameplate: plate } });
  }
  private identitySnapshot = '';
  private readonly measurementsSection = viewChild(AssetMeasurementsSection);
  protected readonly mappingEditor = viewChild(MachineStateMappingEditor);
  private readonly calendarEditor = viewChild(MachineCalendar);
  protected readonly productionCalendar = signal<ProductionCalendar | undefined>(undefined);
  protected calendarSaved(calendar: ProductionCalendar): void {
    this.productionCalendar.set(calendar);
    if (this.sourceMachine)
      this.sourceMachine = {
        ...this.sourceMachine,
        model: { ...this.sourceMachine.model, productionCalendar: calendar },
      };
  }
  protected readonly measurementNameTouched = signal(false);

  protected identityChanged(): boolean {
    return (
      !!this.identitySnapshot && JSON.stringify(this.form.getRawValue()) !== this.identitySnapshot
    );
  }
  protected discardIdentityChanges(): void {
    this.form.reset(JSON.parse(this.identitySnapshot));
    this.monitoringPurpose.set(this.form.controls.monitoringPurpose.value);
    this.error.set('');
  }

  hasUnsavedChanges(): boolean {
    return (
      !!this.dashboardLaunchEditor()?.hasUnsavedChanges() ||
      !!this.imageEditor()?.hasUnsavedChanges() ||
      !!this.nameplateEditor()?.hasUnsavedChanges() ||
      this.camerasDirty() ||
      this.calendarEditor()?.hasUnsavedChanges() ||
      this.measurementsDirty() ||
      !!this.measurementDisplayError() ||
      this.attributesDirty() ||
      (!!this.selectedMeasurement() && !this.measurementUnitValid()) ||
      (!!this.identitySnapshot &&
        JSON.stringify(this.form.getRawValue()) !== this.identitySnapshot) ||
      !!this.mappingEditor()?.hasUnsavedChanges()
    );
  }

  async canLeave(): Promise<boolean> {
    if (this.saving()) {
      this.notifications.warning('Wait for saving to finish.');
      return false;
    }
    if (!this.hasUnsavedChanges()) return true;
    return (
      (await firstValueFrom(
        this.dialog
          .open(UnsavedChangesDialog, {
            width: '420px',
            maxWidth: 'calc(100vw - 32px)',
            autoFocus: 'first-tabbable',
          })
          .afterClosed(),
      )) === true
    );
  }

  @HostListener('window:beforeunload', ['$event'])
  protected protectReload(event: BeforeUnloadEvent): void {
    if (this.saving() || this.hasUnsavedChanges()) {
      event.preventDefault();
      event.returnValue = '';
    }
  }

  protected readonly loading = signal(false);
  protected readonly loadFailed = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly machineId = signal('');
  protected readonly activeTab = signal(0);
  protected readonly sectionLabel = computed(() =>
    !this.machineId()
      ? ''
      : this.activeTab() === 10
        ? 'Opening dashboard'
        : this.propertyNodes().find((node) => node.tab === this.activeTab())?.label ||
          'Asset details',
  );
  private readonly editorHeader = viewChild(EngineeringEditorHeader, {
    read: ElementRef<HTMLElement>,
  });
  protected readonly monitoringPurpose = signal<MonitoringPurpose>('measurements');
  protected readonly machineFeaturesConfigured = signal(false);
  protected readonly starter = signal('general');
  protected readonly machineSetupVisible = computed(
    () => this.monitoringPurpose() === 'machine' || this.machineFeaturesConfigured(),
  );
  protected selectStarter(id: string): void {
    const preset = ASSET_STARTERS.find((item) => item.id === id);
    if (!preset || this.machineId()) return;
    this.starter.set(id);
    this.form.patchValue({
      equipmentType: preset.equipmentType,
      monitoringPurpose: preset.purpose,
    });
    this.monitoringPurpose.set(preset.purpose);
    this.form.markAsDirty();
  }
  protected selectMonitoringPurpose(purpose: MonitoringPurpose): void {
    if (this.machineFeaturesConfigured()) return;
    this.monitoringPurpose.set(purpose);
    this.form.controls.monitoringPurpose.setValue(purpose);
    this.form.markAsDirty();
  }
  protected readonly stateMapping = signal<MachineStateMapping | null>(null);
  protected readonly stateMappingValidated = signal(false);
  protected readonly additionalTelemetry = signal<TelemetryDefinition[]>([]);
  private readonly savedMeasurements = signal<TelemetryDefinition[]>([]);
  protected readonly measurementsDirty = computed(() => {
    const serialize = (items: TelemetryDefinition[]) =>
      JSON.stringify([...items].sort((a, b) => a.id.localeCompare(b.id)));
    return serialize(this.additionalTelemetry()) !== serialize(this.savedMeasurements());
  });
  protected readonly cameras = signal<MachineCamera[]>([]);
  private readonly savedCameras = signal<MachineCamera[]>([]);
  protected readonly camerasDirty = computed(
    () => JSON.stringify(this.cameras()) !== JSON.stringify(this.savedCameras()),
  );
  protected readonly usedCameraIds = computed(
    () =>
      new Set(
        this.cameras()
          .filter((camera) => this.cameraInUse(camera.id))
          .map((camera) => camera.id),
      ),
  );
  protected readonly selectedCamera = computed(
    () => this.cameras().find((c) => `camera:${c.id}` === this.selectedPropertyId()) ?? null,
  );
  private readonly savedDashboards = signal<MachineDashboardDefinition[]>([]);
  protected readonly selectedPropertyId = signal('details');
  protected readonly measurementUnitValid = signal(true);
  protected readonly measurementRemovalRequested = signal(false);
  protected readonly selectedMeasurement = computed(
    () =>
      this.additionalTelemetry().find(
        (item) => `measurement:${item.id}` === this.selectedPropertyId(),
      ) ?? null,
  );
  protected readonly canOpenMeasurementTrends = computed(
    () =>
      !!this.machineId() &&
      !!measurementInvestigationId(this.selectedMeasurement()?.id, this.savedMeasurements()),
  );
  protected openMeasurementTrends(): void {
    const id = this.selectedMeasurement()?.id;
    if (!id || !this.canOpenMeasurementTrends() || this.saving()) return;
    // The existing route leave guard owns unsaved-change confirmation.
    void this.router.navigate(['/machines', this.machineId()], {
      queryParams: measurementInvestigationQuery(
        id,
        this.savedMeasurements(),
        Date.now(),
        this.route.snapshot.queryParamMap.get('returnTo') ?? '/machines',
      ),
    });
  }
  protected readonly measurementDirty = computed(() => {
    const item = this.selectedMeasurement();
    return (
      !!item &&
      JSON.stringify(item) !==
        JSON.stringify(this.savedMeasurements().find((saved) => saved.id === item.id))
    );
  });
  protected readonly customAttributes = signal<Record<string, string | number | boolean>>({});
  private readonly savedAttributes = signal<Record<string, string | number | boolean>>({});
  protected readonly attributesDirty = computed(() => {
    const serialize = (value: Record<string, string | number | boolean>) =>
      JSON.stringify(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)));
    return serialize(this.customAttributes()) !== serialize(this.savedAttributes());
  });
  protected readonly attributeError = signal('');
  protected readonly attributeEntries = computed(() => Object.entries(this.customAttributes()));
  protected readonly propertyNodes = computed<MachinePropertyNode[]>(() => [
    { id: 'details', label: 'Asset details', icon: 'fa-circle-info', tab: 0 },
    ...(this.machineId()
      ? [
          {
            id: 'dashboard',
            label: 'Dashboard',
            icon: 'fa-table-cells',
            tab: 10,
            dirty: this.dashboardLaunchEditor()?.hasUnsavedChanges() ?? false,
          },
        ]
      : []),
    {
      id: 'nameplate',
      label: 'Nameplate & QR',
      icon: 'fa-qrcode',
      tab: 9,
      dirty: this.nameplateEditor()?.hasUnsavedChanges() ?? false,
    },
    {
      id: 'attributes',
      label: 'Attributes',
      dirty: this.attributesDirty(),
      icon: 'fa-tags',
      tab: 4,
      add: 'attribute',
      children: this.attributeEntries().map(([key]) => ({
        id: `attribute:${key}`,
        label: key,
        icon: 'fa-tag',
        tab: 4,
      })),
    },
    {
      id: 'measurements',
      label: 'Measurements',
      dirty: this.measurementsDirty(),
      icon: 'fa-wave-square',
      tab: 1,
      add: 'measurement',
      children: this.additionalTelemetry().map((item) => ({
        id: `measurement:${item.id}`,
        label: item.name,
        dirty:
          JSON.stringify(item) !==
          JSON.stringify(this.savedMeasurements().find((saved) => saved.id === item.id)),
        icon: 'fa-wave-square',
        tab: 1,
      })),
    },
    {
      id: 'cameras',
      label: 'Cameras',
      icon: 'fa-video',
      tab: 8,
      add: 'camera',
      dirty: this.camerasDirty(),
      children: this.cameras().map((camera) => ({
        id: `camera:${camera.id}`,
        label: camera.name,
        icon: 'fa-video',
        tab: 8,
      })),
    },
    ...(this.machineSetupVisible()
      ? [{ id: 'state', label: 'State monitoring', icon: 'fa-code-branch', tab: 2 }]
      : []),
    ...(this.machineSetupVisible()
      ? [
          {
            id: 'calendar',
            label: 'Calendar',
            icon: 'fa-calendar-days',
            tab: 7,
            dirty: this.calendarEditor()?.hasUnsavedChanges() ?? false,
          },
        ]
      : []),
  ]);
  protected readonly form = createAssetDetailsForm();

  ngOnInit(): void {
    this.route.paramMap
      .pipe(
        map((params) => params.get('assetId') ?? ''),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((id) => {
        if (id && id === this.machineId() && this.sourceMachine?.id === id) return;
        this.machineId.set(id);
        this.productionCalendar.set(undefined);
        this.cameras.set([]);
        this.savedCameras.set([]);
        this.monitoringPurpose.set('measurements');
        this.machineFeaturesConfigured.set(false);
        this.starter.set('general');
        this.stateMapping.set(null);
        this.stateMappingValidated.set(false);
        this.additionalTelemetry.set([]);
        this.customAttributes.set({});
        this.savedAttributes.set({});
        this.attributeError.set('');
        this.selectedPropertyId.set('details');
        this.savedDashboards.set([]);
        this.savedMeasurements.set([]);
        this.activeTab.set(0);
        this.error.set('');
        if (!id) {
          this.sourceMachine = null;
          this.form.reset({
            name: '',
            label: '',
            equipmentType: 'General asset',
            monitoringPurpose: 'measurements',
            category: '',
            manufacturer: '',
            model: '',
            serialNumber: '',
            description: '',
          });
          this.identitySnapshot = JSON.stringify(this.form.getRawValue());
          return;
        }
        this.sourceMachine = null;
        this.loadMachine(id);
      });
  }

  protected retryLoad(): void {
    const id = this.machineId();
    if (id && !this.loading()) this.loadMachine(id);
  }

  private loadMachine(id: string): void {
    this.error.set('');
    this.loadFailed.set(false);
    this.loading.set(true);
    this.api
      .loadMachine(id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (machine) => {
          this.sourceMachine = machine;
          this.savedIdentity.set(machine.model.identity);
          this.savedPresentation.set(machine.model.presentation);
          this.machineFeaturesConfigured.set(configuredMachineMonitoring(machine.model));
          this.monitoringPurpose.set(
            usesMachineMonitoring(machine.model) ? 'machine' : 'measurements',
          );
          this.assetNavigation.publish(machine.id, machine.label || machine.name);
          this.cameras.set(machine.model.capabilities.cameraMonitoring?.cameras ?? []);
          this.savedCameras.set(machine.cameraConfigurationPending ? [] : this.cameras());
          this.productionCalendar.set(machine.model.productionCalendar);
          this.form.reset();
          this.form.patchValue({
            name: machine.name,
            label: machine.label ?? '',
            monitoringPurpose: this.monitoringPurpose(),
            ...machine.model.identity,
          });
          this.identitySnapshot = JSON.stringify(this.form.getRawValue());
          this.customAttributes.set(machine.model.identity.attributes ?? {});
          this.savedAttributes.set(machine.model.identity.attributes ?? {});
          const managedSignalIds = new Set(
            [
              machine.model.capabilities.activityMonitoring?.active,
              machine.model.capabilities.stateMonitoring?.signal,
            ].filter((value): value is string => !!value),
          );
          this.additionalTelemetry.set(
            machine.model.telemetry.filter((item) => !managedSignalIds.has(item.id)),
          );
          this.savedMeasurements.set(this.additionalTelemetry());
          this.savedDashboards.set(machine.model.presentation.dashboards);
          const sections: Record<string, { tab: number; id: string }> = {
            details: { tab: 0, id: 'details' },
            dashboard: { tab: 10, id: 'dashboard' },
            nameplate: { tab: 9, id: 'nameplate' },
            state: { tab: 2, id: 'state' },
            attributes: { tab: 4, id: 'attributes' },
            measurements: { tab: 1, id: 'measurements' },
          };
          const section = sections[this.route.snapshot.queryParamMap.get('tab') || ''];
          if (section && (section.tab !== 2 || this.machineSetupVisible())) {
            this.activeTab.set(section.tab);
            this.selectedPropertyId.set(section.id);
          }
          if (this.route.snapshot.queryParamMap.get('tab') === 'cameras') {
            const id = this.route.snapshot.queryParamMap.get('camera');
            this.activeTab.set(8);
            this.selectedPropertyId.set(
              this.cameras().some((c) => c.id === id) ? `camera:${id}` : 'cameras',
            );
          }
          if (
            this.route.snapshot.queryParamMap.get('tab') === 'calendar' &&
            this.machineSetupVisible()
          ) {
            this.activeTab.set(7);
            this.selectedPropertyId.set('calendar');
          }
          const measurementId = this.route.snapshot.queryParamMap.get('measurement');
          const measurement = this.additionalTelemetry().find((item) => item.id === measurementId);
          if (measurement) {
            this.activeTab.set(1);
            this.selectedPropertyId.set(`measurement:${measurement.id}`);
          }
        },
        error: (error: unknown) => {
          this.error.set(this.describeError(error, 'Could not load asset.'));
          this.loadFailed.set(true);
        },
      });
  }

  protected readonly measurementDisplayError = signal('');
  protected updateMeasurementDisplay(
    field: 'min' | 'max' | 'decimals' | 'operatingMin' | 'operatingMax',
    event: Event,
  ): void {
    const item = this.selectedMeasurement();
    if (!item || this.saving()) return;
    const raw = (event.target as HTMLInputElement).value.trim();
    const value = raw ? Number(raw) : undefined;
    if (
      value !== undefined &&
      (!Number.isFinite(value) ||
        (field === 'decimals' && (!Number.isInteger(value) || value < 0 || value > 10)))
    ) {
      this.measurementDisplayError.set('Use a finite range and 0–10 decimal places.');
      return;
    }
    const updated = { ...item, range: { ...item.range } };
    if (field === 'operatingMin' || field === 'operatingMax') {
      updated.operatingBand = { ...item.operatingBand };
      const bound = field === 'operatingMin' ? 'min' : 'max';
      if (value === undefined) delete updated.operatingBand[bound];
      else updated.operatingBand[bound] = value;
      if (!Object.keys(updated.operatingBand).length) delete updated.operatingBand;
    } else if (field === 'decimals') {
      if (value === undefined) delete updated.decimals;
      else updated.decimals = value;
    } else if (value === undefined) delete updated.range[field];
    else updated.range[field] = value;
    if (!Object.keys(updated.range).length) delete (updated as TelemetryDefinition).range;
    this.measurementDisplayError.set(
      updated.operatingBand &&
        (updated.operatingBand.min === undefined ||
          updated.operatingBand.max === undefined ||
          updated.operatingBand.min >= updated.operatingBand.max)
        ? 'Set both operating band limits, with minimum below maximum.'
        : updated.range?.min !== undefined &&
            updated.range?.max !== undefined &&
            updated.range.min >= updated.range.max
          ? 'Minimum must be lower than maximum.'
          : '',
    );
    this.additionalTelemetry.update((items) =>
      items.map((signal) => (signal.id === item.id ? updated : signal)),
    );
  }

  protected saveCurrentTab(): void {
    if (this.loading() || this.saving() || this.activeTab() >= 5) return;
    this.error.set('');
    this.form.markAllAsTouched();
    if ((this.activeTab() === 0 || !this.sourceMachine) && this.form.invalid) {
      if (!this.form.controls.name.invalid)
        this.notifications.warning('Check the asset details before saving.');
      afterNextRender(
        () => {
          const field = this.document.querySelector<HTMLElement>(
            'factory-machine-editor [formControlName].ng-invalid',
          );
          if (field) {
            const disclosure = field.closest('details');
            if (disclosure) disclosure.open = true;
            field.focus();
          }
        },
        { injector: this.injector },
      );
      return;
    }
    if (this.activeTab() === 0) {
      this.persistSection('Asset details', this.buildModel(this.baseModel()));
      return;
    }
    if (this.activeTab() === 4) {
      const base = this.baseModel();
      this.persistSection('Attributes', {
        ...base,
        identity: { ...base.identity, attributes: this.customAttributes() },
      });
      return;
    }
    if (this.activeTab() === 1) {
      const item = this.selectedMeasurement();
      if (!item || !this.measurementUnitValid() || this.measurementDisplayError()) return;
      if (!item.name.trim()) {
        this.measurementNameTouched.set(true);
        this.notifications.warning('Enter a measurement name.');
        return;
      }
      const base = this.baseModel();
      const measurement = { ...item, name: item.name.trim() };
      const telemetry = base.telemetry.some((signal) => signal.id === item.id)
        ? base.telemetry.map((signal) => (signal.id === item.id ? measurement : signal))
        : [...base.telemetry, measurement];
      this.persistSection('Measurements', {
        ...base,
        telemetry,
      });
      return;
    }
    const mapping = this.stateMapping();
    const validation = mapping
      ? validateMachineStateMapping(mapping)
      : 'Choose a state source and map its values.';
    if (validation || !this.stateMappingValidated()) {
      this.warnBeforeSave(validation || 'Test the state mapping before saving.');
      return;
    }
    this.persistSection('State monitoring', this.buildStateModel(mapping!), mapping!);
  }

  private persistSection(
    section: string,
    model: FactoryModel,
    mapping?: MachineStateMapping,
    removedMeasurementId?: string,
  ): void {
    const value = this.form.getRawValue();
    if ((section === 'Asset details' || !this.sourceMachine) && !value.name.trim()) {
      this.warnBeforeSave('Enter a technical name.');
      this.form.controls.name.markAsTouched();
      return;
    }
    try {
      parseFactoryModel(model as unknown as Record<string, unknown>);
    } catch (error: unknown) {
      this.warnBeforeSave(error instanceof Error ? error.message : 'Factory model is invalid.');
      return;
    }
    const isNew = !this.machineId();
    const editIdentity = section === 'Asset details' || !this.sourceMachine;
    const savedName = editIdentity ? value.name.trim() : this.sourceMachine!.name;
    const savedLabel = editIdentity ? value.label.trim() : (this.sourceMachine!.label ?? '');
    const measurement = this.selectedMeasurement();
    const successMessage = isNew
      ? 'Asset created.'
      : removedMeasurementId
        ? 'Measurement deleted.'
        : section === 'Measurements' && measurement
          ? `Measurement ${this.savedMeasurements().some((item) => item.id === measurement.id) ? 'updated' : 'created'}.`
          : `${section} saved.`;
    let detailsSaved = false;
    this.saving.set(true);
    this.api
      .saveMachine({
        ...(this.machineId() ? { id: this.machineId() } : {}),
        name: savedName,
        ...(savedLabel ? { label: savedLabel } : {}),
        type: 'MACHINE',
        model,
      })
      .pipe(
        switchMap((machine) =>
          section === 'Cameras'
            ? this.api.loadMachine(machine.id).pipe(
                map((readback) => {
                  if (
                    JSON.stringify(readback.model.capabilities.cameraMonitoring) !==
                    JSON.stringify(model.capabilities.cameraMonitoring)
                  )
                    throw new Error('Camera configuration could not be verified. Retry saving.');
                  return readback;
                }),
              )
            : of(machine),
        ),
        switchMap((machine) => {
          detailsSaved = true;
          const saved: FactoryAsset = { ...machine, model };
          this.machineId.set(machine.id);
          this.sourceMachine = saved;
          return mapping
            ? this.api.saveMachineStateMapping(machine.id, mapping).pipe(map(() => saved))
            : of(saved);
        }),
        catchError((error: unknown) => {
          if (isNew && this.machineId())
            void this.router.navigate(['/machines', this.machineId(), 'edit'], {
              replaceUrl: true,
            });
          return throwError(() => error);
        }),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: (machine) => {
          this.sourceMachine = machine;
          this.savedIdentity.set(machine.model.identity);
          this.savedPresentation.set(machine.model.presentation);
          this.machineFeaturesConfigured.set(configuredMachineMonitoring(machine.model));
          if (editIdentity)
            this.monitoringPurpose.set(
              usesMachineMonitoring(machine.model) ? 'machine' : 'measurements',
            );
          this.assetNavigation.publish(machine.id, machine.label || machine.name);
          if (editIdentity) {
            this.form.reset();
            this.form.patchValue({
              name: machine.name,
              label: machine.label ?? '',
              monitoringPurpose: this.monitoringPurpose(),
              ...machine.model.identity,
            });
            this.identitySnapshot = JSON.stringify(this.form.getRawValue());
          }
          if (mapping) {
            this.mappingEditor()?.markSaved();
            this.machineFeaturesConfigured.set(true);
          }
          this.notifications.success(successMessage);
          this.error.set('');
          if (section === 'Cameras') {
            this.cameras.set(machine.model.capabilities.cameraMonitoring?.cameras ?? []);
            this.savedCameras.set(this.cameras());
          }
          if (section === 'Attributes')
            this.savedAttributes.set(machine.model.identity.attributes ?? {});
          if (section === 'Measurements') {
            const saved = this.additionalFromModel(machine.model);
            this.savedMeasurements.set(saved);
            if (removedMeasurementId) {
              this.additionalTelemetry.update((items) =>
                items.filter((item) => item.id !== removedMeasurementId),
              );
              this.measurementRemovalRequested.set(false);
              const next = this.additionalTelemetry()[0];
              this.focusProperty({
                id: next ? `measurement:${next.id}` : 'measurements',
                label: next?.name ?? 'Measurements',
                tab: 1,
                icon: 'fa-wave-square',
              });
            }
            const selectedId =
              removedMeasurementId ?? this.selectedPropertyId().slice('measurement:'.length);
            this.additionalTelemetry.update((items) =>
              items.map((item) =>
                item.id === selectedId
                  ? (saved.find((signal) => signal.id === item.id) ?? item)
                  : item,
              ),
            );
          }
          if (isNew)
            void this.router.navigate(['/machines', machine.id, 'edit'], { replaceUrl: true });
        },
        error: (error: unknown) => {
          const message = this.describeError(error, 'Could not save changes.');
          const partialSave = !!mapping && detailsSaved;
          const feedback = partialSave
            ? `Machine details saved; state mapping failed. ${message}`
            : message;
          this.error.set(feedback);
          if (partialSave) this.notifications.warning(feedback);
          else this.notifications.failure(feedback);
        },
      });
  }

  private warnBeforeSave(message: string): void {
    this.error.set(message);
    this.notifications.warning(message);
  }

  private baseModel(): FactoryModel {
    return (
      this.sourceMachine?.model ?? {
        schemaVersion: 1,
        identity: {},
        telemetry: [],
        capabilities: {},
        presentation: { dashboards: [], launchDashboard: null },
      }
    );
  }

  private buildModel(base: FactoryModel): FactoryModel {
    return { ...base, identity: this.identityFromForm() };
  }

  private identityFromForm(): FactoryModel['identity'] {
    const value = this.form.getRawValue();
    return {
      ...Object.fromEntries(
        Object.entries(this.baseModel().identity).filter(
          ([key]) =>
            ![
              'monitoringPurpose',
              'equipmentType',
              'category',
              'manufacturer',
              'model',
              'serialNumber',
              'description',
              'equipmentContext',
              'externalReferences',
            ].includes(key),
        ),
      ),
      monitoringPurpose: value.monitoringPurpose,
      ...(value.equipmentType ? { equipmentType: value.equipmentType } : {}),
      ...equipmentMetadataFromDraft(value.equipmentContext, value.externalReferences),
      ...Object.fromEntries(
        Object.entries({
          category: value.category,
          manufacturer: value.manufacturer,
          model: value.model,
          serialNumber: value.serialNumber,
          description: value.description,
        }).filter(([, fieldValue]) => fieldValue.trim().length > 0),
      ),
    };
  }

  private managedTelemetry(base: FactoryModel): TelemetryDefinition[] {
    const ids = new Set(
      [
        base.capabilities.activityMonitoring?.active,
        base.capabilities.stateMonitoring?.signal,
      ].filter((id): id is string => !!id),
    );
    return base.telemetry.filter(
      (item) =>
        ids.has(item.id) ||
        (item.entityId === undefined &&
          (item.key === 'machineActive' || item.key === 'machineState')),
    );
  }

  private buildStateModel(mapping: MachineStateMapping): FactoryModel {
    const base = this.baseModel();
    const telemetry = [...this.additionalFromModel(base)];
    const capabilities = { ...base.capabilities };
    const activeId = capabilities.activityMonitoring?.active ?? this.newActivitySignalId(telemetry);
    const previousActive = base.telemetry.find((item) => item.id === activeId);
    telemetry.push({
      ...previousActive,
      id: activeId,
      key: 'machineActive',
      name: previousActive?.name ?? 'Asset active',
      dataType: 'boolean',
      historize: previousActive?.historize ?? true,
      entityId: undefined,
    });
    capabilities.activityMonitoring = { enabled: true, label: 'Active time', active: activeId };

    const stateId = capabilities.stateMonitoring?.signal ?? this.newStateSignalId(telemetry);
    const previousState = base.telemetry.find((item) => item.id === stateId);
    telemetry.push({
      ...previousState,
      id: stateId,
      key: 'machineState',
      name: previousState?.name ?? 'Asset state',
      dataType: 'string',
      historize: previousState?.historize ?? true,
      entityId: undefined,
    });
    capabilities.stateMonitoring = { enabled: true, signal: stateId };
    return {
      schemaVersion: 1,
      ...(base.productionCalendar ? { productionCalendar: base.productionCalendar } : {}),
      identity: { ...base.identity, monitoringPurpose: 'machine' },
      telemetry,
      capabilities,
      presentation: base.presentation,
    };
  }

  private additionalFromModel(base: FactoryModel): TelemetryDefinition[] {
    const managedIds = new Set(
      [
        base.capabilities.activityMonitoring?.active,
        base.capabilities.stateMonitoring?.signal,
      ].filter((id): id is string => !!id),
    );
    return base.telemetry.filter(
      (item) =>
        !managedIds.has(item.id) &&
        !(
          item.entityId === undefined &&
          (item.key === 'machineActive' || item.key === 'machineState')
        ),
    );
  }

  protected stateMappingChanged(mapping: MachineStateMapping | null): void {
    this.stateMapping.set(mapping);
    this.stateMappingValidated.set(false);
  }

  protected stateMappingTested(tested: boolean): void {
    this.stateMappingValidated.set(tested);
  }

  private openMeasurementDialog(): void {
    this.dialog
      .open<
        MachineMeasurementDialog,
        { existing: TelemetryDefinition[]; machineId: string },
        NewMachineMeasurement
      >(MachineMeasurementDialog, {
        width: '1000px',
        maxWidth: 'calc(100vw - 32px)',
        maxHeight: 'calc(100vh - 32px)',
        autoFocus: 'input[aria-label="Search telemetry sources"]',
        restoreFocus: true,
        ariaLabelledBy: 'measurement-dialog-title',
        data: {
          existing: [...this.additionalTelemetry(), ...this.managedTelemetry(this.baseModel())],
          machineId: this.machineId(),
        },
      })
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((result) => {
        if (!result?.selection.key) return;
        const { selection, name, dataType, historize, metadata } = result;
        const baseId = `measurement_${
          selection
            .key!.toLowerCase()
            .replace(/[^a-z0-9]+/g, '_')
            .replace(/^_+|_+$/g, '') || 'signal'
        }`;
        const ids = new Set(
          [...this.additionalTelemetry(), ...this.baseModel().telemetry].map((item) => item.id),
        );
        let id = baseId;
        let suffix = 2;
        while (ids.has(id)) id = `${baseId}_${suffix++}`;
        this.additionalTelemetry.update((items) => [
          ...items,
          {
            id,
            key: selection.key!,
            name,
            dataType,
            historize,
            ...metadata,
            ...(selection.source.id !== this.machineId() ? { entityId: selection.source.id } : {}),
          },
        ]);
        this.selectProperty({
          id: `measurement:${id}`,
          label: name,
          icon: 'fa-wave-square',
          tab: 1,
        });
      });
  }

  protected removeSelectedMeasurement(): void {
    const item = this.selectedMeasurement();
    if (!item || this.saving()) return;
    if (!this.savedMeasurements().some((saved) => saved.id === item.id)) {
      this.discardMeasurementChanges();
      this.measurementRemovalRequested.set(false);
      return;
    }
    const base = this.baseModel();
    this.persistSection(
      'Measurements',
      { ...base, telemetry: base.telemetry.filter((signal) => signal.id !== item.id) },
      undefined,
      item.id,
    );
  }

  protected updateMeasurement(patch: Partial<TelemetryDefinition>): void {
    const item = this.selectedMeasurement();
    if (!item || this.saving()) return;
    this.error.set('');
    this.additionalTelemetry.update((items) =>
      items.map((signal) => (signal.id === item.id ? { ...signal, ...patch } : signal)),
    );
  }

  protected changeMeasurementSource(selection: TelemetrySelection): void {
    if (!selection.key) return;
    const item = this.selectedMeasurement();
    if (
      [...this.additionalTelemetry(), ...this.managedTelemetry(this.baseModel())].some(
        (signal) =>
          signal.id !== item?.id &&
          signal.key === selection.key &&
          (signal.entityId ?? this.machineId()) === selection.source.id,
      )
    ) {
      this.error.set('This signal is already configured on the asset.');
      return;
    }
    this.updateMeasurement({
      key: selection.key,
      entityId: selection.source.id === this.machineId() ? undefined : selection.source.id,
    });
  }

  protected discardMeasurementChanges(): void {
    const item = this.selectedMeasurement();
    if (!item) return;
    const saved = this.savedMeasurements().find((signal) => signal.id === item.id);
    this.measurementsSection()?.resetDraft(saved);
    this.measurementDisplayError.set('');
    this.measurementNameTouched.set(false);
    this.additionalTelemetry.update((items) =>
      saved
        ? items.map((signal) => (signal.id === item.id ? saved : signal))
        : items.filter((signal) => signal.id !== item.id),
    );
    if (!saved)
      this.selectProperty({
        id: 'measurements',
        label: 'Measurements',
        tab: 1,
        icon: 'fa-wave-square',
      });
    this.error.set('');
  }

  protected measurementSource(item: TelemetryDefinition): string {
    return item.entityId ? `ThingsBoard entity · ${item.entityId}` : 'This asset';
  }

  protected selectSetupProperty(id: string): void {
    if (id === 'dashboards') {
      void this.router.navigate(['/dashboards/assets', this.machineId()]);
      return;
    }
    const node = this.propertyNodes().find((item) => item.id === id);
    if (node) void this.selectProperty(node);
  }

  protected async selectProperty(node: MachinePropertyNode): Promise<void> {
    if (this.saving()) return;
    if (node.id === 'cameras' && this.cameras().length) {
      const camera = this.cameras()[0]!;
      this.focusProperty({ ...node, id: `camera:${camera.id}`, label: camera.name });
      return;
    }
    if (node.id === 'measurements' && this.additionalTelemetry().length) {
      const item = this.additionalTelemetry()[0]!;
      this.focusProperty({ ...node, id: `measurement:${item.id}`, label: item.name });
      return;
    }
    this.error.set('');
    this.measurementRemovalRequested.set(false);
    this.focusProperty(node);
  }

  private focusProperty(node: MachinePropertyNode): void {
    this.measurementNameTouched.set(false);
    this.measurementDisplayError.set('');
    this.activeTab.set(node.tab);
    this.selectedPropertyId.set(node.id);
    if (this.machineId()) {
      const tabs: Record<number, string> = {
        0: 'details',
        1: 'measurements',
        2: 'state',
        4: 'attributes',
        7: 'calendar',
        8: 'cameras',
        9: 'nameplate',
        10: 'dashboard',
      };
      void this.router.navigate([], {
        relativeTo: this.route,
        replaceUrl: true,
        queryParamsHandling: 'merge',
        queryParams: {
          tab: tabs[node.tab] || 'details',
          measurement: node.id.startsWith('measurement:') ? node.id.slice(12) : null,
          camera: node.id.startsWith('camera:') ? node.id.slice(7) : null,
          action: null,
        },
      });
    }
    if (!node.id.includes(':')) {
      afterNextRender(() => this.editorHeader()?.nativeElement.scrollIntoView({ block: 'start' }), {
        injector: this.injector,
      });
    }
    if (node.id.includes(':')) {
      afterNextRender(
        () => {
          const row = this.document.getElementById(`property-${node.id}`);
          row?.scrollIntoView({ block: 'nearest' });
          row
            ?.querySelector<HTMLElement>('input:not([type=radio]):not([type=checkbox]), select')
            ?.focus({ preventScroll: true });
        },
        { injector: this.injector },
      );
    }
  }

  protected async addFromTree(kind: 'attribute' | 'measurement' | 'camera'): Promise<void> {
    if (this.saving()) return;
    const ids = {
      camera: 'cameras',
      attribute: 'attributes',
      measurement: 'measurements',
    } as const;
    const node = this.propertyNodes().find((item) => item.id === ids[kind]);
    if (!node) return;
    // Reuse guarded navigation so the tree, breadcrumb and URL agree even after Cancel.
    await this.selectProperty(node);
    if (this.saving() || this.activeTab() !== node.tab) return;
    if (kind === 'camera') this.configureCamera();
    else if (kind === 'attribute') this.openAttributeDialog();
    else if (kind === 'measurement') this.openMeasurementDialog();
  }

  protected configureCamera(camera?: MachineCamera): void {
    if (this.saving()) return;
    if (!camera && this.cameras().length >= 16) {
      this.notifications.warning('An asset can have up to 16 cameras.');
      return;
    }
    this.dialog
      .open<
        MachineCameraDialog,
        { camera?: MachineCamera; existing: MachineCamera[] },
        MachineCamera
      >(MachineCameraDialog, {
        data: { camera, existing: this.cameras() },
        width: '520px',
        maxWidth: 'calc(100vw - 32px)',
      })
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((result) => {
        if (!result || this.saving()) return;
        this.cameras.update((items) =>
          items.some((c) => c.id === result.id)
            ? items.map((c) => (c.id === result.id ? result : c))
            : [...items, result],
        );
        this.focusProperty({
          id: `camera:${result.id}`,
          label: result.name,
          tab: 8,
          icon: 'fa-video',
        });
      });
  }
  protected cameraInUse(id: string): boolean {
    return this.savedDashboards().some((d) =>
      d.widgets.some((w) => w.type === 'camera' && w.cameraSourceId === id),
    );
  }
  protected removeCamera(id: string): void {
    if (this.saving()) return;
    if (this.cameraInUse(id)) {
      this.notifications.warning('Remove this camera’s dashboard widgets first.');
      return;
    }
    this.cameras.update((items) => items.filter((c) => c.id !== id));
    this.selectedPropertyId.set('cameras');
  }
  protected discardCameras(): void {
    this.cameras.set([...this.savedCameras()]);
    this.error.set('');
  }
  protected saveCameras(): void {
    if (this.saving() || this.loading()) return;
    const base = this.baseModel();
    this.persistSection('Cameras', {
      ...base,
      capabilities: { ...base.capabilities, cameraMonitoring: { cameras: this.cameras() } },
    });
  }

  private openAttributeDialog(): void {
    if (this.saving()) return;
    if (this.attributeEntries().length >= 50) {
      this.attributeError.set('An asset can have up to 50 custom attributes.');
      return;
    }
    this.dialog
      .open(MachineAttributeDialog, {
        width: '480px',
        maxWidth: 'calc(100vw - 32px)',
        autoFocus: '#attribute-key',
        restoreFocus: true,
        ariaLabelledBy: 'attribute-dialog-title',
        data: { keys: Object.keys(this.customAttributes()) },
      })
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((attribute) => {
        if (!attribute) return;
        this.customAttributes.update((items) => ({ ...items, [attribute.key]: attribute.value }));
        this.attributeError.set('');
        this.selectProperty({
          id: `attribute:${attribute.key}`,
          label: attribute.key,
          icon: 'fa-tag',
          tab: 4,
        });
      });
  }

  protected discardAttributeChanges(): void {
    this.customAttributes.set({ ...this.savedAttributes() });
    this.attributeError.set('');
    this.selectedPropertyId.set('attributes');
  }

  protected updateAttribute(key: string, value: string | number | boolean, event: Event): void {
    const input = event.target as HTMLInputElement;
    let updated: string | number | boolean = input.value;
    if (typeof value === 'boolean') updated = input.value === 'true';
    if (typeof value === 'number') {
      if (!input.value.trim() || !Number.isFinite(Number(input.value))) {
        this.attributeError.set('Enter a valid number.');
        input.value = String(value);
        return;
      }
      updated = Number(input.value);
    }
    this.customAttributes.update((items) => ({ ...items, [key]: updated }));
    this.attributeError.set('');
  }

  protected removeAttribute(key: string): void {
    this.customAttributes.update((items) =>
      Object.fromEntries(Object.entries(items).filter(([item]) => item !== key)),
    );
    this.selectedPropertyId.set('attributes');
  }

  private newActivitySignalId(telemetry: TelemetryDefinition[]): string {
    let id = 'activityMonitoringSignal';
    while (telemetry.some((item) => item.id === id)) id = `_${id}`;
    return id;
  }

  private newStateSignalId(telemetry: TelemetryDefinition[]): string {
    let id = 'machineStateSignal';
    while (telemetry.some((item) => item.id === id)) id = `_${id}`;
    return id;
  }

  private describeError(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 0) return 'TwynIX is unavailable.';
      if (error.status === 401) return 'Session expired. Sign in again.';
      if (error.status === 403) return 'You do not have permission to edit assets.';
      const detail =
        typeof error.error === 'string'
          ? error.error
          : error.error && typeof error.error.message === 'string'
            ? error.error.message
            : error.error && typeof error.error.error === 'string'
              ? error.error.error
              : error.error && typeof error.error.detail === 'string'
                ? error.error.detail
                : '';
      if (detail) return detail.slice(0, 220);
      if (error.status >= 500) {
        const endpoint = error.url?.replace(/^https?:\/\/[^/]+/, '').split('?')[0] ?? '';
        return `ThingsBoard could not complete the request (HTTP ${error.status}${endpoint ? ` · ${endpoint}` : ''}).`;
      }
      return `${fallback} (HTTP ${error.status}).`;
    }
    return error instanceof Error ? error.message : fallback;
  }
}
