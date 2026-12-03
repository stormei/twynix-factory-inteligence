import type { MachineDashboardWidget, DashboardWidgetLayout } from './factory-model.js';

export const DASHBOARD_COLUMNS = 24;

export function layoutsOverlap(a: DashboardWidgetLayout, b: DashboardWidgetLayout): boolean {
  return a.x < b.x + b.cols && a.x + a.cols > b.x && a.y < b.y + b.rows && a.y + a.rows > b.y;
}

/** Fill legacy layouts without changing saved positions or mutating the Factory model. */
export function normalizeDashboardLayout(
  widgets: MachineDashboardWidget[],
  columns = DASHBOARD_COLUMNS,
): MachineDashboardWidget[] {
  const occupied = widgets.flatMap((widget) => (widget.layout ? [{ ...widget.layout }] : []));
  return widgets.map((widget) => {
    if (widget.layout) return { ...widget, layout: { ...widget.layout } };
    const layout: DashboardWidgetLayout = {
      x: 0,
      y: 0,
      cols: widget.size === 'wide' ? columns : columns / 2,
      rows: [
        'camera',
        'stateChanges',
        'availability',
        'availabilityTimeline',
        'gauge',
        'ringGauge',
        'linearGauge',
        'trend',
        'areaTrend',
        'barChart',
      ].includes(widget.type)
        ? columns === 12
          ? 3
          : 6
        : columns === 12
          ? 2
          : 4,
    };
    while (occupied.some((other) => layoutsOverlap(layout, other))) {
      layout.x += layout.cols;
      if (layout.x + layout.cols > columns) {
        layout.x = 0;
        layout.y++;
      }
    }
    occupied.push(layout);
    return { ...widget, layout };
  });
}

/** Temporary read-view expansion. Persisted widget geometry is never modified. */
export function expandAvailabilityLayout(
  widgets: MachineDashboardWidget[],
  expandedIds: readonly string[],
): MachineDashboardWidget[] {
  const items = widgets.map((widget) => ({
    ...widget,
    ...(widget.layout ? { layout: { ...widget.layout } } : {}),
  }));
  if (!expandedIds.length) return items;
  const occupied: DashboardWidgetLayout[] = [];
  for (const widget of [...items].sort((a, b) => (a.layout?.y ?? 0) - (b.layout?.y ?? 0))) {
    if (!widget.layout) continue;
    if (
      (widget.type === 'availability' || widget.type === 'availabilityTimeline') &&
      expandedIds.includes(widget.id)
    )
      widget.layout.rows = Math.max(10, widget.layout.rows);
    while (occupied.some((other) => layoutsOverlap(widget.layout!, other))) widget.layout.y++;
    occupied.push(widget.layout);
  }
  return items;
}

/** Compact an empty, full-width availability panel only in an automatic read view. */
export function compactEmptyAvailabilityLayout(
  widgets: MachineDashboardWidget[],
): MachineDashboardWidget[] {
  const items = widgets.map((widget) => ({
    ...widget,
    ...(widget.layout ? { layout: { ...widget.layout } } : {}),
  }));
  for (const widget of items) {
    if (
      widget.type !== 'availability' ||
      !widget.layout ||
      widget.layout.cols !== DASHBOARD_COLUMNS
    )
      continue;
    const bottom = widget.layout.y + widget.layout.rows;
    const removed = Math.max(0, widget.layout.rows - 3);
    widget.layout.rows -= removed;
    for (const other of items)
      if (other !== widget && other.layout && other.layout.y >= bottom) other.layout.y -= removed;
  }
  return items;
}
