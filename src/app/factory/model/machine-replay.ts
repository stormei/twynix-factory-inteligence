import type { StateHistorySegment } from './state-history.js';

/** Last recorded observation at or before the playhead. Never selects a future sample. */
export function replayObservation<T extends { timestamp: number }>(
  samples: readonly T[],
  at: number,
): T | null {
  if (!Number.isFinite(at)) return null;
  let low = 0,
    high = samples.length - 1,
    found = -1;
  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    if (samples[middle]!.timestamp <= at) {
      found = middle;
      low = middle + 1;
    } else high = middle - 1;
  }
  return found < 0 ? null : samples[found]!;
}

/** Uses the existing plotted gap policy; no interpolation or extrapolation. */
export function replayNumeric(
  series: readonly [number, number | null][],
  at: number,
): { timestamp: number; value: number } | null {
  if (!Number.isFinite(at) || !series.length || at > series.at(-1)![0]) return null;
  let low = 0,
    high = series.length - 1,
    found = -1;
  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    if (series[middle]![0] <= at) {
      found = middle;
      low = middle + 1;
    } else high = middle - 1;
  }
  const point = series[found];
  return point && point[1] !== null ? { timestamp: point[0], value: point[1] } : null;
}

export function replayState(segments: readonly StateHistorySegment[], at: number) {
  return segments.find((segment) => segment.start <= at && segment.end > at)?.state ?? null;
}

export function advanceReplay(
  at: number,
  elapsedMs: number,
  speed: number,
  start: number,
  end: number,
): number {
  if (
    ![at, elapsedMs, speed, start, end].every(Number.isFinite) ||
    end <= start ||
    elapsedMs < 0 ||
    ![1, 10, 60].includes(speed)
  )
    return start;
  return Math.max(start, Math.min(end, at + elapsedMs * speed));
}

/** Only recorded state changes and alarm creations are navigation events. */
export function replayEvent(
  events: readonly number[],
  at: number,
  direction: -1 | 1,
  start: number,
  end: number,
): number | null {
  const candidates = events.filter(
    (ts) =>
      Number.isFinite(ts) && ts >= start && ts <= end && (direction === 1 ? ts > at : ts < at),
  );
  return candidates.length
    ? direction === 1
      ? Math.min(...candidates)
      : Math.max(...candidates)
    : null;
}
