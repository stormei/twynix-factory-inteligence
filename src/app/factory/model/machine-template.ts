import type { FactoryModel, TelemetryDefinition } from './factory-model.js';
import { parseFactoryModel } from './factory-model-validator.js';
import { AUTOMATIC_DASHBOARD_ID } from './automatic-dashboard.js';

/** Portable configuration only. Never copy machine identity, credentials, cameras or runtime calculations. */
export function machineTemplateModel(input: FactoryModel): FactoryModel {
  const source = parseFactoryModel(input as unknown as Record<string, unknown>);
  const managed = new Set([
    source.capabilities.stateMonitoring?.signal,
    source.capabilities.activityMonitoring?.active,
  ]);
  const telemetry = source.telemetry
    .filter((s) => !managed.has(s.id))
    .map((s) => {
      const copy = structuredClone(s);
      delete copy.entityId;
      copy.key = copy.id;
      return copy;
    });
  const ids = new Set(telemetry.map((s) => s.id));
  const dashboards = source.presentation.dashboards
    .map((d) => ({
      ...structuredClone(d),
      widgets: d.widgets
        .filter(
          (w) =>
            [
              'value',
              'gauge',
              'ringGauge',
              'linearGauge',
              'trend',
              'areaTrend',
              'barChart',
            ].includes(w.type) && ids.has(w.signalId),
        )
        .map((w) => structuredClone(w)),
    }))
    .filter((d) => d.widgets.length);
  const {
    monitoringPurpose,
    equipmentType,
    category,
    manufacturer,
    model,
    description,
    attributes,
  } = source.identity;
  return parseFactoryModel({
    schemaVersion: 1,
    identity: {
      ...(monitoringPurpose ? { monitoringPurpose } : {}),
      ...(equipmentType ? { equipmentType } : {}),
      ...(category ? { category } : {}),
      ...(manufacturer ? { manufacturer } : {}),
      ...(model ? { model } : {}),
      ...(description ? { description } : {}),
      ...(attributes ? { attributes: structuredClone(attributes) } : {}),
    },
    telemetry,
    capabilities: {},
    presentation: {
      dashboards,
      defaultDashboardId: dashboards.some((d) => d.id === source.presentation.defaultDashboardId)
        ? source.presentation.defaultDashboardId
        : AUTOMATIC_DASHBOARD_ID,
    },
  });
}

export interface TemplateBinding {
  id: string;
  entityId: string;
  key: string;
}
export function instantiateMachineTemplate(
  template: FactoryModel,
  bindings: TemplateBinding[],
): FactoryModel {
  const model = machineTemplateModel(template);
  if (
    bindings.length !== model.telemetry.length ||
    new Set(bindings.map((b) => b.id)).size !== bindings.length
  )
    throw new Error('Choose a source for every measurement.');
  const used = new Set<string>();
  model.telemetry = model.telemetry.map((signal): TelemetryDefinition => {
    const binding = bindings.find((b) => b.id === signal.id);
    if (
      !binding ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(binding.entityId) ||
      !binding.key.trim()
    )
      throw new Error(`Choose a source for ${signal.name}.`);
    const identity = `${binding.entityId}:${binding.key}`;
    if (used.has(identity)) throw new Error('Each measurement must use a distinct signal.');
    used.add(identity);
    return { ...signal, entityId: binding.entityId, key: binding.key };
  });
  return parseFactoryModel(model as unknown as Record<string, unknown>);
}

export interface PortableMachineTemplate {
  format: 'twynix-machine-template';
  version: 1;
  name: string;
  model: FactoryModel;
}
export function exportMachineTemplate(name: string, model: FactoryModel): PortableMachineTemplate {
  return {
    format: 'twynix-machine-template',
    version: 1,
    name: name.trim().slice(0, 128),
    model: machineTemplateModel(model),
  };
}
export function parsePortableMachineTemplate(raw: unknown): PortableMachineTemplate {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw))
    throw new Error('Invalid template file.');
  const data = raw as Record<string, unknown>;
  if (
    data['format'] !== 'twynix-machine-template' ||
    data['version'] !== 1 ||
    typeof data['name'] !== 'string' ||
    !data['name'].trim() ||
    data['name'].length > 128 ||
    !data['model'] ||
    typeof data['model'] !== 'object' ||
    Array.isArray(data['model'])
  )
    throw new Error('Unsupported machine template file.');
  const model = parseFactoryModel(data['model'] as Record<string, unknown>);
  return exportMachineTemplate(data['name'], model);
}
