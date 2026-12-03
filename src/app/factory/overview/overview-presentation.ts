import type { MachineOverviewValue } from '../../core/realtime/thingsboard-entity-data';
import { MACHINE_STATES } from '../model/factory-model';
import { availabilityPresentation } from '../model/availability-report';
import { measurementOnlyOverview } from '../model/monitoring-profile';

export function overviewStateName(state: string): string {
  return state.charAt(0) + state.slice(1).toLowerCase();
}

/** Existing display formatting and freshness only; reported state and KPI values stay authoritative. */
export class OverviewPresentation {
  readonly measurementOnly = measurementOnlyOverview;
  constructor(private readonly now: () => number) {}
  readonly stateName = overviewStateName;
  readonly availability = (machine: MachineOverviewValue) => {
    return availabilityPresentation(machine.availabilitySummary ?? null, this.now());
  };
  readonly freshness = (machine: MachineOverviewValue): string => {
    const ts = this.timestamp(machine);
    if (ts === null) return 'No update';
    if (ts > this.now() + 60000) return 'Check timestamp';
    const seconds = Math.max(0, Math.floor((this.now() - ts) / 1000));
    if (seconds < 5) return 'Updated just now';
    if (seconds < 60) return `Updated ${seconds}s ago`;
    if (seconds < 3600) return `Updated ${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `Updated ${Math.floor(seconds / 3600)}h ago`;
    return `Updated ${Math.floor(seconds / 86400)}d ago`;
  };
  readonly isFresh = (machine: MachineOverviewValue): boolean => {
    const ts = this.timestamp(machine);
    return ts !== null && this.now() - ts <= 180000 && ts <= this.now() + 60000;
  };
  readonly displayName = (machine: MachineOverviewValue): string => {
    return machine.label || machine.name || 'Unnamed asset';
  };
  readonly stateLabel = (machine: MachineOverviewValue): string => {
    if (machine.machineState?.value) {
      const value = machine.machineState.value;
      return MACHINE_STATES.includes(value as (typeof MACHINE_STATES)[number])
        ? this.stateName(value)
        : value;
    }
    if (machine.machineActive?.value === 'true') return 'Active';
    if (machine.machineActive?.value === 'false') return 'Inactive';
    return this.measurementOnly(machine)
      ? machine.equipmentType || 'Measurements'
      : 'No state data';
  };
  readonly machineStateClass = (machine: MachineOverviewValue): string => {
    const value = machine.machineState?.value;
    if (!value) return '';
    const state = value.toUpperCase();
    return MACHINE_STATES.find((supported) => supported === state) ?? '';
  };
  readonly stateIcon = (machine: MachineOverviewValue): string => {
    if (!this.isFresh(machine)) return this.timestamp(machine) ? 'fa-clock' : 'fa-minus';
    switch (this.machineStateClass(machine)) {
      case 'RUNNING':
        return 'fa-play';
      case 'IDLE':
        return 'fa-pause';
      case 'STOPPED':
        return 'fa-stop';
      case 'SETUP':
        return 'fa-wrench';
      case 'FAULT':
        return 'fa-triangle-exclamation';
      default:
        return 'fa-minus';
    }
  };
  readonly timestamp = (machine: MachineOverviewValue): number | null => {
    const ts = machine.machineState?.value
      ? machine.machineState.timestamp
      : machine.machineActive?.value
        ? machine.machineActive.timestamp
        : null;
    return ts !== null && Number.isFinite(ts) && ts > 0 ? ts : null;
  };
}
