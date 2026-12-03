import type { DashboardWidgetType, FactoryAsset } from '../model/factory-model';

export interface DashboardWidgetOption {
  type: DashboardWidgetType;
  label: string;
  description: string;
  icon: string;
  available: boolean;
}

/** Available presentation tools, resolved only from this asset's registered sources. */
export function dashboardWidgetOptions(machine: FactoryAsset | null): DashboardWidgetOption[] {
  const telemetry = machine?.model.telemetry ?? [];
  const numeric = telemetry.some(
    (item) => item.dataType === 'number' || item.dataType === 'integer',
  );
  const options: DashboardWidgetOption[] = [
    {
      type: 'camera',
      label: 'Camera',
      description: 'Registered asset camera',
      icon: 'fa-video',
      available: (machine?.model.capabilities.cameraMonitoring?.cameras.length ?? 0) > 0,
    },
    {
      type: 'value',
      label: 'Value',
      description: 'Current value from a configured measurement',
      icon: 'fa-hashtag',
      available: telemetry.length > 0,
    },
    {
      type: 'gauge',
      label: 'Radial gauge',
      description: 'Numeric value with a configurable range',
      icon: 'fa-gauge',
      available: numeric,
    },
    ...(
      [
        ['ringGauge', 'Ring gauge', 'fa-circle-notch'],
        ['linearGauge', 'Linear gauge', 'fa-bars-progress'],
        ['trend', 'Line trend', 'fa-chart-line'],
        ['areaTrend', 'Area trend', 'fa-chart-area'],
        ['barChart', 'Bar chart', 'fa-chart-column'],
      ] as const
    ).map(([type, label, icon]) => ({
      type,
      label,
      icon,
      description: 'Configured asset measurement',
      available: numeric,
    })),
    {
      type: 'state',
      label: 'Asset state',
      description: 'Standardized state from ThingsBoard',
      icon: 'fa-circle-half-stroke',
      available: !!machine?.model.capabilities.stateMonitoring?.enabled,
    },
    {
      type: 'availability',
      label: 'Availability',
      description: 'Today’s elapsed scheduled time',
      icon: 'fa-chart-pie',
      available: !!machine?.model.capabilities.stateMonitoring?.enabled,
    },
    {
      type: 'availabilityTimeline',
      label: 'Availability timeline',
      description: 'Availability KPI with interactive state history',
      icon: 'fa-timeline',
      available: !!machine?.model.capabilities.stateMonitoring?.enabled,
    },
    {
      type: 'stateChanges',
      label: 'State changes',
      description: 'Asset state timeline and recent transitions',
      icon: 'fa-clock-rotate-left',
      available: !!machine?.model.capabilities.stateMonitoring?.enabled,
    },
    {
      type: 'activity',
      label: 'Activity',
      description: 'Asset activity signal from ThingsBoard',
      icon: 'fa-bolt',
      available: !!machine?.model.capabilities.activityMonitoring?.enabled,
    },
  ];
  return options.filter((item) => item.available);
}

export function dashboardWidgetTypeLabel(type: DashboardWidgetType): string {
  return {
    camera: 'Camera',
    value: 'Value',
    gauge: 'Radial gauge',
    ringGauge: 'Ring gauge',
    linearGauge: 'Linear gauge',
    trend: 'Line trend',
    areaTrend: 'Area trend',
    barChart: 'Bar chart',
    state: 'Asset state',
    stateChanges: 'State changes',
    availability: 'Availability',
    availabilityTimeline: 'Availability timeline',
    activity: 'Activity',
  }[type];
}

export function isGaugeWidget(type: DashboardWidgetType): boolean {
  return ['gauge', 'ringGauge', 'linearGauge'].includes(type);
}
export function isNumericWidget(type: DashboardWidgetType): boolean {
  return isGaugeWidget(type) || ['trend', 'areaTrend', 'barChart'].includes(type);
}
