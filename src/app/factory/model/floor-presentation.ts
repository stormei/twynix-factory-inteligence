/** Keep the distinguishing end of a human name and its technical identifier visible. */
export function floorMarkerLabel(
  name: string,
  technicalName: string | undefined,
  limit: number,
): string {
  if (name.length <= limit) return name;
  const identifier = technicalName?.trim();
  if (identifier && identifier.length < limit - 2 && name.endsWith(identifier))
    return name.slice(0, Math.max(1, limit - identifier.length - 2)).trimEnd() + '… ' + identifier;
  const tail = Math.max(1, Math.floor((limit - 1) / 2));
  return name.slice(0, limit - tail - 1) + '…' + name.slice(-tail);
}
export function floorContentView(plan: {
  width: number;
  height: number;
  items: readonly { x: number; y: number; width: number; height: number }[];
}) {
  if (!plan.items.length) return { x: 0, y: 0, w: plan.width, h: plan.height };
  const left = Math.min(...plan.items.map((i) => i.x)),
    top = Math.min(...plan.items.map((i) => i.y));
  const right = Math.max(...plan.items.map((i) => i.x + i.width)),
    bottom = Math.max(...plan.items.map((i) => i.y + i.height));
  const ratio = plan.width / plan.height;
  const w = Math.max(200, right - left + 80, (bottom - top + 80) * ratio);
  const h = w / ratio;
  return { x: (left + right - w) / 2, y: (top + bottom - h) / 2, w, h };
}
