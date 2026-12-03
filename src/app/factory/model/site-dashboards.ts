import type {
  DashboardWidgetLayout,
  FactoryAsset,
  MachineDashboardWidget,
} from './factory-model.js';
import { layoutsOverlap } from './dashboard-layout.js';
import { descendants, hierarchyForest, type EquipmentHierarchy } from './equipment-hierarchy.js';

export const SITE_AUTOMATIC = '__automatic';
export const SITE_WIDGET_TYPES = [
  'statusGrid',
  'availabilityTable',
  'downtimeRanking',
  'value',
  'gauge',
  'ringGauge',
  'linearGauge',
  'trend',
  'areaTrend',
  'barChart',
  'state',
  'activity',
  'availability',
  'camera',
] as const;
export type SiteWidgetType = (typeof SITE_WIDGET_TYPES)[number];
export interface SiteWidget {
  id: string;
  type: SiteWidgetType;
  title: string;
  layout: DashboardWidgetLayout;
  assetId?: string;
  measurementId?: string;
  cameraId?: string;
  appearance: 'standard' | 'accent';
  min?: number;
  max?: number;
}
export type SiteDashboardScope =
  { kind: 'site' } | { kind: 'area'; areaId: string } | { kind: 'assets'; assetIds: string[] };
export interface SiteDashboard {
  id: string;
  name: string;
  schemaVersion: 1 | 2;
  scope?: SiteDashboardScope;
  widgets: SiteWidget[];
}
export interface SitePresentation {
  schemaVersion: 1;
  dashboards: SiteDashboard[];
  defaultDashboardId: string;
}
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const record = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);
export function siteSummary(type: SiteWidgetType): boolean {
  return ['statusGrid', 'availabilityTable', 'downtimeRanking'].includes(type);
}
export function siteNumeric(type: SiteWidgetType): boolean {
  return ['gauge', 'ringGauge', 'linearGauge', 'trend', 'areaTrend', 'barChart'].includes(type);
}
export function siteAssetIds(h: EquipmentHierarchy, siteId: string): Set<string> {
  if (!h.assets.some((a) => a.id === siteId && a.type === 'FACTORY'))
    throw new Error('Choose a configured site.');
  const contained = descendants(h, siteId);
  if (hierarchyForest(h).conflicts.some((id) => contained.has(id)))
    throw new Error('Site placement conflicts. Review Sites & areas before continuing.');
  return new Set(
    h.assets.filter((a) => a.type === 'MACHINE' && contained.has(a.id)).map((a) => a.id),
  );
}
export function validateDashboardScope(value: unknown): asserts value is SiteDashboardScope {
  if (!record(value)) throw new Error('Choose a dashboard scope.');
  if (value['kind'] === 'site' && Object.keys(value).length === 1) return;
  if (
    value['kind'] === 'area' &&
    uuid.test(String(value['areaId'])) &&
    Object.keys(value).length === 2
  )
    return;
  if (
    value['kind'] === 'assets' &&
    Array.isArray(value['assetIds']) &&
    value['assetIds'].length > 0 &&
    value['assetIds'].length <= 100 &&
    new Set(value['assetIds']).size === value['assetIds'].length &&
    value['assetIds'].every((id) => typeof id === 'string' && uuid.test(id)) &&
    Object.keys(value).length === 2
  )
    return;
  throw new Error('Choose a site, an area, or up to 100 unique assets.');
}
export function dashboardAssetIds(
  h: EquipmentHierarchy,
  siteId: string,
  d: SiteDashboard,
): Set<string> {
  const all = siteAssetIds(h, siteId);
  if (d.schemaVersion === 1) return all;
  validateDashboardScope(d.scope);
  if (d.scope.kind === 'site') return all;
  if (d.scope.kind === 'area') {
    const areaId = d.scope.areaId;
    if (
      !h.assets.some((a) => a.id === areaId && a.type === 'AREA') ||
      !descendants(h, siteId).has(d.scope.areaId)
    )
      throw new Error('The dashboard area is outside its owning site or unavailable.');
    const ids = descendants(h, d.scope.areaId);
    return new Set([...all].filter((id) => ids.has(id)));
  }
  if (d.scope.assetIds.some((id) => !all.has(id)))
    throw new Error('A scoped asset is outside the owning site or unavailable.');
  return new Set(d.scope.assetIds);
}
export function dashboardScopeLabel(d: SiteDashboard, h?: EquipmentHierarchy): string {
  const scope = d.schemaVersion === 2 ? d.scope : undefined;
  if (!scope || scope.kind === 'site') return 'Site';
  if (scope.kind === 'area')
    return (
      'Area' +
      (h ? ' · ' + (h.assets.find((a) => a.id === scope.areaId)?.name ?? 'Unavailable') : '')
    );
  return scope.assetIds.length === 1
    ? 'Single asset'
    : 'Selected assets · ' + scope.assetIds.length;
}
export function parseSitePresentation(value: unknown): SitePresentation {
  if (value === undefined || value === null)
    return { schemaVersion: 1, dashboards: [], defaultDashboardId: SITE_AUTOMATIC };
  if (typeof value === 'string') value = JSON.parse(value);
  if (
    !record(value) ||
    value['schemaVersion'] !== 1 ||
    !Array.isArray(value['dashboards']) ||
    value['dashboards'].length > 20
  )
    throw new Error('Invalid site dashboard configuration.');
  if (new TextEncoder().encode(JSON.stringify(value)).length > 180000)
    throw new Error('Site dashboards exceed the 180 KB configuration limit.');
  const ids = new Set<string>(),
    names = new Set<string>();
  for (const d of value['dashboards']) {
    if (
      !record(d) ||
      typeof d['id'] !== 'string' ||
      !d['id'].trim() ||
      d['id'].length > 100 ||
      d['id'] === SITE_AUTOMATIC ||
      typeof d['name'] !== 'string' ||
      !d['name'].trim() ||
      d['name'].length > 80 ||
      (d['schemaVersion'] !== 1 && d['schemaVersion'] !== 2) ||
      !Array.isArray(d['widgets']) ||
      d['widgets'].length > 50
    )
      throw new Error('Use a dashboard name and at most 50 widgets.');
    const name = d['name'].trim().toLowerCase();
    if (ids.has(d['id']) || names.has(name))
      throw new Error('Dashboard names and IDs must be unique.');
    ids.add(d['id']);
    names.add(name);
    if (d['schemaVersion'] === 2) validateDashboardScope(d['scope']);
    else if (d['scope'] !== undefined) throw new Error('Scoped dashboards require version 2.');
    const widgetIds = new Set<string>(),
      layouts: DashboardWidgetLayout[] = [];
    for (const w of d['widgets']) {
      if (
        !record(w) ||
        typeof w['id'] !== 'string' ||
        !w['id'].trim() ||
        w['id'].length > 100 ||
        widgetIds.has(w['id']) ||
        !SITE_WIDGET_TYPES.includes(w['type'] as SiteWidgetType) ||
        typeof w['title'] !== 'string' ||
        !w['title'].trim() ||
        w['title'].length > 80 ||
        !['standard', 'accent'].includes(String(w['appearance'])) ||
        !record(w['layout'])
      )
        throw new Error('Invalid site widget configuration.');
      const l = w['layout'] as unknown as DashboardWidgetLayout;
      if (
        ![l.x, l.y, l.cols, l.rows].every(Number.isSafeInteger) ||
        l.x < 0 ||
        l.y < 0 ||
        l.cols < 4 ||
        l.rows < 4 ||
        l.x + l.cols > 24 ||
        l.y + l.rows > 2000 ||
        layouts.some((other) => layoutsOverlap(l, other))
      )
        throw new Error('Widgets must fit without overlapping.');
      if (
        siteSummary(w['type'] as SiteWidgetType) &&
        ['assetId', 'measurementId', 'cameraId'].some((key) => w[key] !== undefined)
      )
        throw new Error('Site summaries have no individual signal binding.');
      if (!siteSummary(w['type'] as SiteWidgetType)) {
        if (typeof w['assetId'] !== 'string' || !uuid.test(w['assetId']))
          throw new Error('Select an asset for each widget.');
        const field = w['type'] === 'camera' ? 'cameraId' : 'measurementId';
        if (typeof w[field] !== 'string' || !w[field].trim() || w[field].length > 128)
          throw new Error('Select a registered measurement or camera.');
      }
      for (const key of ['min', 'max'])
        if (w[key] !== undefined && (typeof w[key] !== 'number' || !Number.isFinite(w[key])))
          throw new Error('Widget bounds must be finite.');
      if (w['min'] !== undefined && w['max'] !== undefined && Number(w['min']) >= Number(w['max']))
        throw new Error('Maximum must exceed minimum.');
      widgetIds.add(w['id']);
      layouts.push(l);
    }
  }
  if (
    typeof value['defaultDashboardId'] !== 'string' ||
    (value['defaultDashboardId'] !== SITE_AUTOMATIC && !ids.has(value['defaultDashboardId']))
  )
    throw new Error('Choose an existing default dashboard.');
  return structuredClone(value) as unknown as SitePresentation;
}
export function validateSiteBindings(
  p: SitePresentation,
  allowed: ReadonlySet<string>,
  models: ReadonlyMap<string, FactoryAsset>,
): void {
  parseSitePresentation(p);
  for (const d of p.dashboards)
    for (const w of d.widgets) {
      if (siteSummary(w.type)) continue;
      const asset = w.assetId && allowed.has(w.assetId) ? models.get(w.assetId) : undefined;
      if (!asset || asset.type !== 'MACHINE')
        throw new Error('A widget asset is unavailable or outside this site.');
      if (w.type === 'camera') {
        if (!asset.model.capabilities.cameraMonitoring?.cameras.some((c) => c.id === w.cameraId))
          throw new Error('Select a camera registered on the asset.');
        continue;
      }
      const signal = asset.model.telemetry.find((s) => s.id === w.measurementId);
      if (!signal) throw new Error('A widget measurement is no longer registered.');
      if (siteNumeric(w.type) && !['number', 'integer'].includes(signal.dataType))
        throw new Error('Numeric widgets require a numeric measurement.');
      if (
        (w.type === 'state' || w.type === 'availability') &&
        (!asset.model.capabilities.stateMonitoring?.enabled ||
          signal.id !== asset.model.capabilities.stateMonitoring.signal)
      )
        throw new Error('Choose the configured state signal.');
      if (
        w.type === 'activity' &&
        (!asset.model.capabilities.activityMonitoring?.enabled ||
          signal.id !== asset.model.capabilities.activityMonitoring.active)
      )
        throw new Error('Choose the configured activity signal.');
      if (
        ['gauge', 'ringGauge', 'linearGauge'].includes(w.type) &&
        (w.min ?? signal.range?.min ?? 0) >= (w.max ?? signal.range?.max ?? 100)
      )
        throw new Error('Maximum must exceed minimum.');
    }
}
export function automaticSiteDashboard(): SiteDashboard {
  return {
    id: SITE_AUTOMATIC,
    name: 'Site overview',
    schemaVersion: 1,
    widgets: [
      {
        id: 'auto-status',
        type: 'statusGrid',
        title: 'Asset status',
        appearance: 'standard',
        layout: { x: 0, y: 0, cols: 24, rows: 7 },
      },
      {
        id: 'auto-availability',
        type: 'availabilityTable',
        title: 'Today’s availability',
        appearance: 'standard',
        layout: { x: 0, y: 7, cols: 12, rows: 7 },
      },
      {
        id: 'auto-downtime',
        type: 'downtimeRanking',
        title: 'Today’s downtime',
        appearance: 'standard',
        layout: { x: 12, y: 7, cols: 12, rows: 7 },
      },
    ],
  };
}
export function siteWidgetAdapter(w: SiteWidget): MachineDashboardWidget {
  return {
    id: w.id,
    type: siteSummary(w.type) ? 'value' : (w.type as MachineDashboardWidget['type']),
    title: w.title,
    signalId: w.measurementId ?? '',
    size: 'standard',
    appearance: w.appearance,
    layout: { ...w.layout },
    ...(w.min === undefined ? {} : { min: w.min }),
    ...(w.max === undefined ? {} : { max: w.max }),
  };
}
