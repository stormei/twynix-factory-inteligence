import { MACHINE_STATES, type MachineState } from './factory-model.js';

export interface StateSample {
  value: unknown;
  timestamp: number;
}
export interface ObservedStateChange {
  state: MachineState;
  timestamp: number;
}

/** Records only a newer, canonical value from ThingsBoard; never infers an industrial state. */
export function observeStateChange(
  previous: StateSample | null,
  incoming: StateSample,
): ObservedStateChange | null {
  if (
    !previous ||
    !Number.isFinite(previous.timestamp) ||
    !Number.isFinite(incoming.timestamp) ||
    incoming.timestamp <= previous.timestamp
  )
    return null;
  if (
    typeof incoming.value !== 'string' ||
    !MACHINE_STATES.includes(incoming.value as MachineState)
  )
    return null;
  if (
    typeof previous.value !== 'string' ||
    !MACHINE_STATES.includes(previous.value as MachineState)
  )
    return null;
  if (previous.value === incoming.value) return null;
  return { state: incoming.value as MachineState, timestamp: incoming.timestamp };
}
