import type { TelemetryDefinition } from '../../factory/model/factory-model.js';

export interface TelemetryEntity {
  entityType: 'ASSET' | 'DEVICE' | 'ENTITY_VIEW';
  id: string;
}

export interface TelemetrySubscriptionGroup {
  entity: TelemetryEntity;
  keys: string[];
  /** Several logical signals may refer to the same physical telemetry key. */
  signals: Array<{ id: string; key: string }>;
}

/**
 * Plan only the signals requested by the owning view. This does not open sockets,
 * read telemetry, or calculate industrial state. Entity types must come from
 * ThingsBoard metadata: a UUID alone cannot distinguish an asset from a device.
 */
export function planTelemetrySubscriptions(
  machineId: string,
  definitions: readonly TelemetryDefinition[],
  requiredSignalIds: readonly string[],
  externalEntities: readonly TelemetryEntity[] = [],
): TelemetrySubscriptionGroup[] {
  if (!machineId.trim()) throw new Error('MACHINE asset ID is required');

  const definitionsById = new Map<string, TelemetryDefinition>();
  for (const definition of definitions) {
    if (!definition.id.trim() || !definition.key.trim()) {
      throw new Error('Telemetry definitions require nonempty IDs and keys');
    }
    if (definitionsById.has(definition.id)) {
      throw new Error(`Duplicate telemetry ID: ${definition.id}`);
    }
    definitionsById.set(definition.id, definition);
  }

  const entities = new Map<string, TelemetryEntity>();
  entities.set(machineId, { entityType: 'ASSET', id: machineId });
  for (const entity of externalEntities) {
    if (!entity.id.trim()) throw new Error('External entity ID is required');
    const existing = entities.get(entity.id);
    if (existing && existing.entityType !== entity.entityType) {
      throw new Error(`Conflicting entity types: ${entity.id}`);
    }
    entities.set(entity.id, { ...entity });
  }

  const groups = new Map<string, TelemetrySubscriptionGroup>();
  for (const signalId of new Set(requiredSignalIds)) {
    const definition = definitionsById.get(signalId);
    if (!definition) throw new Error(`Unknown telemetry ID: ${signalId}`);
    const entityId = definition.entityId ?? machineId;
    const entity = entities.get(entityId);
    if (!entity) throw new Error(`Unresolved telemetry entity: ${entityId}`);

    let group = groups.get(entityId);
    if (!group) {
      group = { entity: { ...entity }, keys: [], signals: [] };
      groups.set(entityId, group);
    }
    if (!group.keys.includes(definition.key)) group.keys.push(definition.key);
    group.signals.push({ id: signalId, key: definition.key });
  }

  return [...groups.values()];
}
