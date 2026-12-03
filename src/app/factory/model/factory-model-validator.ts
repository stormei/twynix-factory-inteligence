import { parseAssetImage } from './asset-image.js';
import { parseAssetDashboardLaunch } from './asset-dashboard-launch.js';
import { MONITORING_PURPOSES } from './monitoring-profile.js';
import { parseAssetNameplate } from './asset-nameplate.js';
import { EQUIPMENT_TYPES } from './factory-model.js';
import { migrateLegacyCameraWidgets, parseMachineCameras } from './machine-cameras.js';
import { AUTOMATIC_DASHBOARD_ID } from './automatic-dashboard.js';
import { parseProductionCalendar } from './production-calendar.js';
import { validateEquipmentContext, validateExternalReferences } from './equipment-context.js';
import { DASHBOARD_COLUMNS, layoutsOverlap, normalizeDashboardLayout } from './dashboard-layout.js';
import type {
  ActivityMonitoringCapability,
  AssetIdentity,
  FactoryCapabilities,
  FactoryModel,
  FactoryPresentation,
  MachineDashboardWidget,
  DashboardWidgetType,
  StateMonitoringCapability,
  TelemetryDataType,
  TelemetryDefinition,
} from './factory-model.js';

const DATA_TYPES = new Set<TelemetryDataType>(['boolean', 'integer', 'number', 'string']);

export function parseFactoryModel(attributes: Readonly<Record<string, unknown>>): FactoryModel {
  const schemaVersion = readJsonValue(attributes['schemaVersion']);
  if (schemaVersion !== 1 && schemaVersion !== '1') {
    throw new Error('Unsupported Factory model version.');
  }

  const identity = readObject(attributes['identity'], 'identity') as AssetIdentity;
  const telemetryValue = readJsonValue(attributes['telemetry']);
  if (!Array.isArray(telemetryValue)) throw new Error('Factory model telemetry must be a list.');
  const telemetry = telemetryValue.map(parseTelemetryDefinition);
  const ids = new Set<string>();
  for (const definition of telemetry) {
    if (ids.has(definition.id)) throw new Error('Factory model contains duplicate telemetry IDs.');
    ids.add(definition.id);
  }

  const capabilitiesObject = readJsonValue(attributes['capabilities']);
  if (!isRecord(capabilitiesObject))
    throw new Error('Factory model capabilities must be an object.');
  const cameraMigration = migrateLegacyCameraWidgets(
    capabilitiesObject,
    readJsonValue(attributes['presentation']),
  );
  const capabilities = parseCapabilities(cameraMigration.capabilities);
  const activity = capabilities.activityMonitoring;
  if (activity?.enabled && !ids.has(activity.active)) {
    throw new Error('ActivityMonitoring references an unknown telemetry signal.');
  }
  const stateMonitoring = capabilities.stateMonitoring;
  if (stateMonitoring?.enabled) {
    const stateSignal = telemetry.find((item) => item.id === stateMonitoring.signal);
    if (!stateSignal) throw new Error('StateMonitoring references an unknown telemetry signal.');
    if (stateSignal.dataType !== 'string')
      throw new Error('StateMonitoring signal must use string telemetry.');
    if (stateSignal.key !== 'machineState' || stateSignal.entityId !== undefined) {
      throw new Error(
        'StateMonitoring must reference machineState telemetry on the MACHINE asset.',
      );
    }
  }

  const presentation = parsePresentation(cameraMigration.presentation, telemetry, capabilities);

  validateIdentity(identity);
  if (identity.nameplate !== undefined)
    identity.nameplate = parseAssetNameplate(identity.nameplate);
  const productionCalendar = parseProductionCalendar(
    readJsonValue(attributes['productionCalendar']),
  );
  return {
    schemaVersion: 1,
    identity,
    telemetry,
    capabilities,
    presentation,
    ...(productionCalendar ? { productionCalendar } : {}),
  };
}

function parsePresentation(
  value: unknown,
  telemetry: TelemetryDefinition[],
  capabilities: FactoryCapabilities,
): FactoryPresentation {
  // Older machine assets may not have a presentation attribute yet.
  if (value === undefined || value === null) return { dashboards: [] };
  if (!isRecord(value)) throw new Error('Factory model presentation must be an object.');
  const launch = {
    ...(value['image'] === undefined ? {} : { image: parseAssetImage(value['image']) }),
    ...(value['launchDashboard'] === undefined
      ? {}
      : { launchDashboard: parseAssetDashboardLaunch(value['launchDashboard']) }),
  };
  const legacyDashboard = value['dashboard'];
  if (value['dashboards'] === undefined && legacyDashboard !== undefined) {
    const legacy = parseDashboard(
      {
        ...(legacyDashboard as Record<string, unknown>),
        id: 'default-dashboard',
        name: 'Main dashboard',
      },
      telemetry,
      capabilities,
    );
    return { dashboards: [legacy], defaultDashboardId: legacy.id, ...launch };
  }
  if (
    Object.keys(value).some(
      (key) => !['dashboards', 'defaultDashboardId', 'launchDashboard', 'image'].includes(key),
    )
  ) {
    throw new Error('Factory model contains an unsupported presentation setting.');
  }
  const dashboardValues = value['dashboards'] ?? [];
  if (!Array.isArray(dashboardValues)) throw new Error('Factory dashboards must be a list.');
  const dashboards = dashboardValues.map((item) => parseDashboard(item, telemetry, capabilities));
  const ids = new Set<string>();
  for (const dashboard of dashboards) {
    if (dashboard.id === AUTOMATIC_DASHBOARD_ID)
      throw new Error('Automatic dashboard ID is reserved.');
    if (ids.has(dashboard.id)) throw new Error('Factory dashboard IDs must be unique per machine.');
    ids.add(dashboard.id);
  }
  const defaultValue = value['defaultDashboardId'];
  if (defaultValue === AUTOMATIC_DASHBOARD_ID)
    return { dashboards, defaultDashboardId: AUTOMATIC_DASHBOARD_ID, ...launch };
  if (!dashboards.length) {
    if (defaultValue !== undefined && defaultValue !== null) {
      throw new Error('A default dashboard must reference a dashboard on this machine.');
    }
    return { dashboards: [], ...launch };
  }
  const defaultDashboardId = defaultValue === undefined ? dashboards[0]!.id : defaultValue;
  if (typeof defaultDashboardId !== 'string' || !ids.has(defaultDashboardId)) {
    throw new Error('A default dashboard must reference a dashboard on this machine.');
  }
  return { dashboards, defaultDashboardId, ...launch };
}

function parseDashboard(
  value: unknown,
  telemetry: TelemetryDefinition[],
  capabilities: FactoryCapabilities,
) {
  if (
    !isRecord(value) ||
    !nonEmptyString(value['id']) ||
    !nonEmptyString(value['name']) ||
    (value['schemaVersion'] !== 1 && value['schemaVersion'] !== 2) ||
    !Array.isArray(value['widgets'])
  ) {
    throw new Error('Factory dashboard configuration is invalid.');
  }
  const widgetIds = new Set<string>();
  const widgets = value['widgets'].map((item) => {
    const widget = parseDashboardWidget(
      item,
      value['schemaVersion'] === 1 ? 12 : DASHBOARD_COLUMNS,
    );
    if (widgetIds.has(widget.id))
      throw new Error('Factory dashboard contains duplicate widget IDs.');
    widgetIds.add(widget.id);
    if (widget.type === 'camera') {
      if (
        !capabilities.cameraMonitoring?.cameras.some(
          (camera) => camera.id === widget.cameraSourceId,
        )
      )
        throw new Error('Camera widget source is not registered on this machine.');
      return widget;
    }
    const signal = telemetry.find((definition) => definition.id === widget.signalId);
    if (!signal)
      throw new Error(
        'Factory dashboard references a telemetry signal that is not configured on this machine.',
      );
    if (
      ['gauge', 'ringGauge', 'linearGauge', 'trend', 'areaTrend', 'barChart'].includes(
        widget.type,
      ) &&
      signal.dataType !== 'number' &&
      signal.dataType !== 'integer'
    ) {
      throw new Error('Factory dashboard gauge widgets must use numeric telemetry.');
    }
    if (
      (widget.type === 'state' ||
        widget.type === 'stateChanges' ||
        widget.type === 'availability' ||
        widget.type === 'availabilityTimeline') &&
      widget.signalId !== capabilities.stateMonitoring?.signal
    ) {
      throw new Error('Factory state widgets must use the configured machine state signal.');
    }
    if (
      (widget.type === 'state' ||
        widget.type === 'stateChanges' ||
        widget.type === 'availability' ||
        widget.type === 'availabilityTimeline') &&
      (!capabilities.stateMonitoring?.enabled || signal.dataType !== 'string')
    ) {
      throw new Error('Factory state widgets require enabled StateMonitoring string telemetry.');
    }
    if (widget.type === 'activity' && widget.signalId !== capabilities.activityMonitoring?.active) {
      throw new Error('Factory activity widgets must use the configured machine activity signal.');
    }
    if (
      widget.type === 'activity' &&
      (!capabilities.activityMonitoring?.enabled || signal.dataType !== 'boolean')
    ) {
      throw new Error(
        'Factory activity widgets require enabled ActivityMonitoring boolean telemetry.',
      );
    }
    return widget;
  });
  const positioned = normalizeDashboardLayout(
    widgets,
    value['schemaVersion'] === 1 ? 12 : DASHBOARD_COLUMNS,
  );
  for (let i = 0; i < positioned.length; i++) {
    if (
      positioned.slice(i + 1).some((other) => layoutsOverlap(positioned[i]!.layout!, other.layout!))
    ) {
      throw new Error('Factory dashboard widget positions must not overlap.');
    }
  }
  const migrated =
    value['schemaVersion'] === 1
      ? positioned.map((widget) => ({
          ...widget,
          layout: {
            x: widget.layout!.x * 2,
            y: widget.layout!.y * 2,
            cols: widget.layout!.cols * 2,
            rows: widget.layout!.rows * 2,
          },
        }))
      : positioned;
  return { id: value['id'], name: value['name'], schemaVersion: 2 as const, widgets: migrated };
}

function parseDashboardWidget(value: unknown, columns = DASHBOARD_COLUMNS): MachineDashboardWidget {
  const types = new Set<DashboardWidgetType>([
    'camera',
    'value',
    'gauge',
    'ringGauge',
    'linearGauge',
    'trend',
    'areaTrend',
    'barChart',
    'state',
    'stateChanges',
    'availability',
    'availabilityTimeline',
    'activity',
  ]);
  if (
    !isRecord(value) ||
    !nonEmptyString(value['id']) ||
    (value['type'] === 'camera' ? value['signalId'] !== '' : !nonEmptyString(value['signalId'])) ||
    !nonEmptyString(value['title']) ||
    typeof value['type'] !== 'string' ||
    !types.has(value['type'] as DashboardWidgetType) ||
    (value['size'] !== 'standard' && value['size'] !== 'wide') ||
    (value['appearance'] !== 'standard' && value['appearance'] !== 'accent') ||
    (value['min'] !== undefined && !isFiniteNumber(value['min'])) ||
    (value['max'] !== undefined && !isFiniteNumber(value['max'])) ||
    (value['availabilityTarget'] !== undefined &&
      (!isFiniteNumber(value['availabilityTarget']) ||
        value['availabilityTarget'] < 0 ||
        value['availabilityTarget'] > 100))
  ) {
    throw new Error('Factory dashboard contains an invalid widget.');
  }
  if (
    ['gauge', 'ringGauge', 'linearGauge'].includes(String(value['type'])) &&
    (value['min'] !== undefined || value['max'] !== undefined)
  ) {
    if (
      isFiniteNumber(value['min']) &&
      isFiniteNumber(value['max']) &&
      value['min'] >= value['max']
    ) {
      throw new Error('Factory dashboard gauges need a valid minimum and a greater maximum.');
    }
  }
  if (
    value['type'] === 'camera' &&
    (!nonEmptyString(value['cameraSourceId']) ||
      Object.keys(value).some(
        (key) =>
          /url|password|username|token|apikey/i.test(key) ||
          ['cameraAssetId', 'cameraRefreshIntervalMs', 'cameraFit'].includes(key),
      ))
  )
    throw new Error('Camera widgets must reference a registered machine camera.');
  const layout = value['layout'];
  if (
    layout !== undefined &&
    (!isRecord(layout) ||
      !['x', 'y', 'cols', 'rows'].every((key) => Number.isSafeInteger(layout[key])) ||
      (layout['x'] as number) < 0 ||
      (layout['y'] as number) < 0 ||
      (layout['cols'] as number) < 2 ||
      (layout['rows'] as number) < 2 ||
      (layout['x'] as number) + (layout['cols'] as number) > columns ||
      (layout['y'] as number) + (layout['rows'] as number) > (columns === 12 ? 1000 : 2000))
  ) {
    throw new Error('Factory dashboard contains an invalid widget layout.');
  }
  return value as unknown as MachineDashboardWidget;
}

export function readJsonValue(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return value;
  }
}

function parseTelemetryDefinition(value: unknown): TelemetryDefinition {
  if (
    !isRecord(value) ||
    !nonEmptyString(value['id']) ||
    !nonEmptyString(value['key']) ||
    !nonEmptyString(value['name']) ||
    typeof value['dataType'] !== 'string' ||
    !DATA_TYPES.has(value['dataType'] as TelemetryDataType)
  ) {
    throw new Error('Factory model contains an invalid telemetry definition.');
  }

  if (value['entityId'] !== undefined && !nonEmptyString(value['entityId'])) {
    throw new Error('Factory model contains an invalid telemetry source.');
  }
  if (value['description'] !== undefined && typeof value['description'] !== 'string') {
    throw new Error('Factory model contains an invalid telemetry description.');
  }
  if (value['semanticId'] !== undefined && typeof value['semanticId'] !== 'string') {
    throw new Error('Factory model contains an invalid telemetry semantic ID.');
  }
  if (value['historize'] !== undefined && typeof value['historize'] !== 'boolean') {
    throw new Error('Factory model contains an invalid telemetry historize flag.');
  }
  if (
    value['decimals'] !== undefined &&
    (!Number.isInteger(value['decimals']) ||
      Number(value['decimals']) < 0 ||
      Number(value['decimals']) > 10)
  ) {
    throw new Error('Factory model contains invalid telemetry decimals.');
  }
  if (
    value['quantity'] !== undefined &&
    (!isRecord(value['quantity']) ||
      !nonEmptyString(value['quantity']['kind']) ||
      !nonEmptyString(value['quantity']['unit']))
  ) {
    throw new Error('Factory model contains invalid telemetry quantity metadata.');
  }
  if (
    value['range'] !== undefined &&
    (!isRecord(value['range']) ||
      (value['range']['min'] !== undefined && !isFiniteNumber(value['range']['min'])) ||
      (value['range']['max'] !== undefined && !isFiniteNumber(value['range']['max'])))
  ) {
    throw new Error('Factory model contains an invalid telemetry range.');
  }

  if (
    isRecord(value['range']) &&
    isFiniteNumber(value['range']['min']) &&
    isFiniteNumber(value['range']['max']) &&
    value['range']['min'] >= value['range']['max']
  )
    throw new Error('Measurement minimum must be lower than maximum.');

  const band = value['operatingBand'];
  if (
    band !== undefined &&
    (!isRecord(band) ||
      !isFiniteNumber(band['min']) ||
      !isFiniteNumber(band['max']) ||
      band['min'] >= band['max'])
  )
    throw new Error('Operating band requires a minimum lower than its maximum.');
  return value as unknown as TelemetryDefinition;
}

function parseCapabilities(value: Record<string, unknown>): FactoryCapabilities {
  const activityValue = value['activityMonitoring'];
  const stateValue = value['stateMonitoring'];
  const capabilities: FactoryCapabilities = {};
  if (value['cameraMonitoring'] !== undefined)
    capabilities.cameraMonitoring = { cameras: parseMachineCameras(value['cameraMonitoring']) };
  if (activityValue !== undefined) {
    if (
      !isRecord(activityValue) ||
      typeof activityValue['enabled'] !== 'boolean' ||
      typeof activityValue['label'] !== 'string' ||
      typeof activityValue['active'] !== 'string'
    ) {
      throw new Error('Factory model contains an invalid ActivityMonitoring capability.');
    }
    capabilities.activityMonitoring = activityValue as unknown as ActivityMonitoringCapability;
  }
  if (stateValue !== undefined) {
    if (
      !isRecord(stateValue) ||
      typeof stateValue['enabled'] !== 'boolean' ||
      typeof stateValue['signal'] !== 'string'
    ) {
      throw new Error('Factory model contains an invalid StateMonitoring capability.');
    }
    capabilities.stateMonitoring = stateValue as unknown as StateMonitoringCapability;
  }
  return capabilities;
}

function validateIdentity(value: AssetIdentity): void {
  if (
    value.monitoringPurpose !== undefined &&
    !MONITORING_PURPOSES.includes(value.monitoringPurpose)
  )
    throw new Error('Choose a supported monitoring purpose.');
  if (value.equipmentType !== undefined && !EQUIPMENT_TYPES.includes(value.equipmentType)) {
    throw new Error('Choose a supported equipment type.');
  }
  if (value.equipmentContext !== undefined) validateEquipmentContext(value.equipmentContext);
  if (value.externalReferences !== undefined) validateExternalReferences(value.externalReferences);
  if (value.attributes !== undefined) {
    if (!isRecord(value.attributes) || Object.keys(value.attributes).length > 50) {
      throw new Error('Machine attributes must be an object with at most 50 entries.');
    }
    for (const [key, attribute] of Object.entries(value.attributes)) {
      if (
        !/^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/.test(key) ||
        !(['string', 'boolean'].includes(typeof attribute) || isFiniteNumber(attribute))
      ) {
        throw new Error('Machine attributes need valid keys and text, numeric, or boolean values.');
      }
    }
  }
  for (const field of [
    'description',
    'category',
    'manufacturer',
    'model',
    'serialNumber',
  ] as const) {
    if (value[field] !== undefined && typeof value[field] !== 'string') {
      throw new Error('Factory model identity contains an invalid field.');
    }
  }
}

function readObject(value: unknown, field: string): Record<string, unknown> {
  const parsed = readJsonValue(value);
  if (!isRecord(parsed)) throw new Error(`Factory model ${field} must be an object.`);
  return parsed;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}
