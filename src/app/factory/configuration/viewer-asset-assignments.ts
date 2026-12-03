import { Component, input, output } from '@angular/core';
import type { MachineListItem } from '../../core/api/thingsboard-factory-api';
import type { MachineDashboardDefinition } from '../model/factory-model';
import type { ViewerWorkspace } from '../model/viewer-workspace';

/** Selection presentation only. The page loads catalogues and owns all assignment changes. */
@Component({
  selector: 'factory-viewer-asset-assignments',
  templateUrl: './viewer-asset-assignments.html',
  styleUrl: './viewer-asset-assignments.scss',
})
export class ViewerAssetAssignments {
  readonly assets = input.required<MachineListItem[]>();
  readonly draft = input.required<ViewerWorkspace>();
  readonly catalogs = input.required<Record<string, MachineDashboardDefinition[]>>();
  readonly busy = input.required<boolean>();
  readonly assetToggled = output<string>();
  readonly dashboardToggled = output<{ assetId: string; dashboardId: string }>();
  readonly reasonToggled = output<string>();
  protected assigned(id: string): boolean {
    return this.draft().assets.some((a) => a.assetId === id);
  }
  protected dashboardAssigned(id: string, dashboardId: string): boolean {
    return !!this.draft()
      .assets.find((a) => a.assetId === id)
      ?.dashboardIds.includes(dashboardId);
  }
  protected reasonPermission(id: string): boolean {
    return this.draft().assets.find((a) => a.assetId === id)?.canAnnotateDowntime === true;
  }
}
