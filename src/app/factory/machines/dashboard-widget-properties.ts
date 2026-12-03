import { Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';
import { QudtUnitSymbol } from '../../shared/qudt/qudt-unit-symbol';
import {
  dashboardWidgetTypeLabel,
  isGaugeWidget,
  isNumericWidget,
} from './dashboard-widget-options';
import type {
  DashboardWidgetLayout,
  MachineDashboardWidget,
  MachineCamera,
  TelemetryDefinition,
} from '../model/factory-model';

/** Stateless inspector: selecting and saving drafts belongs to the dashboard editor. */
@Component({
  selector: 'factory-dashboard-widget-properties',
  imports: [FormsModule, MatButtonModule, MatInputModule, QudtUnitSymbol],
  templateUrl: './dashboard-widget-properties.html',
  styleUrls: [
    './dashboard-editor-panel.scss',
    './dashboard-builder-properties.scss',
    './dashboard-widget-properties.scss',
  ],
  styles: ':host { display: contents; }',
})
export class DashboardWidgetProperties {
  readonly selectedWidget = input.required<MachineDashboardWidget>();
  readonly signals = input.required<TelemetryDefinition[]>();
  readonly cameras = input.required<MachineCamera[]>();
  readonly saving = input(false);
  readonly paletteCollapsed = input(true);
  readonly patched = output<Partial<MachineDashboardWidget>>();
  readonly cameraSelected = output<string>();
  readonly signalSelected = output<string>();
  readonly layoutChanged = output<{ key: keyof DashboardWidgetLayout; value: string }>();
  readonly targetChanged = output<string>();
  readonly duplicateRequested = output<void>();
  readonly closed = output<void>();
  protected readonly typeLabel = dashboardWidgetTypeLabel;
  protected readonly isGauge = isGaugeWidget;
  protected readonly isNumeric = isNumericWidget;
  protected signalFor(widget: MachineDashboardWidget): TelemetryDefinition | null {
    return this.signals().find((item) => item.id === widget.signalId) ?? null;
  }
  protected signalLabel(signal: TelemetryDefinition): string {
    const duplicate = this.signals().some(
      (item) => item.id !== signal.id && item.name === signal.name,
    );
    return duplicate ? `${signal.name} · ${signal.key}` : signal.name;
  }
}
