import type { FactoryModel } from './factory-model.js';
export interface AvailabilityChainSpec {
  ruleChain: {
    name: string;
    type: string;
    root: boolean;
    debugMode: boolean;
    additionalInfo: Record<string, unknown>;
  };
  metadata: {
    firstNodeIndex: number;
    nodes: Array<{ type: string; configuration: Record<string, unknown>; [key: string]: unknown }>;
    connections: Array<{ fromIndex: number; toIndex: number; type: string }>;
    ruleChainConnections: unknown[];
  };
}
export function availabilityPrerequisite(model: FactoryModel): string {
  if (!model.productionCalendar?.revisions.length) return 'Save a shift calendar first.';
  const capability = model.capabilities.stateMonitoring;
  const signal = model.telemetry.find((s) => s.id === capability?.signal);
  if (
    !capability?.enabled ||
    !signal ||
    signal.key !== 'machineState' ||
    signal.entityId ||
    signal.dataType !== 'string'
  )
    return 'Save state monitoring with the machineState signal first.';
  return '';
}
function stable(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(stable).join(',') + ']';
  if (value && typeof value === 'object')
    return (
      '{' +
      Object.entries(value)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => JSON.stringify(k) + ':' + stable(v))
        .join(',') +
      '}'
    );
  return JSON.stringify(value) ?? 'null';
}
export function availabilityMetadataMatches(
  actual: unknown,
  expected: AvailabilityChainSpec['metadata'],
): boolean {
  if (!actual || typeof actual !== 'object') return false;
  const a = actual as AvailabilityChainSpec['metadata'];
  const edges = (items: AvailabilityChainSpec['metadata']['connections']) =>
    items
      .map(({ fromIndex, toIndex, type }) => ({ fromIndex, toIndex, type }))
      .sort(
        (x, y) =>
          x.fromIndex - y.fromIndex || x.toIndex - y.toIndex || x.type.localeCompare(y.type),
      );
  return (
    a.firstNodeIndex === expected.firstNodeIndex &&
    Array.isArray(a.nodes) &&
    a.nodes.length === expected.nodes.length &&
    a.nodes.every(
      (n, i) =>
        n.type === expected.nodes[i]!.type &&
        stable(n.configuration) === stable(expected.nodes[i]!.configuration),
    ) &&
    Array.isArray(a.connections) &&
    stable(edges(a.connections)) === stable(edges(expected.connections)) &&
    (!a.ruleChainConnections || a.ruleChainConnections.length === 0)
  );
}
