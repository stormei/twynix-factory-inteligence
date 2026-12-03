import type { FactoryPresentation } from './factory-model.js';
import type { DashboardOwner } from './dashboard-library.js';

/** A navigation reference; never copies a dashboard or grants access to its sources. */
export interface AssetDashboardLaunch {
  schemaVersion: 1;
  ownerType: 'MACHINE' | 'FACTORY';
  ownerId: string;
  dashboardId: string;
}
export function parseAssetDashboardLaunch(value: unknown): AssetDashboardLaunch | null {
  if (value === null) return null;
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('Invalid asset dashboard link.');
  const r = value as Record<string, unknown>;
  if (
    Object.keys(r).some(
      (k) => !['schemaVersion', 'ownerType', 'ownerId', 'dashboardId'].includes(k),
    ) ||
    r['schemaVersion'] !== 1 ||
    !['MACHINE', 'FACTORY'].includes(String(r['ownerType'])) ||
    typeof r['ownerId'] !== 'string' ||
    !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(r['ownerId']) ||
    typeof r['dashboardId'] !== 'string' ||
    !r['dashboardId'] ||
    r['dashboardId'].length > 200 ||
    r['dashboardId'] === '__automatic'
  )
    throw new Error('Select a saved dashboard.');
  return {
    schemaVersion: 1,
    ownerType: r['ownerType'] as AssetDashboardLaunch['ownerType'],
    ownerId: r['ownerId'],
    dashboardId: r['dashboardId'],
  };
}
export function assetDashboardLaunch(
  p: FactoryPresentation,
  assetId: string,
): AssetDashboardLaunch | null {
  if (p.launchDashboard !== undefined) return p.launchDashboard;
  // Retain existing saved custom defaults without inventing an automatic destination.
  const saved = p.dashboards.find((d) => d.id === p.defaultDashboardId);
  return saved
    ? { schemaVersion: 1, ownerType: 'MACHINE', ownerId: assetId, dashboardId: saved.id }
    : null;
}
export function launchHref(ref: AssetDashboardLaunch): string {
  return ref.ownerType === 'FACTORY'
    ? `/dashboards/${ref.ownerId}/${encodeURIComponent(ref.dashboardId)}`
    : `/machines/${ref.ownerId}/dashboard/${encodeURIComponent(ref.dashboardId)}`;
}
export function savedDashboardChoices(
  owner: DashboardOwner,
): Array<{ name: string; ref: AssetDashboardLaunch }> {
  const raw =
    typeof owner.presentation === 'string'
      ? owner.presentation.trim()
        ? JSON.parse(owner.presentation)
        : {}
      : owner.presentation;
  if (!raw) return [];
  const p = raw as Record<string, unknown>;
  const site = p['siteDashboards'] as Record<string, unknown> | undefined;
  const list =
    owner.type === 'FACTORY'
      ? site?.['dashboards']
      : (p['dashboards'] ??
        (p['dashboard'] ? [{ id: 'default-dashboard', name: 'Main dashboard' }] : []));
  if (list === undefined) return [];
  if (!Array.isArray(list)) throw new Error('Invalid saved dashboard list.');
  return list.map((d: { id: string; name: string }) => ({
    name: `${d.name} — ${owner.name}`,
    ref: parseAssetDashboardLaunch({
      schemaVersion: 1,
      ownerId: owner.id,
      ownerType: owner.type,
      dashboardId: d.id,
    })!,
  }));
}
