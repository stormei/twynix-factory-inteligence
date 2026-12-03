import { workspaceReturnUrl } from '../../core/layout/navigation-model.js';
import type { TelemetryDefinition } from './factory-model.js';

/** Only a saved numeric measurement can be selected by an engineering investigation link. */
export function measurementInvestigationId(
  id: unknown,
  definitions: readonly TelemetryDefinition[],
): string | null {
  if (typeof id !== 'string') return null;
  const signal = definitions.find((item) => item.id === id);
  return signal && ['number', 'integer'].includes(signal.dataType) ? signal.id : null;
}

export function measurementInvestigationQuery(
  id: string,
  definitions: readonly TelemetryDefinition[],
  now: number,
  origin?: unknown,
) {
  const signal = measurementInvestigationId(id, definitions);
  if (!signal || !Number.isSafeInteger(now) || now <= 0)
    throw new Error('Choose a saved numeric measurement.');
  return {
    ...(origin !== undefined ? { measurementOrigin: workspaceReturnUrl(origin, '/machines') } : {}),
    view: 'trends',
    signals: JSON.stringify([signal]),
    from: Math.max(0, now - 900000),
    to: now,
    returnMeasurement: signal,
  };
}
