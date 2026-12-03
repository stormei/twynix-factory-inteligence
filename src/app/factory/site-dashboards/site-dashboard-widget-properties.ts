import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import type { FactoryAsset, MachineCamera, TelemetryDefinition } from '../model/factory-model';
import type { HierarchyAsset } from '../model/equipment-hierarchy';
import { siteNumeric, siteSummary, type SiteWidget } from '../model/site-dashboards';
/** A single selected draft, supplied by the page; no copies, persistence or access decisions. */
@Component({
  selector: 'factory-site-dashboard-widget-properties',
  imports: [RouterLink, MatButtonModule],
  templateUrl: './site-dashboard-widget-properties.html',
  styleUrls: ['./site-dashboard-text.scss', './site-dashboard-widget-properties.scss'],
  styles: ':host { display: contents; }',
})
export class SiteDashboardWidgetProperties {
  readonly widget = input.required<SiteWidget>();
  readonly assets = input.required<HierarchyAsset[]>();
  readonly asset = input<FactoryAsset | null>(null);
  readonly sourceError = input('');
  readonly signals = input.required<TelemetryDefinition[]>();
  readonly cameras = input.required<MachineCamera[]>();
  readonly canConfigure = input(false);
  readonly saving = input(false);
  readonly patched = output<Partial<SiteWidget>>();
  readonly assetSelected = output<string>();
  readonly measurementSelected = output<string>();
  readonly cameraSelected = output<string>();
  readonly boundChanged = output<{ key: 'min' | 'max'; value: string }>();
  readonly closed = output<void>();
  protected readonly summary = siteSummary;
  protected readonly numeric = siteNumeric;
}
