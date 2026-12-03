/** Shared browser download mechanics for the two nameplate export surfaces. */
export function downloadNameplateFile(assetId: string, url: string, suffix: string): void {
  const link = document.createElement('a');
  link.href = url;
  link.download = `${assetId}-${suffix}`;
  link.click();
}

export function downloadNameplateBlob(
  assetId: string,
  value: string,
  type: string,
  suffix: string,
): void {
  const url = URL.createObjectURL(new Blob([value], { type }));
  downloadNameplateFile(assetId, url, suffix);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
