import { Component, DestroyRef, inject, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Gridster, GridsterItem } from 'angular-gridster2';
import { dashboardGridOptions } from '../machines/dashboard-grid-options';
import {
  SITE_WIDGET_TYPES,
  siteSummary,
  type SiteWidget,
  type SiteWidgetType,
} from '../model/site-dashboards';
import type { DashboardWidgetLayout, FactoryAsset } from '../model/factory-model';
import type {
  MachineMeasurementReading,
  TelemetryPoint,
} from '../../core/api/thingsboard-factory-api';
import type { MachineOverviewValue } from '../../core/realtime/thingsboard-entity-data';
import { SiteWidgetView } from './site-widget';
import { SiteSummary } from './site-summary';

/** Grid and rendering only. The page owns its draft; live reads are supplied explicitly. */
@Component({
  selector: 'factory-site-dashboard-canvas',
  imports: [MatButtonModule, Gridster, GridsterItem, SiteWidgetView, SiteSummary],
  templateUrl: './site-dashboard-canvas.html',
  styleUrls: ['./site-dashboard-text.scss', './site-dashboard-canvas.scss'],
  styles: ':host { display: contents; }',
})
export class SiteDashboardCanvas {
  readonly widgets = input.required<SiteWidget[]>();
  readonly editing = input(false);
  readonly saving = input(false);
  readonly selectedWidgetId = input<string | null>(null);
  readonly models = input.required<ReadonlyMap<string, FactoryAsset>>();
  readonly sourceErrors = input.required<ReadonlyMap<string, string>>();
  readonly readings = input.required<ReadonlyMap<string, MachineMeasurementReading>>();
  readonly rows = input.required<MachineOverviewValue[]>();
  readonly now = input.required<number>();
  readonly moveRequested = output<{ event: KeyboardEvent; widget: SiteWidget }>();
  readonly configureRequested = output<string>();
  readonly removeRequested = output<SiteWidget>();
  readonly dropRequested = output<{ type: SiteWidgetType; layout: DashboardWidgetLayout }>();
  readonly layoutChanged = output<void>();
  protected readonly summary = siteSummary;
  private readonly destroy = inject(DestroyRef);
  readonly gridOptions = dashboardGridOptions(false);
  readonly editGridOptions = {
    ...dashboardGridOptions(true),
    enableEmptyCellDrop: true,
    emptyCellDropCallback: (
      event: DragEvent,
      item: { x: number; y: number; cols: number; rows: number },
    ) => {
      const type = event.dataTransfer?.getData('application/x-site-widget');
      if (SITE_WIDGET_TYPES.includes(type as SiteWidgetType))
        this.dropRequested.emit({ type: type as SiteWidgetType, layout: item });
    },
    itemChangeCallback: () =>
      queueMicrotask(() => {
        if (!this.destroy.destroyed) this.layoutChanged.emit();
      }),
  };
  model(w: SiteWidget) {
    return w.assetId ? (this.models().get(w.assetId) ?? null) : null;
  }
  overview(w: SiteWidget) {
    return this.rows().find((a) => a.id === w.assetId) ?? null;
  }
  point(w: SiteWidget): TelemetryPoint | null {
    return this.readings().get((w.assetId ?? '') + '/' + w.measurementId)?.point ?? null;
  }
  sourceError(w: SiteWidget) {
    return (
      this.sourceErrors().get(w.assetId ?? '') ??
      this.readings().get((w.assetId ?? '') + '/' + w.measurementId)?.error ??
      ''
    );
  }
}
