import type { AssetNameplate } from './asset-nameplate.js';
import type { ProductionCalendar } from './production-calendar.js';
import type { EquipmentContext, ExternalEquipmentReference } from './equipment-context.js';

/** Factory Contract v1. ThingsBoard owns native asset identity and relationships. */
export type FactoryAssetType = 'FACTORY' | 'AREA' | 'MACHINE' | 'MACHINE_TEMPLATE';

export const EQUIPMENT_TYPES = [
  'Machine',
  'Robot',
  'Assembly cell',
  'Test bench',
  'Tank',
  'Environmental monitoring point',
  'Meter',
  'General asset',
  'Other',
] as const;
export type EquipmentType = (typeof EQUIPMENT_TYPES)[number];

export interface AssetIdentity {
  /** Optional setup intent; absent preserves the legacy machine workflow. */
  monitoringPurpose?: import('./monitoring-profile.js').MonitoringPurpose;
  /** Nameplate extensions; manufacturer/model/serialNumber remain shared identity fields. */
  nameplate?: AssetNameplate;
  /** Descriptive equipment classification; native ThingsBoard type stays MACHINE. */
  equipmentType?: EquipmentType;
  /** Operational role path; physical identity remains manufacturer/model/serialNumber. */
  equipmentContext?: EquipmentContext;
  externalReferences?: ExternalEquipmentReference[];
  description?: string;
  category?: string;
  manufacturer?: string;
  model?: string;
  serialNumber?: string;
  /** Static machine metadata, kept inside the structured identity attribute. */
  attributes?: Record<string, string | number | boolean>;
}

export type TelemetryDataType = 'boolean' | 'integer' | 'number' | 'string';
export const MACHINE_STATES = ['RUNNING', 'IDLE', 'STOPPED', 'SETUP', 'FAULT'] as const;
export type MachineState = (typeof MACHINE_STATES)[number];

export interface TelemetryQuantity {
  kind: string;
  unit: string;
}

export interface TelemetryRange {
  min?: number;
  max?: number;
}

export interface TelemetryDefinition {
  id: string;
  /** Omitted for telemetry on the current MACHINE asset. */
  entityId?: string;
  key: string;
  name: string;
  description?: string;
  semanticId?: string;
  dataType: TelemetryDataType;
  quantity?: TelemetryQuantity;
  historize?: boolean;
  range?: TelemetryRange;
  /** Explicit display metadata; never an alarm rule or inferred industrial state. */
  operatingBand?: TelemetryRange;
  decimals?: number;
}

export interface ActivityMonitoringCapability {
  enabled: boolean;
  label: string;
  /** References TelemetryDefinition.id; calculation remains in ThingsBoard. */
  active: string;
}

export interface StateMonitoringCapability {
  enabled: boolean;
  /** References a string TelemetryDefinition whose values are normalized in ThingsBoard. */
  signal: string;
}

export interface MachineCamera {
  id: string;
  name: string;
  cameraAssetId: string;
  refreshIntervalMs: number;
  fit: 'contain' | 'cover';
}

export interface FactoryCapabilities {
  cameraMonitoring?: { cameras: MachineCamera[] };
  activityMonitoring?: ActivityMonitoringCapability;
  stateMonitoring?: StateMonitoringCapability;
}

export type DashboardWidgetType =
  | 'camera'
  | 'value'
  | 'gauge'
  | 'ringGauge'
  | 'linearGauge'
  | 'trend'
  | 'areaTrend'
  | 'barChart'
  | 'state'
  | 'stateChanges'
  | 'availability'
  | 'availabilityTimeline'
  | 'activity';
export type DashboardWidgetSize = 'standard' | 'wide';
export type DashboardWidgetAppearance = 'standard' | 'accent';

export interface DashboardWidgetLayout {
  x: number;
  y: number;
  cols: number;
  rows: number;
}

/** Presentation-only configuration. Signal values and industrial state stay authoritative in ThingsBoard. */
export interface MachineDashboardWidget {
  id: string;
  type: DashboardWidgetType;
  /** Empty for cameras; cameraAssetId references the authorized TwynIX camera. */
  signalId: string;
  /** References a camera registered in the MACHINE capability. */
  cameraSourceId?: string;
  title: string;
  size: DashboardWidgetSize;
  appearance: DashboardWidgetAppearance;
  /** Optional presentation target; never changes the calculated availability. */
  availabilityTarget?: number;
  /** 24-column layout; omitted only on legacy widgets. */
  layout?: DashboardWidgetLayout;
  min?: number;
  max?: number;
}

export interface MachineDashboardDefinition {
  id: string;
  name: string;
  schemaVersion: 1 | 2;
  widgets: MachineDashboardWidget[];
}

export interface FactoryPresentation {
  /** Optional bounded raster representation, separate from cameras and telemetry. */
  image?: string;
  launchDashboard?: import('./asset-dashboard-launch.js').AssetDashboardLaunch | null;
  dashboards: MachineDashboardDefinition[];
  defaultDashboardId?: string;
}

/** Structured SERVER_SCOPE attributes, separate from ThingsBoard native identity. */
export interface FactoryModel {
  productionCalendar?: ProductionCalendar;
  schemaVersion: 1;
  identity: AssetIdentity;
  telemetry: TelemetryDefinition[];
  capabilities: FactoryCapabilities;
  /** UI layout only; this never duplicates ThingsBoard's current-state or realtime data. */
  presentation: FactoryPresentation;
}

/** Application projection, not an additional persisted asset database. */
export interface FactoryAsset {
  /** Load-time migration evidence; never a persisted model field. */
  cameraConfigurationPending?: boolean;
  id: string;
  name: string;
  label?: string;
  type: FactoryAssetType;
  model: FactoryModel;
}

export type FactoryRelationType = 'Contains' | 'UsesTemplate';

export interface HistoryQuery {
  entityId: string;
  signals: string[];
  from: number;
  to: number;
  maxPoints?: number;
  aggregation?: 'none' | 'avg' | 'min' | 'max' | 'sum';
}

/** Transport design only; IoTDB MQTT encoding is not implemented yet. */
export interface HistorianEventV1 {
  version: 1;
  assetId: string;
  assetName: string;
  /** Original source timestamp in milliseconds; all values share this timestamp. */
  timestamp: number;
  values: Record<string, boolean | number | string>;
}
