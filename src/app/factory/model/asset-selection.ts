/** An explicit unavailable asset must not silently become another asset's report. */
export function resolveRequestedAsset(
  assets: readonly { id: string }[],
  requested: string | null,
): string {
  return requested !== null
    ? (assets.find((asset) => asset.id === requested)?.id ?? '')
    : (assets[0]?.id ?? '');
}
