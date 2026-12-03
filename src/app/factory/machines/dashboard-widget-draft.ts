import type {
  DashboardWidgetType,
  DashboardWidgetLayout,
  FactoryAsset,
  MachineDashboardWidget,
  TelemetryDefinition,
} from '../model/factory-model';
import { DASHBOARD_COLUMNS } from '../model/dashboard-layout';
import { isNumericWidget } from './dashboard-widget-options';

/** Build one presentation draft. Sources and defaults still come from the saved asset model. */
export function createDashboardWidget(
  machine: FactoryAsset,
  type: DashboardWidgetType,
  index: number,
  layout?: DashboardWidgetLayout,
): MachineDashboardWidget | null {
  if (type === 'camera') {
    const camera = machine.model.capabilities.cameraMonitoring?.cameras[0];
    if (!camera) return null;
    const widget: MachineDashboardWidget = {
      id: `widget-${crypto.randomUUID()}`,
      type,
      title: camera.name,
      signalId: '',
      size: 'standard',
      appearance: 'standard',
      cameraSourceId: camera.id,
      ...(layout
        ? {
            layout: { ...layout, cols: Math.max(8, layout.cols), rows: Math.max(6, layout.rows) },
          }
        : {}),
    };
    if (widget.layout && widget.layout.x + widget.layout.cols > DASHBOARD_COLUMNS)
      delete widget.layout;
    return widget;
  }
  const signal = defaultSignal(type, machine);
  if (!signal) return null;
  const labels: Record<DashboardWidgetType, string> = {
    camera: 'Camera',
    value: signal.name,
    gauge: signal.name,
    ringGauge: signal.name,
    linearGauge: signal.name,
    trend: signal.name,
    areaTrend: signal.name,
    barChart: signal.name,
    state: 'Asset state',
    stateChanges: 'State changes',
    availability: 'Availability',
    availabilityTimeline: 'Availability timeline',
    activity: machine.model.capabilities.activityMonitoring?.label || 'Activity',
  };
  const widget: MachineDashboardWidget = {
    id: `widget-${Date.now()}-${index}`,
    type,
    signalId: signal.id,
    title: labels[type],
    size: ['stateChanges', 'availability', 'availabilityTimeline'].includes(type)
      ? 'wide'
      : 'standard',
    appearance: 'standard',
    ...(layout
      ? {
          layout: {
            ...layout,
            rows:
              isNumericWidget(type) || type === 'availability' || type === 'availabilityTimeline'
                ? Math.max(6, layout.rows)
                : layout.rows,
          },
        }
      : {}),
  };
  return widget;
}

function defaultSignal(
  type: DashboardWidgetType,
  machine: FactoryAsset,
): TelemetryDefinition | undefined {
  const id =
    type === 'state' ||
    type === 'stateChanges' ||
    type === 'availability' ||
    type === 'availabilityTimeline'
      ? machine.model.capabilities.stateMonitoring?.signal
      : type === 'activity'
        ? machine.model.capabilities.activityMonitoring?.active
        : undefined;
  if (id) return machine.model.telemetry.find((item) => item.id === id);
  return machine.model.telemetry.find(
    (item) => !isNumericWidget(type) || item.dataType === 'number' || item.dataType === 'integer',
  );
}
