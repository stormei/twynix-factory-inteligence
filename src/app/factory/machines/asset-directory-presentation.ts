import type { MachineOverviewValue } from '../../core/realtime/thingsboard-entity-data';
import { MACHINE_STATES } from '../model/factory-model';
import { measurementOnlyOverview } from '../model/monitoring-profile';

/** Directory display only; native reported state and timestamps remain unchanged. */
export class AssetDirectoryPresentation {
  constructor(private readonly now: () => number) {}
  readonly stateLabel = (machine: MachineOverviewValue): string => {
    if (measurementOnlyOverview(machine)) return 'Measurements';
    const state = machine.machineState?.value?.toUpperCase();
    return state && MACHINE_STATES.includes(state as (typeof MACHINE_STATES)[number])
      ? state
      : 'No state signal';
  };

  readonly freshnessLabel = (machine: MachineOverviewValue): string => {
    if (measurementOnlyOverview(machine)) return '';
    const timestamp = this.stateTimestamp(machine);
    if (!timestamp) return 'No timestamp';
    if (timestamp > this.now() + 60000) return 'Check timestamp';
    return this.now() - timestamp > 180000 ? 'Stale data' : '';
  };

  readonly displayName = (machine: MachineOverviewValue): string => {
    return machine.label || machine.name || 'Unnamed asset';
  };

  readonly stateTimestamp = (machine: MachineOverviewValue): number | null => {
    return machine.machineState?.timestamp ?? null;
  };
}
