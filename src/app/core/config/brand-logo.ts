/** Uploaded logos remain passive image resources, never inline SVG/HTML. */
export const BRAND_LOGO_MAX_BYTES = 256 * 1024;
export const BRAND_LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];

export function validateBrandLogoUrl(url: string): void {
  const match = /^data:(image\/(?:png|jpeg|webp|svg\+xml));base64,([A-Za-z0-9+/]+={0,2})$/.exec(
    url,
  );
  const encoded = match?.[2] ?? '';
  const padding = encoded.endsWith('==') ? 2 : encoded.endsWith('=') ? 1 : 0;
  if (
    !match ||
    encoded.length % 4 !== 0 ||
    (encoded.length * 3) / 4 - padding > BRAND_LOGO_MAX_BYTES
  )
    throw new Error('Use an SVG, PNG, JPEG or WebP logo up to 256 KB.');
}

/** Decode through the browser's isolated image context, including SVGs with a viewBox only. */
export async function loadBrandLogoImage(url: string): Promise<HTMLImageElement> {
  validateBrandLogoUrl(url);
  const image = new Image();
  image.src = url;
  await image.decode();
  if (!image.naturalWidth || !image.naturalHeight)
    throw new Error('The logo has no image dimensions.');
  return image;
}
