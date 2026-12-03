import { DashboardEditorToolbar } from './dashboard-editor-toolbar';
import { DashboardWidgetLibrary } from './dashboard-widget-library';
import { DashboardEditorCanvas } from './dashboard-editor-canvas';
import { DashboardWidgetProperties } from './dashboard-widget-properties';
import { createDashboardWidget } from './dashboard-widget-draft';
import { dashboardWidgetOptions, isGaugeWidget } from './dashboard-widget-options';
import { EngineeringEditorHeader } from '../../shared/ui/engineering-editor-header';
import { WorkflowReturn } from '../../core/layout/workflow-return';
import { duplicateWidget } from '../model/dashboard-copy.js';
import { DraftHistory } from '../model/draft-history.js';
import { AssetNavigationContext } from '../../core/layout/asset-navigation-context.js';
import { RemoveWidgetDialog } from './remove-widget-dialog.js';
import { MatDialog } from '@angular/material/dialog';
import { UnsavedChangesDialog } from '../../shared/ui/unsaved-changes-dialog.js';
import { OperationNotifications } from '../../shared/ui/operation-snackbar.js';
import { parseFactoryModel } from '../model/factory-model-validator.js';
import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  DestroyRef,
  computed,
  inject,
  HostListener,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import {
  DASHBOARD_COLUMNS,
  layoutsOverlap,
  normalizeDashboardLayout,
} from '../model/dashboard-layout.js';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute } from '@angular/router';
import { catchError, filter, firstValueFrom, map, merge, of, switchMap, tap } from 'rxjs';
import { ThingsBoardFactoryApi } from '../../core/api/thingsboard-factory-api.js';
import type {
  DashboardWidgetType,
  DashboardWidgetLayout,
  FactoryAsset,
  MachineDashboardWidget,
  TelemetryDefinition,
} from '../model/factory-model.js';

@Component({
  selector: 'factory-dashboard-builder',
  imports: [
    EngineeringEditorHeader,
    MatButtonModule,
    DashboardEditorToolbar,
    DashboardWidgetLibrary,
    DashboardEditorCanvas,
    DashboardWidgetProperties,
  ],
  templateUrl: './dashboard-builder.html',
  styleUrl: './dashboard-builder.scss',
})
export class DashboardBuilderPage {
  protected readonly workflow = inject(WorkflowReturn);
  readonly context = input<{ assetId: string; dashboardId: string } | null>(null);
  readonly saved = output<FactoryAsset>();
  readonly cancelled = output<void>();
  readonly busy = output<boolean>();
  private readonly contextChanges = toObservable(this.context);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private settingsTrigger: HTMLElement | null = null;
  protected readonly cameras = computed(
    () => this.machine()?.model.capabilities.cameraMonitoring?.cameras ?? [],
  );
  private readonly assetNavigation = inject(AssetNavigationContext);
  private readonly api = inject(ThingsBoardFactoryApi);
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(OperationNotifications);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly nextWidgetId = signal(0);
  private removalPending = false;
  private readonly history = new DraftHistory<{
    name: string;
    widgets: MachineDashboardWidget[];
  }>();
  private readonly historyRevision = signal(0);
  protected readonly canUndo = computed(() => {
    this.historyRevision();
    return this.history.canUndo;
  });
  protected readonly canRedo = computed(() => {
    this.historyRevision();
    return this.history.canRedo;
  });
  private snapshot() {
    return { name: this.dashboardName(), widgets: this.widgets() };
  }
  private recordChange(group = '') {
    this.history.record(this.snapshot(), group);
    this.historyRevision.update((value) => value + 1);
  }
  protected rename(value: string) {
    if (this.saving()) return;
    this.dashboardName.set(value);
    this.recordChange('dashboard-name');
  }
  protected restoreHistory(direction: 'undo' | 'redo') {
    if (this.loading() || this.saving() || this.removalPending) return;
    const snapshot = this.history[direction]();
    if (!snapshot) return;
    this.dashboardName.set(snapshot.name);
    this.widgets.set(snapshot.widgets);
    if (!snapshot.widgets.some((widget) => widget.id === this.selectedId()))
      this.closeWidgetSettings();
    this.error.set('');
    this.historyRevision.update((value) => value + 1);
  }
  @HostListener('document:keydown', ['$event'])
  protected historyShortcut(event: KeyboardEvent) {
    const target = event.target;
    if (
      !(target instanceof HTMLElement) ||
      !this.host.nativeElement.contains(target) ||
      target.closest('input, textarea, select, [contenteditable], [role="dialog"]') ||
      !(event.ctrlKey || event.metaKey) ||
      event.altKey
    )
      return;
    const key = event.key.toLowerCase();
    if (key !== 'z' && key !== 'y') return;
    const direction = key === 'y' || event.shiftKey ? 'redo' : 'undo';
    if (direction === 'undo' ? this.canUndo() : this.canRedo()) {
      event.preventDefault();
      this.restoreHistory(direction);
    }
  }

  protected readonly machine = signal<FactoryAsset | null>(null);
  protected readonly dashboardId = signal('');
  protected readonly dashboardName = signal('');
  protected readonly widgets = signal<MachineDashboardWidget[]>([]);
  protected readonly selectedId = signal<string | null>(null);
  protected readonly paletteCollapsed = signal(true);
  protected readonly paletteQuery = signal('');
  protected readonly settingsOpen = signal(false);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected readonly selectedWidget = computed(
    () => this.widgets().find((item) => item.id === this.selectedId()) ?? null,
  );
  protected readonly signals = computed(() => this.machine()?.model.telemetry ?? []);
  protected readonly palette = computed(() => dashboardWidgetOptions(this.machine()));

  constructor() {
    merge(
      this.route.paramMap.pipe(
        filter(() => !this.context()),
        map((params) => ({ id: params.get('assetId'), dashboardId: params.get('dashboardId') })),
      ),
      this.contextChanges.pipe(
        filter((context) => context !== null),
        map((context) => ({ id: context.assetId, dashboardId: context.dashboardId })),
      ),
    )
      .pipe(
        filter(
          (params): params is { id: string; dashboardId: string } =>
            !!params.id && !!params.dashboardId,
        ),
        tap(() => {
          this.loading.set(true);
          this.error.set('');
        }),
        switchMap(({ id, dashboardId }) =>
          this.api.loadMachine(id).pipe(
            map((machine) => ({ machine, dashboardId, error: '' })),
            catchError(() =>
              of({ machine: null, dashboardId, error: 'Could not load this asset.' }),
            ),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(({ machine, dashboardId, error }) => {
        this.loading.set(false);
        if (!machine) {
          this.error.set(error);
          return;
        }
        const dashboard = machine.model.presentation.dashboards.find(
          (item) => item.id === dashboardId,
        );
        if (!dashboard) {
          this.machine.set(null);
          this.error.set('Dashboard not found on this asset.');
          return;
        }
        this.machine.set(machine);
        this.assetNavigation.publish(machine.id, machine.label || machine.name);
        this.dashboardId.set(dashboard.id);
        this.dashboardName.set(dashboard.name);
        const widgets = dashboard.widgets;
        this.widgets.set(normalizeDashboardLayout(widgets));
        this.history.reset(this.snapshot());
        this.historyRevision.update((value) => value + 1);
        this.paletteCollapsed.set(widgets.length > 0);
        this.paletteQuery.set('');
        this.selectedId.set(null);
        this.settingsOpen.set(false);
      });
  }

  protected addWidget(type: DashboardWidgetType, layout?: DashboardWidgetLayout): void {
    if (this.saving()) return;
    const machine = this.machine();
    if (!machine) return;
    const widget = createDashboardWidget(machine, type, this.nextWidgetId() + 1, layout);
    if (!widget) {
      this.notice.set(
        type === 'camera'
          ? 'Register a camera on the asset first.'
          : type === 'gauge'
            ? 'Add a numeric measurement to this asset first.'
            : 'Configure this signal on the asset first.',
      );
      return;
    }
    if (type !== 'camera') this.nextWidgetId.update((value) => value + 1);
    this.widgets.update((items) => normalizeDashboardLayout([...items, widget]));
    this.recordChange();
    this.selectedId.set(widget.id);
    this.settingsOpen.set(type === 'camera');
    if (type !== 'camera') this.notice.set('');
  }

  protected dropWidget(drop: { type: DashboardWidgetType; layout: DashboardWidgetLayout }): void {
    if (this.palette().some((option) => option.type === drop.type))
      this.addWidget(drop.type, drop.layout);
  }

  protected gridChanged(): void {
    this.widgets.update((items) => [...items]);
    this.recordChange();
  }

  protected openWidgetSettings(id: string): void {
    if (!this.widgets().some((item) => item.id === id)) return;
    this.settingsTrigger = this.host.nativeElement.ownerDocument.activeElement as HTMLElement;
    this.selectedId.set(id);
    this.settingsOpen.set(true);
    afterNextRender(
      () => {
        this.host.nativeElement.querySelector<HTMLButtonElement>('.settings-close')?.focus();
      },
      { injector: this.injector },
    );
  }

  protected selectCamera(id: string): void {
    const camera = this.cameras().find((item) => item.id === id);
    if (camera) this.updateWidget({ cameraSourceId: id, title: camera.name });
  }

  protected closeWidgetSettings(): void {
    this.settingsOpen.set(false);
    this.selectedId.set(null);
    if (this.settingsTrigger?.isConnected) this.settingsTrigger.focus();
    this.settingsTrigger = null;
  }

  @HostListener('document:keydown.escape')
  protected closeSettingsOnEscape(): void {
    if (this.settingsOpen()) this.closeWidgetSettings();
  }

  protected updateLayout(key: keyof DashboardWidgetLayout, value: string): void {
    const widget = this.selectedWidget();
    if (!widget?.layout) return;
    const number = Number(value);
    const minimum = key === 'cols' || key === 'rows' ? 4 : 0;
    const layout = { ...widget.layout, [key]: number };
    if (
      !Number.isSafeInteger(number) ||
      number < minimum ||
      layout.x + layout.cols > DASHBOARD_COLUMNS ||
      layout.y + layout.rows > 2000 ||
      this.widgets().some(
        (other) => other.id !== widget.id && other.layout && layoutsOverlap(layout, other.layout),
      )
    ) {
      this.error.set('Choose a position and size that fit an empty grid area.');
      return;
    }
    this.updateWidget({ layout });
  }

  protected moveWithKeyboard(event: KeyboardEvent, widget: MachineDashboardWidget): void {
    if (!widget.layout || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key))
      return;
    event.preventDefault();
    if (this.selectedId() !== widget.id) this.settingsOpen.set(false);
    this.selectedId.set(widget.id);
    const key = event.key === 'ArrowLeft' || event.key === 'ArrowRight' ? 'x' : 'y';
    const delta = event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 1;
    this.updateLayout(key, String(widget.layout[key] + delta));
  }

  protected setAvailabilityTarget(value: string): void {
    if (value === '') {
      this.updateWidget({ availabilityTarget: undefined });
      return;
    }
    const target = Number(value);
    if (!Number.isFinite(target) || target < 0 || target > 100) {
      this.error.set('Enter a target between 0 and 100%.');
      return;
    }
    this.updateWidget({ availabilityTarget: target });
  }

  protected updateWidget(patch: Partial<MachineDashboardWidget>): void {
    const id = this.selectedId();
    if (!id || this.saving()) return;
    this.error.set('');
    this.widgets.update((items) =>
      items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
    this.recordChange(`widget:${id}:${Object.keys(patch).sort().join(',')}`);
  }

  protected chooseSignal(signalId: string): void {
    const item = this.signals().find((candidate) => candidate.id === signalId);
    if (!item) return;
    const patch: Partial<MachineDashboardWidget> = { signalId };
    patch.min = undefined;
    patch.max = undefined;
    this.updateWidget(patch);
  }

  protected duplicateSelectedWidget(): void {
    if (this.saving() || this.removalPending || !this.selectedId()) return;
    const id = `widget-${crypto.randomUUID()}`;
    const widgets = duplicateWidget(this.widgets(), this.selectedId()!, id);
    if (!widgets) {
      this.warnBeforeSave('There is no free grid area for this copy.');
      return;
    }
    this.widgets.set(widgets);
    this.recordChange();
    this.openWidgetSettings(id);
  }

  protected removeWidget(id: string): void {
    const widget = this.widgets().find((item) => item.id === id);
    if (this.saving() || this.removalPending || !widget) return;
    this.removalPending = true;
    const dashboardId = this.dashboardId();
    this.dialog
      .open(RemoveWidgetDialog, {
        data: { title: widget.title },
        width: '420px',
        maxWidth: 'calc(100vw - 32px)',
      })
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((confirmed) => {
        this.removalPending = false;
        if (confirmed !== true || this.saving() || this.dashboardId() !== dashboardId) return;
        this.widgets.update((items) => items.filter((item) => item.id !== id));
        this.recordChange();
        if (this.selectedId() === id) this.closeWidgetSettings();
      });
  }

  private readonly isGauge = isGaugeWidget;
  private signalFor(widget: MachineDashboardWidget): TelemetryDefinition | null {
    return this.signals().find((item) => item.id === widget.signalId) ?? null;
  }

  protected save(): void {
    const machine = this.machine();
    if (!machine || this.saving()) return;
    if (!this.dashboardName().trim()) {
      this.warnBeforeSave('Enter a dashboard name.');
      return;
    }
    if (
      machine.model.presentation.dashboards.some(
        (dashboard) =>
          dashboard.id !== this.dashboardId() &&
          dashboard.name.trim().toLowerCase() === this.dashboardName().trim().toLowerCase(),
      )
    ) {
      this.warnBeforeSave('A dashboard with this name already exists.');
      return;
    }
    const invalidWidget = this.widgets().find(
      (widget) =>
        !widget.title.trim() ||
        (this.isGauge(widget.type) &&
          (widget.min ?? this.signalFor(widget)?.range?.min ?? 0) >=
            (widget.max ?? this.signalFor(widget)?.range?.max ?? 100)),
    );
    if (invalidWidget) {
      this.openWidgetSettings(invalidWidget.id);
      this.warnBeforeSave(
        !invalidWidget.title.trim()
          ? 'Enter a widget title.'
          : 'Make the gauge maximum greater than its minimum.',
      );
      return;
    }
    this.saving.set(true);
    this.busy.emit(true);
    this.error.set('');
    const updated: FactoryAsset = {
      ...machine,
      model: {
        ...machine.model,
        presentation: {
          ...machine.model.presentation,
          dashboards: machine.model.presentation.dashboards.map((dashboard) =>
            dashboard.id === this.dashboardId()
              ? {
                  ...dashboard,
                  schemaVersion: 2,
                  name: this.dashboardName().trim(),
                  widgets: this.widgets().map((widget) => ({
                    ...widget,
                    layout: widget.layout ? { ...widget.layout } : undefined,
                  })),
                }
              : dashboard,
          ),
        },
      },
    };
    try {
      parseFactoryModel(updated.model as unknown as Record<string, unknown>);
    } catch (error) {
      this.warnBeforeSave(error instanceof Error ? error.message : 'Invalid dashboard layout.');
      this.saving.set(false);
      this.busy.emit(false);
      return;
    }
    this.api
      .saveMachinePresentation(machine.id, updated.model.presentation, machine.model.presentation)
      .pipe(
        catchError((error: unknown) => {
          this.error.set(
            error instanceof Error ? error.message : 'Could not save dashboard layout.',
          );
          this.notifications.failure(this.error());
          return of(null);
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((saved) => {
        this.saving.set(false);
        this.busy.emit(false);
        if (!saved) return;
        this.machine.set(saved);
        this.dashboardName.set(this.dashboardName().trim());
        this.history.reset(this.snapshot());
        this.historyRevision.update((value) => value + 1);
        this.notifications.success('Dashboard saved.');
        if (this.context()) this.saved.emit(saved);
        else
          void this.workflow.returnTo('/dashboards/assets/' + saved.id + '/' + this.dashboardId());
      });
  }

  private warnBeforeSave(message: string): void {
    this.error.set(message);
    this.notifications.warning(message);
  }

  async canLeave(): Promise<boolean> {
    if (this.saving()) return false;
    if (!this.hasUnsavedChanges()) return true;
    return (
      (await firstValueFrom(
        this.dialog
          .open(UnsavedChangesDialog, { width: '420px', maxWidth: 'calc(100vw - 32px)' })
          .afterClosed(),
      )) === true
    );
  }

  protected async cancel(): Promise<void> {
    if (this.context()) {
      if (await this.canLeave()) this.cancelled.emit();
    } else
      void this.workflow.returnTo(
        this.machine()?.id
          ? '/dashboards/assets/' + this.machine()!.id + '/' + this.dashboardId()
          : '/dashboards',
      );
  }

  @HostListener('window:beforeunload', ['$event'])
  protected protectReload(event: BeforeUnloadEvent): void {
    if (!this.context() && (this.saving() || this.hasUnsavedChanges())) {
      event.preventDefault();
      event.returnValue = '';
    }
  }

  hasUnsavedChanges(): boolean {
    const dashboard = this.machine()?.model.presentation.dashboards.find(
      (item) => item.id === this.dashboardId(),
    );
    return (
      !!dashboard &&
      (this.dashboardName() !== dashboard.name ||
        JSON.stringify(this.widgets()) !==
          JSON.stringify(normalizeDashboardLayout(dashboard.widgets)))
    );
  }
}
