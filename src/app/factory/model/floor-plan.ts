export interface FloorItem {
  id: string;
  kind:
    | 'machine'
    | 'area'
    | 'wall'
    | 'label'
    | 'value'
    | 'gauge'
    | 'ringGauge'
    | 'linearGauge'
    | 'trend'
    | 'image';
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  color: string;
  machineId?: string;
  /** Reference the machine's current presentation image; never duplicate its bytes here. */
  showAssetImage?: boolean;
  signalId?: string;
  imageSrc?: string;
  imageFit?: 'contain' | 'cover';
}
export interface FloorPlan {
  schemaVersion: 1;
  revision: number;
  width: number;
  height: number;
  items: FloorItem[];
}
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export function emptyFloorPlan(): FloorPlan {
  return { schemaVersion: 1, revision: 0, width: 1600, height: 1000, items: [] };
}
export function parseFloorPlan(raw: unknown): FloorPlan {
  if (typeof raw === 'string' && new TextEncoder().encode(raw).length > 180000)
    throw new Error('Floor layout storage limit reached.');
  const p = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (
    !p ||
    p.schemaVersion !== 1 ||
    !Number.isSafeInteger(p.revision) ||
    p.revision < 0 ||
    !Number.isFinite(p.width) ||
    p.width < 400 ||
    p.width > 10000 ||
    !Number.isFinite(p.height) ||
    p.height < 300 ||
    p.height > 10000 ||
    !Array.isArray(p.items) ||
    p.items.length > 500
  )
    throw new Error('Invalid floor layout.');
  const ids = new Set(),
    machines = new Set();
  for (const i of p.items) {
    if (
      !i ||
      !uuid.test(i.id) ||
      ids.has(i.id) ||
      ![
        'machine',
        'area',
        'wall',
        'label',
        'value',
        'gauge',
        'ringGauge',
        'linearGauge',
        'trend',
        'image',
      ].includes(i.kind) ||
      [i.x, i.y, i.width, i.height].some((v) => !Number.isFinite(v)) ||
      i.x < 0 ||
      i.y < 0 ||
      i.width < 10 ||
      i.height < 10 ||
      i.x + i.width > p.width ||
      i.y + i.height > p.height ||
      typeof i.label !== 'string' ||
      i.label.length > 120 ||
      typeof i.color !== 'string' ||
      !/^#[a-f0-9]{6}$/i.test(i.color)
    )
      throw new Error('Invalid floor object.');
    if (i.kind === 'machine') {
      if (i.showAssetImage !== undefined && typeof i.showAssetImage !== 'boolean')
        throw new Error('Invalid asset image option.');
      if (i.width < 100 || i.height < 60)
        throw new Error('Machine markers need at least 100 × 60.');
      if (!uuid.test(i.machineId) || machines.has(i.machineId))
        throw new Error('Place each machine once.');
      machines.add(i.machineId);
    } else if (isFloorMetric(i)) {
      if (
        !uuid.test(i.machineId) ||
        typeof i.signalId !== 'string' ||
        !i.signalId.trim() ||
        i.signalId.length > 128 ||
        i.width < 160 ||
        i.height < (i.kind === 'value' ? 120 : 180)
      )
        throw new Error(
          'Choose a configured machine measurement; widgets need a readable size (minimum width 160).',
        );
    } else if (i.machineId !== undefined) throw new Error('Invalid machine reference.');
    if (!isFloorMetric(i) && i.signalId !== undefined)
      throw new Error('Invalid measurement reference.');
    if (i.kind !== 'machine' && i.showAssetImage !== undefined)
      throw new Error('Asset image option requires a machine marker.');
    if (i.kind === 'image') {
      if (!validFloorBitmap(i.imageSrc) || !['contain', 'cover'].includes(i.imageFit))
        throw new Error('Use a PNG, JPEG or WebP bitmap.');
    } else if (i.imageSrc !== undefined || i.imageFit !== undefined)
      throw new Error('Invalid image properties.');
    ids.add(i.id);
  }
  const result: FloorPlan = {
    schemaVersion: 1,
    revision: p.revision,
    width: p.width,
    height: p.height,
    items: p.items.map((i: FloorItem) => ({
      id: i.id,
      kind: i.kind,
      x: i.x,
      y: i.y,
      width: i.width,
      height: i.height,
      label: i.label,
      color: i.color,
      ...(i.machineId ? { machineId: i.machineId } : {}),
      ...(i.showAssetImage !== undefined ? { showAssetImage: i.showAssetImage } : {}),
      ...(i.signalId ? { signalId: i.signalId } : {}),
      ...(i.imageSrc ? { imageSrc: i.imageSrc, imageFit: i.imageFit! } : {}),
    })),
  };
  if (new TextEncoder().encode(JSON.stringify(result)).length > 180000)
    throw new Error('Floor layout storage limit reached.');
  return result;
}
export function moveFloorItem(
  item: FloorItem,
  x: number,
  y: number,
  plan: FloorPlan,
  snap = 10,
): FloorItem {
  return {
    ...item,
    x: Math.max(0, Math.min(plan.width - item.width, Math.round(x / snap) * snap)),
    y: Math.max(0, Math.min(plan.height - item.height, Math.round(y / snap) * snap)),
  };
}

export function isFloorMetric(item: Pick<FloorItem, 'kind'>): boolean {
  return ['value', 'gauge', 'ringGauge', 'linearGauge', 'trend'].includes(item.kind);
}
export function validFloorBitmap(src: unknown): src is string {
  if (typeof src !== 'string' || src.length > 120000) return false;
  const match = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(src);
  if (!match) return false;
  return match[1] === 'png'
    ? match[2]!.startsWith('iVBORw0KGgo')
    : match[1] === 'jpeg'
      ? match[2]!.startsWith('/9j/')
      : match[2]!.startsWith('UklGR');
}
