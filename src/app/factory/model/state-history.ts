import { MACHINE_STATES, type MachineState } from './factory-model.js';

export interface HistoricalStatePoint {
  state: MachineState;
  timestamp: number;
}

export interface StateHistorySegment {
  start: number;
  end: number;
  state: MachineState | null;
}

export interface StateHistoryTransition {
  from: MachineState;
  to: MachineState;
  timestamp: number;
}

function sampleContinuityMs(
  samples: readonly HistoricalStatePoint[],
  maxSampleGapMs: number,
): number {
  const gaps = samples
    .slice(1)
    .map((sample, index) => sample.timestamp - samples[index]!.timestamp)
    .filter((gap) => gap > 0)
    .sort((a, b) => a - b);
  const typicalGap = gaps.length ? gaps[Math.floor((gaps.length - 1) / 2)]! : maxSampleGapMs;
  return Math.min(maxSampleGapMs, Math.max(30_000, typicalGap * 4));
}

/** A missing sample interval is displayed as unknown, never as an industrial state. */
export function stateHistorySamples(
  values: unknown,
  start: number,
  end: number,
): HistoricalStatePoint[] {
  if (!Array.isArray(values)) return [];
  const samples: HistoricalStatePoint[] = [];
  for (const item of values) {
    if (!item || typeof item !== 'object') continue;
    const { ts, value } = item as { ts?: unknown; value?: unknown };
    if (
      typeof ts !== 'number' ||
      !Number.isFinite(ts) ||
      ts < start ||
      ts > end ||
      typeof value !== 'string' ||
      !MACHINE_STATES.includes(value as MachineState)
    )
      continue;
    samples.push({ state: value as MachineState, timestamp: ts });
  }
  samples.sort((a, b) => a.timestamp - b.timestamp);
  return samples.filter(
    (sample, index) => index === 0 || sample.timestamp !== samples[index - 1]?.timestamp,
  );
}

/** Displays only recorded ThingsBoard values; the first sample is an observation, not a transition. */
export function stateHistoryPoints(
  values: unknown,
  start: number,
  end: number,
): HistoricalStatePoint[] {
  const samples = stateHistorySamples(values, start, end);
  const observations: HistoricalStatePoint[] = [];
  for (const sample of samples) {
    const last = observations.at(-1);
    if (last?.timestamp === sample.timestamp) continue;
    if (last?.state === sample.state) continue;
    observations.push(sample);
  }
  return observations;
}

/** Constructs a single-lane presentation timeline from recorded samples. */
export function stateHistorySegments(
  values: readonly HistoricalStatePoint[],
  start: number,
  end: number,
  maxSampleGapMs = 5 * 60_000,
): StateHistorySegment[] {
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return [];
  const samples = stateHistorySamples(
    values.map((item) => ({ ts: item.timestamp, value: item.state })),
    start,
    end,
  );
  const continuityMs = sampleContinuityMs(samples, maxSampleGapMs);
  const segments: StateHistorySegment[] = [];
  const add = (from: number, to: number, state: MachineState | null) => {
    if (to <= from) return;
    const previous = segments.at(-1);
    if (previous?.state === state && previous.end === from) previous.end = to;
    else segments.push({ start: from, end: to, state });
  };
  if (!samples.length) {
    add(start, end, null);
    return segments;
  }
  add(start, samples[0]!.timestamp, null);
  for (let index = 0; index < samples.length - 1; index++) {
    const current = samples[index]!;
    const next = samples[index + 1]!;
    add(
      current.timestamp,
      next.timestamp,
      next.timestamp - current.timestamp <= continuityMs ? current.state : null,
    );
  }
  const last = samples.at(-1)!;
  add(
    last.timestamp,
    end,
    end - last.timestamp <= Math.min(continuityMs, 30_000) ? last.state : null,
  );
  return segments;
}

export function stateHistoryTransitions(
  values: readonly HistoricalStatePoint[],
  start: number,
  end: number,
  maxSampleGapMs = 5 * 60_000,
): StateHistoryTransition[] {
  const samples = stateHistorySamples(
    values.map((item) => ({ ts: item.timestamp, value: item.state })),
    start,
    end,
  );
  const continuityMs = sampleContinuityMs(samples, maxSampleGapMs);
  const transitions: StateHistoryTransition[] = [];
  for (let index = 1; index < samples.length; index++) {
    const previous = samples[index - 1]!;
    const current = samples[index]!;
    if (current.state !== previous.state && current.timestamp - previous.timestamp <= continuityMs)
      transitions.push({ from: previous.state, to: current.state, timestamp: current.timestamp });
  }
  return transitions;
}

/** Live display holds the last reported value; never use these bands for KPI durations. */
export function liveStateHistorySegments(
  values: readonly HistoricalStatePoint[],
  start: number,
  end: number,
  current: HistoricalStatePoint | null,
): StateHistorySegment[] {
  const samples = stateHistorySamples(
    values.map((item) => ({ ts: item.timestamp, value: item.state })),
    start,
    end,
  );
  const candidates = [
    ...samples,
    ...(current &&
    Number.isFinite(current.timestamp) &&
    current.timestamp <= end &&
    MACHINE_STATES.includes(current.state)
      ? [current]
      : []),
  ];
  const latest = candidates.sort((a, b) => a.timestamp - b.timestamp).at(-1);
  if (!latest) return stateHistorySegments(values, start, end);
  const tailStart = Math.max(start, latest.timestamp);
  const previous = stateHistorySegments(values, start, tailStart);
  const last = previous.at(-1);
  if (last?.state === latest.state && last.end === tailStart) last.end = end;
  else if (end > tailStart) previous.push({ start: tailStart, end, state: latest.state });
  return previous;
}
