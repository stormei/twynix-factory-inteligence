import type { FactoryModel, EquipmentType, TelemetryDefinition } from './factory-model.js';

export const MONITORING_PURPOSES = ['measurements', 'machine'] as const;
export type MonitoringPurpose = (typeof MONITORING_PURPOSES)[number];

/** Setup intent only; actual state and availability still require saved native capabilities. */
export const ASSET_STARTERS: ReadonlyArray<{
  id: string;
  name: string;
  equipmentType: EquipmentType;
  purpose: MonitoringPurpose;
}> = [
  { id: 'general', name: 'General asset', equipmentType: 'General asset', purpose: 'measurements' },
  { id: 'tank', name: 'Tank', equipmentType: 'Tank', purpose: 'measurements' },
  {
    id: 'environment',
    name: 'Room / area monitoring',
    equipmentType: 'Environmental monitoring point',
    purpose: 'measurements',
  },
  { id: 'meter', name: 'Electricity meter', equipmentType: 'Meter', purpose: 'measurements' },
  { id: 'machine', name: 'Machine availability', equipmentType: 'Machine', purpose: 'machine' },
];

export function configuredMachineMonitoring(model: FactoryModel): boolean {
  return !!(
    model.capabilities.stateMonitoring?.enabled ||
    model.capabilities.activityMonitoring?.enabled ||
    model.productionCalendar?.revisions.length
  );
}
export function usesMachineMonitoring(model: FactoryModel): boolean {
  return model.identity.monitoringPurpose !== 'measurements' || configuredMachineMonitoring(model);
}

export const MEASUREMENT_PRESETS: ReadonlyArray<{
  id: string;
  name: string;
  unitLabel: string;
  quantity?: TelemetryDefinition['quantity'];
  decimals?: number;
  range?: TelemetryDefinition['range'];
}> = [
  { id: 'custom', name: 'Custom measurement', unitLabel: '' },
  {
    id: 'temperature',
    name: 'Temperature',
    unitLabel: '°C',
    quantity: {
      kind: 'http://qudt.org/vocab/quantitykind/Temperature',
      unit: 'http://qudt.org/vocab/unit/DEG_C',
    },
    decimals: 1,
  },
  {
    id: 'humidity',
    name: 'Relative humidity',
    unitLabel: '%',
    quantity: {
      kind: 'http://qudt.org/vocab/quantitykind/RelativeHumidity',
      unit: 'http://qudt.org/vocab/unit/PERCENT',
    },
    range: { min: 0, max: 100 },
    decimals: 1,
  },
  {
    id: 'level',
    name: 'Tank level',
    unitLabel: '%',
    quantity: {
      kind: 'http://qudt.org/vocab/quantitykind/DimensionlessRatio',
      unit: 'http://qudt.org/vocab/unit/PERCENT',
    },
    range: { min: 0, max: 100 },
    decimals: 1,
  },
  {
    id: 'pressure',
    name: 'Pressure',
    unitLabel: 'bar',
    quantity: {
      kind: 'http://qudt.org/vocab/quantitykind/ForcePerArea',
      unit: 'http://qudt.org/vocab/unit/BAR',
    },
    decimals: 2,
  },
  {
    id: 'power',
    name: 'Power',
    unitLabel: 'kW',
    quantity: {
      kind: 'http://qudt.org/vocab/quantitykind/Power',
      unit: 'http://qudt.org/vocab/unit/KiloW',
    },
    decimals: 2,
  },
  {
    id: 'energy',
    name: 'Energy reading',
    unitLabel: 'kWh',
    quantity: {
      kind: 'http://qudt.org/vocab/quantitykind/Energy',
      unit: 'http://qudt.org/vocab/unit/KiloW-HR',
    },
    decimals: 2,
  },
];

/** Metadata from the same grouped identity read, never another per-asset telemetry request. */
export function monitoringIdentity(raw: unknown): {
  monitoringPurpose?: MonitoringPurpose;
  equipmentType?: string;
} {
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw);
    } catch {
      return {};
    }
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const value = raw as Record<string, unknown>;
  return {
    ...(MONITORING_PURPOSES.includes(value['monitoringPurpose'] as MonitoringPurpose)
      ? { monitoringPurpose: value['monitoringPurpose'] as MonitoringPurpose }
      : {}),
    ...(typeof value['equipmentType'] === 'string'
      ? { equipmentType: value['equipmentType'] }
      : {}),
  };
}
export function measurementOnlyOverview(asset: {
  monitoringPurpose?: MonitoringPurpose;
  machineState?: unknown;
  machineActive?: unknown;
}): boolean {
  return asset.monitoringPurpose === 'measurements' && !asset.machineState && !asset.machineActive;
}
