import { libraryEntries, visibleLibraryEntries } from './dashboard-library.js';
import { dashboardAssetIds, type SitePresentation } from './site-dashboards.js';
import type { EquipmentHierarchy } from './equipment-hierarchy.js';
/** Read projection only, using precisely the standalone catalogue's visibility rules. */
export function readLinkedSiteDashboard(
  presentation: SitePresentation,
  hierarchy: EquipmentHierarchy,
  siteId: string,
  dashboardId: string,
  viewer: boolean,
  allowsAsset: (id: string) => boolean,
  allowsDashboard: (asset: string, id: string) => boolean,
) {
  const owner = hierarchy.assets.find((a) => a.id === siteId && a.type === 'FACTORY');
  if (!owner) throw new Error('The selected dashboard site is unavailable.');
  const entries = libraryEntries(
    {
      id: siteId,
      name: owner.name,
      type: 'FACTORY',
      presentation: { siteDashboards: presentation },
    },
    hierarchy,
  );
  if (
    !visibleLibraryEntries(entries, viewer, allowsAsset, allowsDashboard).some(
      (d) => d.id === dashboardId,
    )
  )
    throw new Error('The selected dashboard is unavailable to this account.');
  const dashboard = presentation.dashboards.find((d) => d.id === dashboardId);
  if (!dashboard) throw new Error('The selected dashboard is unavailable.');
  return {
    dashboard,
    allowed: dashboardAssetIds(hierarchy, siteId, dashboard),
    ownerName: owner.name,
  };
}
