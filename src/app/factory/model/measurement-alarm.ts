import type { TelemetryDefinition } from './factory-model.js';
export interface MeasurementAlarm {
  schemaVersion: 1;
  measurementId: string;
  direction: 'above' | 'below';
  threshold: number;
  clearAt: number;
  delaySeconds: number;
  severity: 'WARNING' | 'MINOR' | 'MAJOR' | 'CRITICAL';
}
const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
export function validateMeasurementAlarm(a: MeasurementAlarm): void {
  if (
    a.schemaVersion !== 1 ||
    !a.measurementId ||
    !['above', 'below'].includes(a.direction) ||
    !['WARNING', 'MINOR', 'MAJOR', 'CRITICAL'].includes(a.severity) ||
    !Number.isFinite(a.threshold) ||
    !Number.isFinite(a.clearAt) ||
    !Number.isInteger(a.delaySeconds) ||
    a.delaySeconds < 0 ||
    a.delaySeconds > 3600
  )
    throw new Error('Enter finite thresholds and a delay between 0 and 3600 seconds.');
  if (a.direction === 'above' ? a.clearAt > a.threshold : a.clearAt < a.threshold)
    throw new Error('The clearing threshold must be on the normal side of the alarm threshold.');
}
/** Native ThingsBoard rules own runtime evaluation. No values are evaluated in Angular. */
export function measurementAlarmPayload(
  assetId: string,
  signal: TelemetryDefinition,
  source: { id: string; entityType: string },
  alarm: MeasurementAlarm,
) {
  validateMeasurementAlarm(alarm);
  if (
    !UUID.test(assetId) ||
    !UUID.test(source.id) ||
    !['ASSET', 'DEVICE'].includes(source.entityType) ||
    alarm.measurementId !== signal.id ||
    !['number', 'integer'].includes(signal.dataType) ||
    !signal.key
  )
    throw new Error(
      'Select a saved numeric measurement with an accessible Device or Asset source.',
    );
  const condition = (expression: string, delay = 0) => ({
    condition: {
      type: delay ? 'DURATION' : 'SIMPLE',
      expression: { type: 'TBEL', expression },
      ...(delay ? { unit: 'SECONDS', value: { staticValue: delay } } : {}),
    },
  });
  return {
    entityId: { entityType: 'ASSET', id: assetId },
    name: `Measurement · ${signal.name} · ${signal.id}`,
    configurationVersion: 0,
    debugSettings: { allEnabled: false, failuresEnabled: true },
    additionalInfo: { factoryMeasurementAlarm: alarm },
    configuration: {
      type: 'ALARM',
      arguments: {
        reading: { refEntityId: source, refEntityKey: { key: signal.key, type: 'TS_LATEST' } },
      },
      createRules: {
        [alarm.severity]: condition(
          `return reading ${alarm.direction === 'above' ? '>' : '<'} ${alarm.threshold};`,
          alarm.delaySeconds,
        ),
      },
      clearRule: condition(
        `return reading ${alarm.direction === 'above' ? '<=' : '>='} ${alarm.clearAt};`,
      ),
      propagate: false,
      propagateToOwner: false,
      propagateToOwnerHierarchy: false,
      propagateToTenant: false,
    },
  };
}
export function sameAlarmConfiguration(a: unknown, b: unknown): boolean {
  const canonical = (x: unknown): string => {
    if (Array.isArray(x)) return '[' + x.map(canonical).join(',') + ']';
    if (x && typeof x === 'object')
      return (
        '{' +
        Object.keys(x)
          .filter((k) => {
            const v = (x as Record<string, unknown>)[k];
            return (
              v !== null &&
              v !== undefined &&
              !(k === 'propagateRelationTypes' && Array.isArray(v) && !v.length)
            );
          })
          .sort()
          .map((k) => JSON.stringify(k) + ':' + canonical((x as Record<string, unknown>)[k]))
          .join(',') +
        '}'
      );
    return JSON.stringify(x) ?? '';
  };
  return canonical(a) === canonical(b);
}
