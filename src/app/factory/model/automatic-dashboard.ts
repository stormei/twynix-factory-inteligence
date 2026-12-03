import type {
  FactoryModel,
  MachineDashboardDefinition,
  MachineDashboardWidget,
} from './factory-model.js';
import { normalizeDashboardLayout } from './dashboard-layout.js';

export const AUTOMATIC_DASHBOARD_ID = '__automatic';

/** A read-only presentation of saved configuration, never a persisted copy or runtime calculation. */
export function automaticDashboard(
  model: FactoryModel,
  options: { stateInHeader?: boolean } = {},
): MachineDashboardDefinition {
  const widgets: MachineDashboardWidget[] = [];
  const add = (
    type: MachineDashboardWidget['type'],
    signalId: string,
    title: string,
    wide = false,
  ) =>
    widgets.push({
      id: `auto:${type}:${signalId}`,
      type,
      signalId,
      title,
      size: wide ? 'wide' : 'standard',
      appearance: 'standard',
    });
  const state = model.capabilities.stateMonitoring;
  const activity = model.capabilities.activityMonitoring;
  const stateSignal = state?.enabled
    ? model.telemetry.find((s) => s.id === state.signal && s.dataType === 'string' && !s.entityId)
    : undefined;
  const activitySignal = activity?.enabled
    ? model.telemetry.find((s) => s.id === activity.active && s.dataType === 'boolean')
    : undefined;
  if (stateSignal) {
    if (model.productionCalendar?.revisions.length)
      add('availability', stateSignal.id, 'Today’s availability', true);
    if (!options.stateInHeader) add('state', stateSignal.id, 'Current state');
  } else if (activitySignal) add('activity', activitySignal.id, activity!.label);
  for (const signal of model.telemetry) {
    if (signal.id === state?.signal || signal.id === activity?.active) continue;
    const numeric = signal.dataType === 'number' || signal.dataType === 'integer';
    const range = signal.range;
    const bounded =
      range?.min !== undefined &&
      range.max !== undefined &&
      Number.isFinite(range.min) &&
      Number.isFinite(range.max) &&
      range.max > range.min;
    const type = numeric && bounded ? 'gauge' : numeric && signal.historize ? 'trend' : 'value';
    add(type, signal.id, signal.name);
  }
  if (stateSignal) add('stateChanges', stateSignal.id, 'State timeline', true);
  for (const camera of model.capabilities.cameraMonitoring?.cameras ?? []) {
    widgets.push({
      id: `auto:camera:${camera.id}`,
      type: 'camera',
      signalId: '',
      cameraSourceId: camera.id,
      title: camera.name,
      size: 'standard',
      appearance: 'standard',
    });
  }
  // The generated view gives the availability instrument a full-width first row.
  // Custom definitions and their persisted Gridster geometry are never rewritten.
  const availability = widgets.find((w) => w.type === 'availability');
  if (availability) availability.layout = { x: 0, y: 0, cols: 24, rows: 4 };
  const top = widgets
    .filter((w) => ['state', 'activity', 'gauge', 'value', 'trend'].includes(w.type))
    .slice(0, 3);
  const topY = availability ? 4 : 0;
  const topColumns = top.length ? 24 / top.length : 24;
  const topRows = top.length === 1 && ['state', 'activity'].includes(top[0]!.type) ? 2 : 5;
  top.forEach((w, i) => {
    w.layout = { x: i * topColumns, y: topY, cols: topColumns, rows: topRows };
  });
  const timelineY = topY + (top.length ? topRows : 0);
  const timeline = widgets.find((w) => w.type === 'stateChanges');
  if (timeline) timeline.layout = { x: 0, y: timelineY, cols: 24, rows: 7 };
  let index = 0;
  for (const widget of widgets.filter(
    (w) => w !== availability && !top.includes(w) && w !== timeline,
  )) {
    widget.layout = {
      x: (index % 3) * 8,
      y: timelineY + (timeline ? 7 : 0) + Math.floor(index / 3) * 6,
      cols: 8,
      rows: 6,
    };
    index++;
  }
  return {
    id: AUTOMATIC_DASHBOARD_ID,
    name: 'Asset overview',
    schemaVersion: 2,
    widgets: normalizeDashboardLayout(widgets),
  };
}

export function machineDashboards(model: FactoryModel): MachineDashboardDefinition[] {
  return [automaticDashboard(model, { stateInHeader: true }), ...model.presentation.dashboards];
}

export function resolveMachineDashboard(
  model: FactoryModel,
  requestedId?: string | null,
): MachineDashboardDefinition {
  const dashboards = machineDashboards(model);
  return (
    dashboards.find((d) => d.id === requestedId) ??
    dashboards.find((d) => d.id === model.presentation.defaultDashboardId) ??
    dashboards[0]!
  );
}
