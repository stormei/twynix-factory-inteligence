export interface LossGroup {
  reasonId: string | null;
  label: string;
  seconds: number;
  count: number;
}
/** Presentation only: rank server-calculated loss durations; this is not an availability calculation. */
export function lossPareto(groups: readonly LossGroup[]) {
  const ranked = groups
    .filter((group) => Number.isFinite(group.seconds) && group.seconds > 0)
    .map((group) => ({ ...group }))
    .sort((a, b) => b.seconds - a.seconds || a.label.localeCompare(b.label));
  const total = ranked.reduce((sum, group) => sum + group.seconds, 0);
  let cumulative = 0;
  return ranked.map((group, index) => {
    cumulative += group.seconds;
    return {
      ...group,
      sharePercent: (group.seconds / total) * 100,
      cumulativePercent: index === ranked.length - 1 ? 100 : (cumulative / total) * 100,
    };
  });
}
