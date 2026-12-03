/** Local raster upload only; no remote URLs, SVG or active content. */
export async function prepareRasterImage(file: File) {
  if (
    !['image/png', 'image/jpeg', 'image/webp'].includes(file.type) ||
    file.size > 10 * 1024 * 1024
  )
    throw new Error('Choose a PNG, JPEG or WebP image up to 10 MB.');
  const bitmap = await createImageBitmap(file);
  try {
    if (bitmap.width * bitmap.height > 25000000) throw new Error('Image exceeds 25 megapixels.');
    const scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Image processing unavailable.');
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    let src = '';
    for (const quality of [0.85, 0.65, 0.45]) {
      src = canvas.toDataURL('image/webp', quality);
      if (src.length <= 100000) return { src, width: bitmap.width, height: bitmap.height };
    }
    throw new Error('Image is too detailed. Use a smaller or simpler image.');
  } finally {
    bitmap.close();
  }
}
