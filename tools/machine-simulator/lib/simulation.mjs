export const MACHINE_COUNT = 5;
export const DEFAULT_INTERVAL_MS = 2000;
export const MIN_INTERVAL_MS = 1000;
export const MAX_INTERVAL_MS = 60000;

export const SIMULATED_MACHINES = Array.from({ length: MACHINE_COUNT }, (_, index) => ({
  id: `SIM-MACHINE-${String(index + 1).padStart(2, '0')}`,
  label: `Simulated machine ${String(index + 1).padStart(2, '0')}`,
}));

export const STATUS_CODES = Object.freeze({
  running: 1,
  idle: 2,
  stopped: 3,
  setup: 4,
  fault: 5,
});

// A complete 100-second machine cycle. This describes only synthetic input
// readings; machineState and machineActive are intentionally not published.
const CYCLE = [
  { state: 'RUNNING', durationMs: 34000 },
  { state: 'IDLE', durationMs: 14000 },
  { state: 'SETUP', durationMs: 10000 },
  { state: 'RUNNING', durationMs: 18000 },
  { state: 'FAULT', durationMs: 6000 },
  { state: 'STOPPED', durationMs: 18000 },
];
const CYCLE_MS = CYCLE.reduce((sum, step) => sum + step.durationMs, 0);

export function machineStateAt(elapsedMs, machineIndex = 0) {
  const offset = (machineIndex * 19000) % CYCLE_MS;
  let phase = ((Math.max(0, elapsedMs) + offset) % CYCLE_MS);
  for (const step of CYCLE) {
    if (phase < step.durationMs) return step.state;
    phase -= step.durationMs;
  }
  return 'STOPPED';
}

export function telemetryAt(elapsedMs, machineIndex = 0, timestamp = Date.now()) {
  const state = machineStateAt(elapsedMs, machineIndex);
  const wave = Math.sin((Math.max(0, elapsedMs) / 1000 + machineIndex * 13) / 5);
  const running = state === 'RUNNING';
  const spindleSpeed = running ? Math.round(3200 + (wave + 1) * 2500) : 0;
  const temperature = Number((31 + (running ? 17 : 7) + (wave + 1) * 1.4).toFixed(1));
  const powerKw = Number((0.35 + (running ? 5.1 + wave * 0.65 : state === 'SETUP' ? 1.8 : 0.25)).toFixed(2));
  const elapsedSeconds = Math.floor(Math.max(0, elapsedMs) / 1000);
  const partCount = machineIndex * 120 + Math.floor(elapsedSeconds / 95);
  const vibration = Number((running ? 0.8 + (wave + 1) * 0.24 : 0.12 + Math.abs(wave) * 0.08).toFixed(2));

  return {
    ts: timestamp,
    values: {
      statusCode: STATUS_CODES[state.toLowerCase()],
      spindleSpeed,
      temperature,
      powerKw,
      cycleActive: running,
      partCount,
      vibration,
    },
  };
}

export function normalizeInterval(value) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return DEFAULT_INTERVAL_MS;
  return Math.max(MIN_INTERVAL_MS, Math.min(MAX_INTERVAL_MS, Math.round(parsed)));
}
