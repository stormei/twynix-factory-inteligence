import { measurementOnlyOverview } from './monitoring-profile.js';
import { acceptsCurrentReading } from './current-reading.js';
import type { MachineOverviewValue } from '../../core/realtime/thingsboard-entity-data.js';

/** Presentation of the supplied state only; freshness is never an industrial state. */
export function viewerAssetPresentation(asset: MachineOverviewValue, now: number) {
  if (measurementOnlyOverview(asset))
    return {
      state: asset.equipmentType || 'Measurements',
      canonical: 'unknown',
      freshness: 'Measurements dashboard',
      stale: false,
    };
  const state = asset.machineState?.value || 'No state data';
  const canonical = ['RUNNING', 'IDLE', 'STOPPED', 'SETUP', 'FAULT'].includes(state)
    ? state.toLowerCase()
    : 'unknown';
  const ts = asset.machineState?.timestamp;
  const age = ts === undefined ? null : now - ts;
  const freshness =
    age === null
      ? 'No update'
      : age < -60000
        ? 'Check timestamp'
        : age > 180000
          ? 'Last known state'
          : age < 60000
            ? 'Updated just now'
            : `Updated ${Math.floor(age / 60000)}m ago`;
  return { state, canonical, freshness, stale: age === null || age > 180000 || age < -60000 };
}

/** Directory snapshots replace membership, while replayed values cannot replace newer readings. */
export function mergeViewerAssets(
  current: MachineOverviewValue[],
  incoming: MachineOverviewValue[],
  snapshot: boolean,
): MachineOverviewValue[] {
  const old = new Map(current.map((a) => [a.id, a]));
  const rows = snapshot ? new Map<string, MachineOverviewValue>() : new Map(old);
  for (const asset of incoming) {
    const previous = old.get(asset.id);
    const merged = { ...previous, ...asset };
    for (const key of ['machineState', 'machineActive', 'availabilitySummary'] as const) {
      const point = previous?.[key];
      const update = asset[key];
      if (point && (!update || !acceptsCurrentReading(point.timestamp, update.timestamp)))
        merged[key] = point;
      else if (update && !acceptsCurrentReading(null, update.timestamp)) delete merged[key];
    }
    rows.set(asset.id, merged);
  }
  return [...rows.values()].sort((a, b) =>
    (a.label || a.name || '').localeCompare(b.label || b.name || ''),
  );
}
