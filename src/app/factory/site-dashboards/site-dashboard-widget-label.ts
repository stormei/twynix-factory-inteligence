import type { SiteWidgetType } from '../model/site-dashboards';

export function siteWidgetLabel(type: SiteWidgetType) {
  return {
    statusGrid: 'Asset status',
    availabilityTable: 'Site availability',
    downtimeRanking: 'Downtime ranking',
    value: 'Value',
    gauge: 'Radial gauge',
    ringGauge: 'Ring gauge',
    linearGauge: 'Linear gauge',
    trend: 'Line trend',
    areaTrend: 'Area trend',
    barChart: 'Bar chart',
    state: 'Asset state',
    activity: 'Activity',
    availability: 'Asset availability',
    camera: 'Camera',
  }[type];
}
