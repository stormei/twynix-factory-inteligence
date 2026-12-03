import { Component, computed, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';
import type { DashboardWidgetType } from '../model/factory-model';
import type { DashboardWidgetOption } from './dashboard-widget-options';

@Component({
  selector: 'factory-dashboard-widget-library',
  imports: [MatButtonModule, MatInputModule],
  templateUrl: './dashboard-widget-library.html',
  styleUrls: ['./dashboard-editor-panel.scss', './dashboard-widget-library.scss'],
  styles: ':host { display: contents; }',
})
export class DashboardWidgetLibrary {
  readonly options = input.required<DashboardWidgetOption[]>();
  readonly collapsed = input(true);
  readonly saving = input(false);
  readonly toggle = output<void>();
  readonly addRequested = output<DashboardWidgetType>();
  readonly query = input('');
  readonly queryChanged = output<string>();
  protected readonly groups = computed(() => {
    const query = this.query().trim().toLowerCase();
    const options = this.options().filter((option) => option.label.toLowerCase().includes(query));
    return [
      {
        label: 'Monitoring',
        types: ['state', 'activity', 'availability', 'availabilityTimeline', 'stateChanges'],
      },
      { label: 'Readings & gauges', types: ['value', 'gauge', 'ringGauge', 'linearGauge'] },
      { label: 'Trends', types: ['trend', 'areaTrend', 'barChart'] },
      { label: 'Cameras', types: ['camera'] },
    ]
      .map((group) => ({
        label: group.label,
        options: options.filter((option) => group.types.includes(option.type)),
      }))
      .filter((group) => group.options.length);
  });
  protected startPaletteDrag(event: DragEvent, type: DashboardWidgetType): void {
    if (this.saving()) {
      event.preventDefault();
      return;
    }
    event.dataTransfer?.setData('application/x-factory-widget', type);
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'copyMove';
  }
}
