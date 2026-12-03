import { Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import type { MachineListItem } from '../../core/api/thingsboard-factory-api';
import type { MachineDashboardDefinition } from '../model/factory-model';
import type { ViewerWorkspace } from '../model/viewer-workspace';

/** Landing/display controls emit intent; they never persist or broaden viewer access. */
@Component({
  selector: 'factory-viewer-display-settings',
  imports: [FormsModule, RouterLink, MatButtonModule],
  templateUrl: './viewer-display-settings.html',
  styleUrl: './viewer-display-settings.scss',
})
export class ViewerDisplaySettings {
  readonly assets = input.required<MachineListItem[]>();
  readonly draft = input.required<ViewerWorkspace>();
  readonly catalogs = input.required<Record<string, MachineDashboardDefinition[]>>();
  readonly landingChanged = output<string>();
  readonly rotationChanged = output<boolean>();
  readonly intervalChanged = output<number>();
  protected assetName(id: string): string {
    const a = this.assets().find((a) => a.id === id);
    return a?.label || a?.name || 'Unavailable asset';
  }
  protected landingValue(): string {
    const l = this.draft().landing;
    return l ? l.assetId + '|' + l.dashboardId : '';
  }
}
