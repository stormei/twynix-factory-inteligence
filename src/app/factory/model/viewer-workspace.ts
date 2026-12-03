export interface ViewerAssetAssignment {
  assetId: string;
  dashboardIds: string[];
  /** Explicit, audited reason annotation delegation. Never asset configuration access. */
  canAnnotateDowntime?: boolean;
}
export interface ViewerWorkspace {
  schemaVersion: 1;
  assets: ViewerAssetAssignment[];
  landing: { assetId: string; dashboardId: string } | null;
  display: { rotate: boolean; intervalSeconds: number };
}
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export function parseViewerWorkspace(value: unknown): ViewerWorkspace | null {
  if (value == null) return null;
  const p = value as ViewerWorkspace;
  if (p.schemaVersion !== 1 || !Array.isArray(p.assets) || p.assets.length > 50)
    throw new Error('Invalid viewer assignments.');
  const ids = new Set<string>();
  for (const a of p.assets) {
    if (
      !UUID.test(a.assetId) ||
      (a.canAnnotateDowntime !== undefined && typeof a.canAnnotateDowntime !== 'boolean') ||
      ids.has(a.assetId) ||
      !Array.isArray(a.dashboardIds) ||
      a.dashboardIds.length < 1 ||
      a.dashboardIds.length > 20 ||
      new Set(a.dashboardIds).size !== a.dashboardIds.length ||
      a.dashboardIds.some((id) => typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(id))
    )
      throw new Error('Choose unique assets and at least one dashboard for each asset.');
    ids.add(a.assetId);
  }
  if (
    p.landing !== null &&
    (!p.landing ||
      !p.assets.some(
        (a) => a.assetId === p.landing?.assetId && a.dashboardIds.includes(p.landing.dashboardId),
      ))
  )
    throw new Error('Landing dashboard must be assigned.');
  if (
    !p.display ||
    typeof p.display.rotate !== 'boolean' ||
    !Number.isInteger(p.display.intervalSeconds) ||
    p.display.intervalSeconds < 30 ||
    p.display.intervalSeconds > 3600
  )
    throw new Error('Display rotation must be between 30 and 3600 seconds.');
  return {
    schemaVersion: 1,
    assets: p.assets.map((a) => ({
      assetId: a.assetId,
      dashboardIds: [...a.dashboardIds],
      ...(a.canAnnotateDowntime === true ? { canAnnotateDowntime: true } : {}),
    })),
    landing: p.landing ? { assetId: p.landing.assetId, dashboardId: p.landing.dashboardId } : null,
    display: { rotate: p.display.rotate, intervalSeconds: p.display.intervalSeconds },
  };
}
export function viewerAllowsAsset(profile: ViewerWorkspace | null, assetId: string): boolean {
  return profile === null || profile.assets.some((a) => a.assetId === assetId);
}
export function viewerAllowsDashboard(
  profile: ViewerWorkspace | null,
  assetId: string,
  dashboardId: string,
): boolean {
  return (
    profile === null ||
    !!profile.assets.find((a) => a.assetId === assetId)?.dashboardIds.includes(dashboardId)
  );
}
