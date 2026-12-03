/** Bounded passive raster data only; no URLs, markup or credentials. */
export function parseAssetImage(value: unknown): string {
  if (typeof value !== 'string' || value.length > 100000)
    throw new Error('Asset image must be a raster image of at most 100 KB.');
  const match = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match || match[2]!.length % 4 !== 0) throw new Error('Invalid asset image.');
  const bytes = atob(match[2]!);
  const valid =
    match[1] === 'png'
      ? bytes.startsWith('\x89PNG\r\n\x1a\n')
      : match[1] === 'jpeg'
        ? bytes.startsWith('\xff\xd8\xff')
        : bytes.startsWith('RIFF') && bytes.slice(8, 12) === 'WEBP';
  if (!valid) throw new Error('Invalid asset image content.');
  return value;
}
