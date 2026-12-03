import {
  parseSitePresentation,
  dashboardAssetIds,
  dashboardScopeLabel,
} from './site-dashboards.js';
import type { EquipmentHierarchy } from './equipment-hierarchy.js';
import { descendants } from './equipment-hierarchy.js';
export interface DashboardOwner {
  id: string;
  name: string;
  type: 'MACHINE' | 'FACTORY';
  presentation: unknown;
}
export interface DashboardEntry {
  key: string;
  id: string;
  name: string;
  ownerId: string;
  ownerName: string;
  ownerType: 'MACHINE' | 'FACTORY';
  siteId: string | null;
  scope: string;
  assetIds: string[];
  boundAssetIds: string[];
  automatic: boolean;
  isDefault: boolean;
  href: string;
}
const record = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);
export function dashboardDirectoryQuery(
  type: 'MACHINE' | 'FACTORY',
  page: number,
  ids?: readonly string[],
) {
  return {
    entityFilter: ids
      ? { type: 'entityList', entityType: 'ASSET', entityList: [...ids] }
      : { type: 'entityType', entityType: 'ASSET' },
    pageLink: {
      pageSize: 25,
      page,
      sortOrder: { key: { type: 'ENTITY_FIELD', key: 'name' }, direction: 'ASC' },
    },
    entityFields: ['name', 'label', 'type'].map((key) => ({ type: 'ENTITY_FIELD', key })),
    latestValues: [{ type: 'SERVER_ATTRIBUTE', key: 'presentation' }],
    keyFilters: [
      {
        key: { type: 'ENTITY_FIELD', key: 'type' },
        valueType: 'STRING',
        predicate: {
          type: 'STRING',
          operation: 'EQUAL',
          value: { defaultValue: type },
          ignoreCase: true,
        },
      },
    ],
  };
}
export function libraryEntries(owner: DashboardOwner, h: EquipmentHierarchy): DashboardEntry[] {
  let raw = owner.presentation;
  if (typeof raw === 'string') {
    if (!raw.trim())
      raw = null; // Entity Data returns an empty value for absent attributes.
    else {
      try {
        raw = JSON.parse(raw);
      } catch {
        throw new Error('Saved presentation is not valid JSON.');
      }
    }
  }
  if (raw != null && !record(raw)) throw new Error('Invalid dashboard presentation.');
  const presentation = raw as Record<string, unknown> | null;
  const siteId =
    owner.type === 'FACTORY'
      ? owner.id
      : (h.assets.find((a) => a.type === 'FACTORY' && descendants(h, a.id).has(owner.id))?.id ??
        null);
  const base = { ownerId: owner.id, ownerName: owner.name, ownerType: owner.type, siteId };
  if (owner.type === 'FACTORY') {
    const site = parseSitePresentation(presentation?.['siteDashboards']);
    return [
      {
        id: '__automatic',
        name: 'Site overview',
        automatic: true,
        schemaVersion: 1 as const,
        widgets: [],
      },
      ...site.dashboards,
    ].map((d) => ({
      ...base,
      key: `site:${owner.id}:${d.id}`,
      id: d.id,
      name: d.name,
      scope: dashboardScopeLabel(d, h),
      assetIds: [...dashboardAssetIds(h, owner.id, d)],
      boundAssetIds: [...new Set(d.widgets.flatMap((w) => (w.assetId ? [w.assetId] : [])))],
      automatic: d.id === '__automatic',
      isDefault: site.defaultDashboardId === d.id,
      href: `/dashboards/${owner.id}/${encodeURIComponent(d.id)}`,
    }));
  }
  let saved: unknown = presentation?.['dashboards'] ?? [];
  let defaultId = presentation?.['defaultDashboardId'];
  if (presentation?.['dashboards'] === undefined && presentation?.['dashboard'] !== undefined) {
    saved = [{ id: 'default-dashboard', name: 'Main dashboard' }];
    defaultId = 'default-dashboard';
  }
  if (!Array.isArray(saved) || saved.length > 100) throw new Error('Invalid asset dashboards.');
  const ids = new Set<string>();
  const dashboards = saved.map((d) => {
    if (
      !record(d) ||
      typeof d['id'] !== 'string' ||
      !d['id'] ||
      d['id'] === '__automatic' ||
      d['id'].length > 128 ||
      typeof d['name'] !== 'string' ||
      !d['name'].trim() ||
      d['name'].length > 128 ||
      ids.has(d['id'])
    )
      throw new Error('Invalid asset dashboard metadata.');
    ids.add(d['id']);
    return { id: d['id'], name: d['name'], automatic: false };
  });
  if (defaultId === undefined || (defaultId === null && !dashboards.length))
    defaultId = dashboards[0]?.id ?? '__automatic';
  if (defaultId !== '__automatic' && !ids.has(String(defaultId)))
    throw new Error('Asset default dashboard is invalid.');
  return [{ id: '__automatic', name: 'Asset overview', automatic: true }, ...dashboards].map(
    (d) => ({
      ...base,
      ...d,
      key: `asset:${owner.id}:${d.id}`,
      scope: 'Asset',
      assetIds: [owner.id],
      boundAssetIds: [owner.id],
      isDefault: defaultId === d.id,
      href: `/machines/${owner.id}/dashboard/${encodeURIComponent(d.id)}`,
    }),
  );
}
export function libraryInLocation(
  entry: DashboardEntry,
  h: EquipmentHierarchy,
  locationId: string,
): boolean {
  if (!locationId) return true;
  const location = h.assets.find((a) => a.id === locationId);
  if (!location) return false;
  if (location.type === 'FACTORY') return entry.siteId === locationId;
  const inside = descendants(h, locationId);
  inside.add(locationId);
  return entry.assetIds.some((id) => inside.has(id));
}
export function visibleLibraryEntries(
  entries: DashboardEntry[],
  viewer: boolean,
  allowsAsset: (id: string) => boolean,
  allowsDashboard: (asset: string, id: string) => boolean,
): DashboardEntry[] {
  if (!viewer) return entries;
  return entries.filter((e) =>
    e.ownerType === 'MACHINE'
      ? allowsAsset(e.ownerId) && allowsDashboard(e.ownerId, e.id)
      : e.assetIds.some(allowsAsset) && e.boundAssetIds.every(allowsAsset),
  );
}

/** Automatic overviews are monitoring projections, not custom library definitions. */
export function customDashboardEntries(entries: readonly DashboardEntry[]): DashboardEntry[] {
  return entries.filter((d) => !d.automatic);
}

/** Describe the data scope, without exposing its storage owner as another navigation concept. */
export function dashboardScopeContext(d: DashboardEntry, h: EquipmentHierarchy): string {
  if (d.ownerType === 'MACHINE') return 'Asset · ' + d.ownerName;
  if (d.scope === 'Single asset')
    return 'Asset · ' + (h.assets.find((a) => a.id === d.assetIds[0])?.name ?? 'Unavailable');
  if (d.scope.startsWith('Selected assets')) return d.assetIds.length + ' assets';
  if (d.scope.startsWith('Area')) return d.scope;
  return 'Site · ' + d.ownerName;
}
