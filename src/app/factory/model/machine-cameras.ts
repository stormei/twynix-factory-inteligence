import type { FactoryModel, MachineCamera, MachineDashboardWidget } from './factory-model.js';
const uuid = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;
const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
export function parseMachineCameras(value: unknown): MachineCamera[] {
  if (
    !record(value) ||
    !Array.isArray(value['cameras']) ||
    value['cameras'].length > 16 ||
    Object.keys(value).some((k) => k !== 'cameras')
  )
    throw new Error('Camera monitoring needs a list of at most 16 cameras.');
  const ids = new Set<string>();
  const sources = new Set<string>();
  return value['cameras'].map((item) => {
    if (
      !record(item) ||
      typeof item['id'] !== 'string' ||
      !/^[a-zA-Z0-9:_-]{1,80}$/.test(item['id']) ||
      typeof item['name'] !== 'string' ||
      !item['name'].trim() ||
      item['name'].length > 128 ||
      typeof item['cameraAssetId'] !== 'string' ||
      !uuid.test(item['cameraAssetId']) ||
      typeof item['refreshIntervalMs'] !== 'number' ||
      ![0, 1000, 2000, 5000, 10000, 30000].includes(item['refreshIntervalMs']) ||
      !['contain', 'cover'].includes(String(item['fit'])) ||
      Object.keys(item).some(
        (key) => !['id', 'name', 'cameraAssetId', 'refreshIntervalMs', 'fit'].includes(key),
      )
    )
      throw new Error('Camera needs a name, cameran asset and supported display settings.');
    const source = item['cameraAssetId'].toLowerCase();
    if (ids.has(item['id']) || sources.has(source))
      throw new Error('Camera sources must be unique on the machine.');
    ids.add(item['id']);
    sources.add(source);
    return { ...item, cameraAssetId: source } as unknown as MachineCamera;
  });
}
export function resolveWidgetCamera(
  model: FactoryModel | undefined,
  widget: MachineDashboardWidget,
): MachineCamera | null {
  return (
    model?.capabilities.cameraMonitoring?.cameras.find(
      (camera) => camera.id === widget.cameraSourceId,
    ) ?? null
  );
}

/** Reopen the earlier direct-widget prototype as registered machine sources, without mutating input. */
export function migrateLegacyCameraWidgets(
  capabilities: Record<string, unknown>,
  presentation: unknown,
) {
  if (!record(presentation)) return { capabilities, presentation };
  const declared = capabilities['cameraMonitoring'] !== undefined;
  const cameras = declared ? parseMachineCameras(capabilities['cameraMonitoring']) : [];
  let migrated = false;
  const migrateDashboard = (dashboard: unknown): unknown => {
    if (!record(dashboard) || !Array.isArray(dashboard['widgets'])) return dashboard;
    const widgets = dashboard['widgets'].map((widget) => {
      if (!record(widget) || widget['type'] !== 'camera' || widget['cameraSourceId'] !== undefined)
        return widget;
      if (Object.keys(widget).some((k) => /url|password|username|token|apikey/i.test(k)))
        throw new Error('Camera secrets must remain in TwynIX.');
      const asset = widget['cameraAssetId'];
      let camera = cameras.find(
        (c) => typeof asset === 'string' && c.cameraAssetId === asset.toLowerCase(),
      );
      if (!camera) {
        if (declared) throw new Error('Camera widget source is not registered on this machine.');
        const candidate = {
          id: `camera-${asset}`,
          name: widget['title'],
          cameraAssetId: asset,
          refreshIntervalMs: widget['cameraRefreshIntervalMs'] ?? 5000,
          fit: widget['cameraFit'] ?? 'contain',
        };
        camera = parseMachineCameras({ cameras: [candidate] })[0]!;
        cameras.push(camera);
      }
      migrated = true;
      const { cameraAssetId, cameraRefreshIntervalMs, cameraFit, ...rest } = widget;
      return { ...rest, cameraSourceId: camera.id };
    });
    return { ...dashboard, widgets };
  };
  const updated = {
    ...presentation,
    ...(Array.isArray(presentation['dashboards'])
      ? { dashboards: presentation['dashboards'].map(migrateDashboard) }
      : {}),
    ...(presentation['dashboard'] !== undefined
      ? { dashboard: migrateDashboard(presentation['dashboard']) }
      : {}),
  };
  return {
    capabilities: migrated
      ? { ...capabilities, cameraMonitoring: { cameras: parseMachineCameras({ cameras }) } }
      : capabilities,
    presentation: updated,
  };
}
