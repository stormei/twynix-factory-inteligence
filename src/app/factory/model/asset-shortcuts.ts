const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export interface AssetShortcuts {
  pinned: string[];
  recent: string[];
}
/** Browser preferences contain IDs only. They never grant access or cache asset data. */
export function parseAssetShortcuts(value: unknown): AssetShortcuts {
  const raw = value as Partial<AssetShortcuts> | null;
  const ids = (list: unknown, limit: number) =>
    Array.isArray(list)
      ? [
          ...new Set(
            list
              .filter((id): id is string => typeof id === 'string' && uuid.test(id))
              .map((id) => id.toLowerCase()),
          ),
        ].slice(0, limit)
      : [];
  return { pinned: ids(raw?.pinned, 20), recent: ids(raw?.recent, 10) };
}
export function orderAssetShortcuts<T extends { id: string }>(
  authorized: readonly T[],
  shortcuts: AssetShortcuts,
): T[] {
  const rank = (id: string) =>
    shortcuts.pinned.includes(id)
      ? shortcuts.pinned.indexOf(id)
      : shortcuts.recent.includes(id)
        ? 20 + shortcuts.recent.indexOf(id)
        : 30;
  // Only rows returned by the caller's authorized directory can become shortcuts.
  return [...authorized].sort((a, b) => rank(a.id) - rank(b.id));
}
