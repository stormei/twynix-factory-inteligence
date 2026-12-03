import { Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { SITE_WIDGET_TYPES, type SiteWidgetType } from '../model/site-dashboards';
import { siteWidgetLabel } from './site-dashboard-widget-label';
@Component({
  selector: 'factory-site-dashboard-widget-library',
  imports: [MatButtonModule],
  templateUrl: './site-dashboard-widget-library.html',
  styleUrls: ['./site-dashboard-text.scss', './site-dashboard-widget-library.scss'],
  styles: ':host { display: contents; }',
})
export class SiteDashboardWidgetLibrary {
  readonly saving = input(false);
  readonly closed = output<void>();
  readonly addRequested = output<SiteWidgetType>();
  protected readonly types = SITE_WIDGET_TYPES;
  protected readonly label = siteWidgetLabel;
  startDrag(event: DragEvent, type: SiteWidgetType) {
    event.dataTransfer?.setData('application/x-site-widget', type);
  }
}
