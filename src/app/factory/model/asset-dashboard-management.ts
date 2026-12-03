import type { FactoryModel } from './factory-model.js';
import { AUTOMATIC_DASHBOARD_ID } from './automatic-dashboard.js';
import type { DashboardEntry } from './dashboard-library.js';

/** Removing a view must preserve other views and keep the asset's landing reference valid. */
export function withoutAssetDashboard(
  p: FactoryModel['presentation'],
  id: string,
): FactoryModel['presentation'] {
  if (!p.dashboards.some((d) => d.id === id)) throw new Error('Dashboard not found.');
  return {
    ...p,
    dashboards: p.dashboards.filter((d) => d.id !== id),
    ...(p.defaultDashboardId === id ? { defaultDashboardId: AUTOMATIC_DASHBOARD_ID } : {}),
  };
}
export function withAssetDashboardDefault(
  p: FactoryModel['presentation'],
  id: string,
): FactoryModel['presentation'] {
  if (id !== AUTOMATIC_DASHBOARD_ID && !p.dashboards.some((d) => d.id === id))
    throw new Error('Choose an existing dashboard.');
  return { ...p, defaultDashboardId: id };
}
/** Discovery link only: references remain fixed and native permissions still authorize every read. */
export function dashboardsLinkedToAsset(
  entries: DashboardEntry[],
  assetId: string,
): DashboardEntry[] {
  return entries.filter((d) => d.assetIds.includes(assetId));
}
