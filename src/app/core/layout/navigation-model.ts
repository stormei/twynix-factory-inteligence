/** Presentation navigation only. Native route guards and source grants remain authoritative. */
export function primaryDestinations(viewer: boolean) {
  return [
    { path: viewer ? '/my-assets' : '/overview', label: 'Monitor', icon: 'fa-gauge-high' },
    { path: '/dashboards', label: 'Dashboards', icon: 'fa-table-cells-large' },
    { path: '/reports', label: 'Reports', icon: 'fa-chart-column' },
  ];
}
export function configurationDestination(allowed: boolean) {
  return allowed ? { path: '/configure', label: 'Configure', icon: 'fa-gear' } : null;
}
export function engineeringRoute(url: string): boolean {
  const path = url.split(/[?#]/, 1)[0]!;
  return (
    path === '/configure' ||
    path === '/setup' ||
    path === '/machines/new' ||
    path === '/organization' ||
    path.startsWith('/engineering/') ||
    path.startsWith('/configuration') ||
    path === '/telemetry-browser' ||
    path.endsWith('/edit') ||
    /^\/dashboards\/assets\/[^/]+$/.test(path)
  );
}
export function operationsRoute(url: string): boolean {
  const path = url.split(/[?#]/, 1)[0]!;
  return (
    !engineeringRoute(url) &&
    (['/overview', '/my-assets', '/machines', '/dashboards', '/alarms'].includes(path) ||
      path.startsWith('/machines/') ||
      path.startsWith('/dashboards/'))
  );
}
export function destinationActive(destination: string, url: string): boolean {
  const path = url.split(/[?#]/, 1)[0]!;
  const dashboard =
    path === '/dashboards' ||
    path.startsWith('/dashboards/') ||
    /^\/machines\/[^/]+\/dashboards\/[^/]+\/edit$/.test(path);
  if (destination === '/overview' || destination === '/my-assets')
    return (
      !engineeringRoute(path) &&
      !dashboard &&
      (['/overview', '/my-assets', '/machines', '/alarms'].includes(path) ||
        path.startsWith('/machines/'))
    );
  if (destination === '/configure') return engineeringRoute(path) && !dashboard;
  if (destination === '/dashboards') return dashboard;
  if (destination === '/reports') return ['/reports', '/insights', '/analytics'].includes(path);
  return path === destination || path.startsWith(destination + '/');
}
export function assetAlarmContext(url: string): { asset?: string } {
  const id = /^\/machines\/([^/?#]+)/.exec(url)?.[1];
  return id && id !== 'new' ? { asset: id } : {};
}
export function standaloneDashboardHref(entry: {
  ownerType: 'MACHINE' | 'FACTORY';
  ownerId: string;
  id: string;
  href: string;
}): string {
  return entry.ownerType === 'MACHINE'
    ? `/dashboards/assets/${entry.ownerId}/${encodeURIComponent(entry.id)}`
    : entry.href;
}
type NavigationQuery = Record<string, unknown>;
/** Only existing viewing/return metadata crosses local asset sections. Never copy editor actions. */
export function assetSectionQuery(query: NavigationQuery, view: string): NavigationQuery {
  const next: NavigationQuery = {};
  for (const key of [
    'from',
    'to',
    'signals',
    'reportReturn',
    'reviewDay',
    'reviewDays',
    'reviewMachine',
    'reviewSelectionDay',
    'reviewReason',
    'reviewUnassigned',
    'alarmReturn',
    'alarmAsset',
    'alarmSeverity',
    'alarmStatus',
    'alarmSearch',
    'alarmPage',
    'returnMeasurement',
    'measurementOrigin',
    'display',
    'rotationPaused',
    'dashboardOwner',
    'dashboardType',
    'dashboard',
  ])
    if (query[key] !== undefined) next[key] = query[key];
  return { ...next, view: view === 'dashboard' ? null : view };
}
/** A new asset keeps the task and report origin, but not another asset's signals or time selection. */
export function assetSwitchQuery(query: NavigationQuery, currentId: string): NavigationQuery {
  const next = assetSectionQuery(
    query,
    typeof query['view'] === 'string' ? query['view'] : 'dashboard',
  );
  for (const key of [
    'from',
    'to',
    'signals',
    'dashboardOwner',
    'dashboardType',
    'dashboard',
    'returnMeasurement',
    'measurementOrigin',
    'alarmReturn',
    'alarmAsset',
    'alarmSeverity',
    'alarmStatus',
    'alarmSearch',
    'alarmPage',
  ])
    delete next[key];
  if (query['reviewDay']) next['reviewMachine'] = query['reviewMachine'] || currentId;
  return next;
}
/** Explicit local return targets; never accept external redirects or another editor as a return loop. */
export function workspaceReturnUrl(value: unknown, fallback: string): string {
  if (
    typeof value !== 'string' ||
    value.length > 3000 ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    /[\\\u0000-\u001f]/.test(value)
  )
    return fallback;
  try {
    const u = new URL(value, 'https://workspace.invalid');
    if (u.origin !== 'https://workspace.invalid' || /%2f|%5c/i.test(u.pathname)) return fallback;
    const p = u.pathname;
    if (
      [
        '/overview',
        '/my-assets',
        '/reports',
        '/insights',
        '/setup',
        '/machines',
        '/configure',
        '/dashboards',
      ].includes(p) ||
      /^\/dashboards\/assets\/[^/]+$/.test(p) ||
      (!engineeringRoute(p) &&
        (/^\/machines\/[^/]+(?:\/dashboard\/[^/]+)?$/.test(p) ||
          /^\/dashboards\/assets\/[^/]+\/[^/]+$/.test(p) ||
          /^\/dashboards\/(?!assets(?:\/|$))[^/]+(?:\/[^/]+)?$/.test(p)))
    )
      return u.pathname + u.search + u.hash;
  } catch {
    /* Invalid addresses retain the supplied local fallback. */
  }
  return fallback;
}

/** A report origin is a viewing return only, never an editor or external redirect. */
export function reportReturnUrl(value: unknown): string | null {
  const local = workspaceReturnUrl(value, '');
  return /^\/(reports|insights)(?:[?#]|$)/.test(local) ? local : null;
}
