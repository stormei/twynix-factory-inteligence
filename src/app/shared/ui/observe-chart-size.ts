/** Coalesce visible chart layout changes outside ResizeObserver delivery. */
export function observeChartSize(element: Element, resize: () => void): () => void {
  let frame: number | undefined;
  let width = -1;
  let height = -1;
  let active = true;
  const observer = new ResizeObserver(([entry]) => {
    if (!active || !entry) return;
    const rect = entry.contentRect;
    if (
      !Number.isFinite(rect.width) ||
      !Number.isFinite(rect.height) ||
      rect.width <= 0 ||
      rect.height <= 0 ||
      (rect.width === width && rect.height === height)
    )
      return;
    width = rect.width;
    height = rect.height;
    if (frame !== undefined) return;
    frame = requestAnimationFrame(() => {
      frame = undefined;
      if (active) resize();
    });
  });
  observer.observe(element);
  return () => {
    active = false;
    observer.disconnect();
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
  };
}
