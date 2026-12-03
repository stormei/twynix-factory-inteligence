/** SVG xMidYMid/meet viewport transform, shared by fixed-screen editor overlays. */
export function editorViewportTransform(
  view: { x: number; y: number; w: number; h: number },
  width: number,
  height: number,
): { zoom: number; panX: number; panY: number } | null {
  if (
    ![view.x, view.y, view.w, view.h, width, height].every(Number.isFinite) ||
    view.w <= 0 ||
    view.h <= 0 ||
    width <= 0 ||
    height <= 0
  )
    return null;
  const zoom = Math.min(width / view.w, height / view.h);
  return {
    zoom,
    panX: (width - view.w * zoom) / 2 - view.x * zoom,
    panY: (height - view.h * zoom) / 2 - view.y * zoom,
  };
}
