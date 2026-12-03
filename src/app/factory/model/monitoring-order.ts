/** Presentation priority only. Never changes reported state or calculates downtime. */
export function monitoringPriority(
  state: string | undefined,
  timestamp: number | null,
  now: number,
): number {
  if (
    timestamp === null ||
    !Number.isFinite(timestamp) ||
    timestamp <= 0 ||
    timestamp > now + 60_000 ||
    now - timestamp > 180_000
  )
    return 2;
  if (state === 'FAULT') return 0;
  if (state === 'STOPPED') return 1;
  return 3;
}
