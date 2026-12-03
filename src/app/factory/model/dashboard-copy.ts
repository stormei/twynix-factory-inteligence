import type { MachineDashboardDefinition, MachineDashboardWidget } from './factory-model.js';
import { DASHBOARD_COLUMNS, layoutsOverlap, normalizeDashboardLayout } from './dashboard-layout.js';

/** Duplicate presentation only, retaining the same asset's registered source bindings. */
export function duplicateWidget(
  widgets: MachineDashboardWidget[],
  sourceId: string,
  newId: string,
): MachineDashboardWidget[] | null {
  if (!newId || widgets.some((widget) => widget.id === newId)) return null;
  const items = normalizeDashboardLayout(structuredClone(widgets));
  const source = items.find((widget) => widget.id === sourceId);
  if (!source?.layout) return null;
  const layout = { ...source.layout };
  for (let y = 0; y + layout.rows <= 2000; y++) {
    for (let x = 0; x + layout.cols <= DASHBOARD_COLUMNS; x++) {
      layout.x = x;
      layout.y = y;
      if (items.some((widget) => widget.layout && layoutsOverlap(layout, widget.layout))) continue;
      return [
        ...items,
        {
          ...structuredClone(source),
          id: newId,
          title: source.title.slice(0, 53) + ' (copy)',
          layout: { ...layout },
        },
      ];
    }
  }
  return null;
}
export function dashboardCopyName(name: string, existing: readonly string[]): string {
  const names = new Set(existing.map((value) => value.trim().toLowerCase()));
  for (let index = 1; ; index++) {
    const suffix = index === 1 ? ' copy' : ` copy ${index}`;
    const candidate = name.trim().slice(0, 80 - suffix.length) + suffix;
    if (!names.has(candidate.toLowerCase())) return candidate;
  }
}
export function duplicateDashboard(
  source: MachineDashboardDefinition,
  id: string,
  name: string,
  widgetId: () => string,
): MachineDashboardDefinition {
  const copy = structuredClone(source);
  return {
    ...copy,
    id,
    name,
    widgets: copy.widgets.map((widget) => ({ ...widget, id: widgetId() })),
  };
}
