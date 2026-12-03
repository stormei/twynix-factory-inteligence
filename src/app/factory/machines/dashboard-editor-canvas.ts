import { Component, DestroyRef, inject, input, output } from '@angular/core';
import { Gridster, GridsterItem, type GridsterItemConfig } from 'angular-gridster2';
import { MatButtonModule } from '@angular/material/button';
import { CameraViewer } from '../../shared/camera/camera-viewer';
import { QudtCatalog } from '../../shared/qudt/qudt-catalog';
import { NumericWidget } from './numeric-widget';
import { AvailabilityWidget } from './availability-widget';
import { dashboardGridOptions } from './dashboard-grid-options';
import { isNumericWidget } from './dashboard-widget-options';
import type {
  DashboardWidgetType,
  DashboardWidgetLayout,
  MachineDashboardWidget,
  TelemetryDefinition,
} from '../model/factory-model';

@Component({
  selector: 'factory-dashboard-editor-canvas',
  imports: [
    Gridster,
    GridsterItem,
    MatButtonModule,
    CameraViewer,
    NumericWidget,
    AvailabilityWidget,
  ],
  templateUrl: './dashboard-editor-canvas.html',
  styleUrl: './dashboard-editor-canvas.scss',
  styles: ':host { display: contents; }',
})
export class DashboardEditorCanvas {
  readonly widgets = input.required<MachineDashboardWidget[]>();
  readonly signals = input.required<TelemetryDefinition[]>();
  readonly settingsOpen = input(false);
  readonly selectedId = input<string | null>(null);
  readonly error = input('');
  readonly notice = input('');
  readonly configureRequested = output<string>();
  readonly removeRequested = output<string>();
  readonly moveRequested = output<{ event: KeyboardEvent; widget: MachineDashboardWidget }>();
  readonly dropRequested = output<{ type: DashboardWidgetType; layout: DashboardWidgetLayout }>();
  readonly layoutChanged = output<void>();
  private readonly destroyRef = inject(DestroyRef);
  private readonly unitCatalog = inject(QudtCatalog);
  private pendingGridChange = false;
  protected readonly gridOptions = {
    ...dashboardGridOptions(true),
    enableEmptyCellDrop: true,
    emptyCellDropCallback: (event: DragEvent, item: GridsterItemConfig) => {
      const type = event.dataTransfer?.getData('application/x-factory-widget');
      if (type) {
        this.dropRequested.emit({
          type: type as DashboardWidgetType,
          layout: {
            x: item.x,
            y: item.y,
            cols: item.cols,
            rows: item.rows,
          },
        });
      }
    },
    itemChangeCallback: () => {
      // Gridster commits the dragged/resized widget and pushed neighbours synchronously.
      // Capture their final geometry together so Undo restores the complete gesture.
      if (this.pendingGridChange) return;
      this.pendingGridChange = true;
      queueMicrotask(() => {
        this.pendingGridChange = false;
        if (this.destroyRef.destroyed) return;
        this.layoutChanged.emit();
      });
    },
  };

  protected unitFor(widget: MachineDashboardWidget): string {
    const signal = this.signals().find((item) => item.id === widget.signalId);
    return this.unitCatalog.symbol(signal?.quantity?.unit) || signal?.key || 'No unit';
  }

  protected readonly isNumeric = isNumericWidget;
  protected signalFor(widget: MachineDashboardWidget): TelemetryDefinition | null {
    return this.signals().find((item) => item.id === widget.signalId) ?? null;
  }
}
